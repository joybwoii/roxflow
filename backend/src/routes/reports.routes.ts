import { Router } from 'express';
import mongoose from 'mongoose';
import { z } from 'zod';
import { assertClientAccess, authenticate, requireRole } from '../middleware/auth';
import { Client } from '../models/Client';
import { PerformanceReport } from '../models/PerformanceReport';
import { logActivity } from '../services/activityLog.service';
import { createNotifications } from '../services/notification.service';
import { generatePerformanceReportPdf } from '../services/pdf.service';
import { calculateEngagementRate } from '../utils/calculations';

const router = Router();
router.use(authenticate);

// List reports (role-scoped; clients see PUBLISHED only)
router.get('/', async (req, res, next) => {
  try {
    const query: Record<string, unknown> = {};
    if (req.user!.role === 'CLIENT') {
      if (!req.user!.clientId) {
        res.json({ reports: [] });
        return;
      }
      query.clientId = new mongoose.Types.ObjectId(req.user!.clientId);
      query.status = 'PUBLISHED';
    } else if (req.user!.role === 'STAFF') {
      const assignedClients = await Client.find({ assignedStaff: req.user!.id }).select('_id');
      query.clientId = { $in: assignedClients.map((c) => c._id) };
    }

    if (req.query.clientId) {
      const access = await assertClientAccess(req.user!, String(req.query.clientId));
      if (!access.allowed) {
        res.status(access.status || 403).json({ message: access.message });
        return;
      }
      query.clientId = new mongoose.Types.ObjectId(String(req.query.clientId));
    }

    if (req.query.month) query.month = Number(req.query.month);
    if (req.query.year) query.year = Number(req.query.year);
    if (req.query.status && req.user!.role !== 'CLIENT') {
      query.status = req.query.status;
    }

    const reports = await PerformanceReport.find(query)
      .populate('clientId', 'businessName clientCode')
      .populate('createdBy', 'name email')
      .sort({ year: -1, month: -1, createdAt: -1 });

    res.json({ reports });
  } catch (err) {
    next(err);
  }
});

// Get single report
router.get('/:id', async (req, res, next) => {
  try {
    const report = await PerformanceReport.findById(req.params.id).populate(
      'clientId',
      'businessName clientCode monthlyPackageName'
    );
    if (!report) {
      res.status(404).json({ message: 'Report not found' });
      return;
    }

    const access = await assertClientAccess(req.user!, report.clientId._id.toString());
    if (!access.allowed) {
      res.status(access.status || 403).json({ message: access.message });
      return;
    }

    if (req.user!.role === 'CLIENT' && report.status !== 'PUBLISHED') {
      res.status(403).json({ message: 'This report has not been published yet' });
      return;
    }

    res.json({ report });
  } catch (err) {
    next(err);
  }
});

const upsertReportSchema = z.object({
  clientId: z.string(),
  month: z.coerce.number().min(1).max(12),
  year: z.coerce.number().min(2020).max(2100),
  dataSource: z.enum(['MANUAL', 'IMPORTED']).default('MANUAL'),
  status: z.enum(['DRAFT', 'SUBMITTED', 'APPROVED', 'PUBLISHED']).optional(),
  accountPerformance: z.object({
    totalViews: z.coerce.number().min(0).default(0),
    totalReach: z.coerce.number().min(0).default(0),
    totalInteractions: z.coerce.number().min(0).default(0),
    totalFollowers: z.coerce.number().min(0).default(0),
    followersGained: z.coerce.number().min(0).default(0),
    followersLost: z.coerce.number().min(0).default(0),
    profileVisits: z.coerce.number().min(0).default(0),
    websiteLinkTaps: z.coerce.number().min(0).default(0),
  }),
  engagement: z.object({
    likes: z.coerce.number().min(0).default(0),
    comments: z.coerce.number().min(0).default(0),
    shares: z.coerce.number().min(0).default(0),
    saves: z.coerce.number().min(0).default(0),
    engagementRate: z.coerce.number().min(0).optional(),
  }),
  contentPerformance: z.object({
    totalReels: z.coerce.number().min(0).default(0),
    totalCarouselPosts: z.coerce.number().min(0).default(0),
    totalStaticPosts: z.coerce.number().min(0).default(0),
    topPerformingContent: z.string().optional(),
    bestPerformingReel: z.string().optional(),
    bestPerformingPost: z.string().optional(),
  }),
  observations: z.object({
    whatPerformedWell: z.string().optional(),
    whatNeedsImprovement: z.string().optional(),
    audienceObservations: z.string().optional(),
    contentInsights: z.string().optional(),
    recommendations: z.string().optional(),
  }),
  screenshots: z.array(z.string()).default([]),
});

router.post('/', requireRole('ADMIN', 'STAFF'), async (req, res, next) => {
  try {
    const data = upsertReportSchema.parse(req.body);
    const access = await assertClientAccess(req.user!, data.clientId);
    if (!access.allowed) {
      res.status(access.status || 403).json({ message: access.message });
      return;
    }

    const nextStatus = data.status || 'DRAFT';
    const computedEngagementRate =
      data.engagement.engagementRate && data.engagement.engagementRate > 0
        ? data.engagement.engagementRate
        : calculateEngagementRate({
            likes: data.engagement.likes,
            comments: data.engagement.comments,
            shares: data.engagement.shares,
            saves: data.engagement.saves,
            reach: data.accountPerformance.totalReach,
          }) ?? undefined;

    const updateDoc: Record<string, unknown> = {
      clientId: new mongoose.Types.ObjectId(data.clientId),
      month: data.month,
      year: data.year,
      dataSource: data.dataSource,
      status: nextStatus,
      accountPerformance: data.accountPerformance,
      engagement: {
        ...data.engagement,
        engagementRate: computedEngagementRate,
      },
      contentPerformance: data.contentPerformance,
      observations: data.observations,
      screenshots: data.screenshots,
    };

    if (nextStatus === 'PUBLISHED') {
      updateDoc.publishedAt = new Date();
      updateDoc.reviewedBy = new mongoose.Types.ObjectId(req.user!.id);
    }

    const report = await PerformanceReport.findOneAndUpdate(
      { clientId: data.clientId, month: data.month, year: data.year },
      {
        ...updateDoc,
        $setOnInsert: { createdBy: new mongoose.Types.ObjectId(req.user!.id) },
      },
      { upsert: true, new: true }
    );

    if (nextStatus === 'PUBLISHED') {
      const client = await Client.findById(data.clientId);
      if (client?.userId) {
        await createNotifications({
          userIds: [client.userId.toString()],
          clientId: data.clientId,
          type: 'REPORT_PUBLISHED',
          title: 'Monthly Performance Report Published',
          message: `Your performance report for ${data.month}/${data.year} is now available.`,
          link: '/client/reports',
          sendEmail: true,
        });
      }
    }

    await logActivity({
      actorId: req.user!.id,
      actorRole: req.user!.role,
      clientId: data.clientId,
      action: `REPORT_${nextStatus}`,
      entityType: 'PerformanceReport',
      entityId: report._id.toString(),
    });

    res.status(201).json({ report });
  } catch (err) {
    next(err);
  }
});

// Admin approve or publish report
router.patch('/:id/status', requireRole('ADMIN', 'STAFF'), async (req, res, next) => {
  try {
    const { status } = z
      .object({ status: z.enum(['DRAFT', 'SUBMITTED', 'APPROVED', 'PUBLISHED']) })
      .parse(req.body);

    const report = await PerformanceReport.findById(req.params.id);
    if (!report) {
      res.status(404).json({ message: 'Report not found' });
      return;
    }

    const access = await assertClientAccess(req.user!, report.clientId.toString());
    if (!access.allowed) {
      res.status(access.status || 403).json({ message: access.message });
      return;
    }

    if (status === 'APPROVED' && req.user!.role !== 'ADMIN') {
      res.status(403).json({ message: 'Only Admin can formally approve reports' });
      return;
    }

    report.status = status;
    if (status === 'APPROVED' || status === 'PUBLISHED') {
      report.reviewedBy = new mongoose.Types.ObjectId(req.user!.id);
    }
    if (status === 'PUBLISHED') {
      report.publishedAt = new Date();
      const client = await Client.findById(report.clientId);
      if (client?.userId) {
        await createNotifications({
          userIds: [client.userId.toString()],
          clientId: report.clientId.toString(),
          type: 'REPORT_PUBLISHED',
          title: 'Monthly Performance Report Published',
          message: `Your performance report for ${report.month}/${report.year} is now ready to download.`,
          link: '/client/reports',
          sendEmail: true,
        });
      }
    }

    await report.save();
    res.json({ report });
  } catch (err) {
    next(err);
  }
});

// Download Performance Report PDF
router.get('/:id/pdf', async (req, res, next) => {
  try {
    const report = await PerformanceReport.findById(req.params.id);
    if (!report) {
      res.status(404).json({ message: 'Report not found' });
      return;
    }

    const access = await assertClientAccess(req.user!, report.clientId.toString());
    if (!access.allowed) {
      res.status(access.status || 403).json({ message: access.message });
      return;
    }

    if (req.user!.role === 'CLIENT' && report.status !== 'PUBLISHED') {
      res.status(403).json({ message: 'Only published reports can be downloaded by clients' });
      return;
    }

    const client = await Client.findById(report.clientId);
    if (!client) {
      res.status(404).json({ message: 'Client not found' });
      return;
    }

    const pdfBuffer = await generatePerformanceReportPdf({ client, report });
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="ROXFLOW-Report-${client.clientCode}-${report.year}-${String(report.month).padStart(2, '0')}.pdf"`
    );
    res.send(pdfBuffer);
  } catch (err) {
    next(err);
  }
});

export default router;
