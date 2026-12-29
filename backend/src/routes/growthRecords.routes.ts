import { Router } from 'express';
import mongoose from 'mongoose';
import { z } from 'zod';
import { assertClientAccess, authenticate, requireRole } from '../middleware/auth';
import { Client } from '../models/Client';
import { ClientGrowthRecord, IClientGrowthRecord } from '../models/ClientGrowthRecord';
import { logActivity } from '../services/activityLog.service';
import {
  calculateEngagementRate,
  calculateGrowthPercentage,
  calculateNetFollowerGrowth,
} from '../utils/calculations';

const router = Router();
router.use(authenticate);

export interface MetricDelta {
  current: number | null;
  previous: number | null;
  delta: number | null;
  percent: number | null;
  direction: 'up' | 'down' | 'neutral' | 'unavailable';
}

function calcDelta(current?: number, previous?: number): MetricDelta {
  const cur = typeof current === 'number' && Number.isFinite(current) ? current : null;
  const prev = typeof previous === 'number' && Number.isFinite(previous) ? previous : null;

  if (cur === null || prev === null) {
    return { current: cur, previous: prev, delta: null, percent: null, direction: 'unavailable' };
  }

  const delta = cur - prev;
  // Never display misleading percentages when previous value is 0
  const percent = calculateGrowthPercentage(cur, prev);
  const direction = delta > 0 ? 'up' : delta < 0 ? 'down' : 'neutral';

  return { current: cur, previous: prev, delta, percent, direction };
}

export function computeRecordComparison(
  current: IClientGrowthRecord,
  previous?: IClientGrowthRecord | null
) {
  if (!previous) {
    return {
      hasPrevious: false,
      previousPeriod: null,
      followers: calcDelta(current.followers, undefined),
      views: calcDelta(current.views, undefined),
      reach: calcDelta(current.reach, undefined),
      profileVisits: calcDelta(current.profileVisits, undefined),
      accountsEngaged: calcDelta(current.accountsEngaged, undefined),
      websiteClicks: calcDelta(current.websiteClicks, undefined),
      topContentChanged: false,
      previousTopContent: null,
      currentTopContent: current.bestPerformingContent?.title || null,
    };
  }

  return {
    hasPrevious: true,
    previousPeriod: {
      month: previous.reportingMonth,
      year: previous.reportingYear,
    },
    followers: calcDelta(current.followers, previous.followers),
    views: calcDelta(current.views, previous.views),
    reach: calcDelta(current.reach, previous.reach),
    profileVisits: calcDelta(current.profileVisits, previous.profileVisits),
    accountsEngaged: calcDelta(current.accountsEngaged, previous.accountsEngaged),
    websiteClicks: calcDelta(current.websiteClicks, previous.websiteClicks),
    topContentChanged:
      Boolean(current.bestPerformingContent?.title) &&
      current.bestPerformingContent?.title !== previous.bestPerformingContent?.title,
    previousTopContent: previous.bestPerformingContent?.title || null,
    currentTopContent: current.bestPerformingContent?.title || null,
  };
}

async function findPreviousRecord(
  clientId: string,
  month: number,
  year: number
): Promise<IClientGrowthRecord | null> {
  return ClientGrowthRecord.findOne({
    clientId,
    status: 'SAVED',
    $or: [
      { reportingYear: { $lt: year } },
      { reportingYear: year, reportingMonth: { $lt: month } },
    ],
  }).sort({ reportingYear: -1, reportingMonth: -1 });
}

// Client-facing optional published summary (ONLY if Admin enabled showGrowthSummaryToClient)
// Never exposes staffObservations, performanceAnalysis, or recommendations
router.get('/client-summary/:clientId', async (req, res, next) => {
  try {
    const clientId = String(req.params.clientId);
    const access = await assertClientAccess(req.user!, clientId);
    if (!access.allowed) {
      res.status(access.status || 403).json({ message: access.message });
      return;
    }

    const client = await Client.findById(clientId).select(
      'businessName showGrowthSummaryToClient'
    );
    if (!client) {
      res.status(404).json({ message: 'Client not found' });
      return;
    }

    if (req.user!.role === 'CLIENT' && !client.showGrowthSummaryToClient) {
      res.status(403).json({
        message: 'Growth Records are currently restricted to Admin and Staff for this account',
      });
      return;
    }

    const records = await ClientGrowthRecord.find({ clientId, status: 'SAVED' })
      .select(
        'reportingMonth reportingYear instagramUsername followers followersGained followersLost netFollowerGrowth views reach accountsEngaged profileVisits websiteClicks bestPerformingContent'
      )
      .sort({ reportingYear: -1, reportingMonth: -1 })
      .limit(12);

    const latest = records[0] || null;
    const previous = records[1] || null;
    const comparison = latest ? computeRecordComparison(latest, previous) : null;

    res.json({
      clientName: client.businessName,
      records: [...records].reverse(),
      latest,
      comparison,
    });
  } catch (err) {
    next(err);
  }
});

// Admin overall client growth overview (declining metrics, missing monthly records, responsible staff)
router.get('/admin/overview', requireRole('ADMIN'), async (req, res, next) => {
  try {
    const now = new Date();
    const month = Number(req.query.month) || now.getMonth() + 1;
    const year = Number(req.query.year) || now.getFullYear();
    const filterClientId = req.query.clientId as string | undefined;

    const clientQuery: Record<string, unknown> = { accountStatus: 'ACTIVE' };
    if (filterClientId && mongoose.Types.ObjectId.isValid(filterClientId)) {
      clientQuery._id = new mongoose.Types.ObjectId(filterClientId);
    }

    const clients = await Client.find(clientQuery)
      .populate('assignedStaff', 'name email')
      .sort({ businessName: 1 });

    const clientIds = clients.map((c) => c._id);
    const allSaved = await ClientGrowthRecord.find({
      clientId: { $in: clientIds },
      status: 'SAVED',
    })
      .populate('createdBy', 'name email')
      .sort({ reportingYear: -1, reportingMonth: -1 });

    const recordsByClient = new Map<string, typeof allSaved>();
    for (const r of allSaved) {
      const cid = r.clientId.toString();
      const list = recordsByClient.get(cid) || [];
      list.push(r);
      recordsByClient.set(cid, list);
    }

    const targetScore = year * 12 + month;
    const rows = [];
    const missingRecords = [];
    const decliningClients = [];

    for (const c of clients) {
      const list = recordsByClient.get(c._id.toString()) || [];
      const current =
        list.find((r) => r.reportingMonth === month && r.reportingYear === year) || null;

      if (!current) {
        missingRecords.push({
          clientId: c._id,
          clientCode: c.clientCode,
          businessName: c.businessName,
          assignedStaff: c.assignedStaff,
        });
      }

      const previous = current
        ? list.find((r) => r.reportingYear * 12 + r.reportingMonth < targetScore) || null
        : list[0] || null;

      const comparison = current ? computeRecordComparison(current, previous) : null;

      const isDeclining = Boolean(
        comparison &&
          comparison.hasPrevious &&
          (comparison.followers.direction === 'down' ||
            comparison.reach.direction === 'down' ||
            comparison.views.direction === 'down')
      );

      if (isDeclining) {
        decliningClients.push({
          clientId: c._id,
          businessName: c.businessName,
          followersDelta: comparison?.followers.delta,
          viewsDelta: comparison?.views.delta,
          reachDelta: comparison?.reach.delta,
        });
      }

      rows.push({
        clientId: c._id,
        clientCode: c.clientCode,
        businessName: c.businessName,
        showGrowthSummaryToClient: c.showGrowthSummaryToClient,
        assignedStaff: c.assignedStaff,
        record: current,
        comparison,
        isDeclining,
      });
    }

    res.json({
      month,
      year,
      rows,
      missingRecords,
      decliningClients,
    });
  } catch (err) {
    next(err);
  }
});

// List growth records for a specific client (Admin & Staff only)
router.get('/', requireRole('ADMIN', 'STAFF'), async (req, res, next) => {
  try {
    const clientId = String(req.query.clientId || '');
    if (!clientId) {
      res.status(400).json({ message: 'clientId query parameter is required' });
      return;
    }

    const access = await assertClientAccess(req.user!, clientId);
    if (!access.allowed) {
      res.status(access.status || 403).json({ message: access.message });
      return;
    }

    const allRecords = await ClientGrowthRecord.find({ clientId })
      .populate('createdBy', 'name email')
      .populate('updatedBy', 'name email')
      .populate('editHistory.editedBy', 'name email')
      .sort({ reportingYear: 1, reportingMonth: 1 });

    // Range filtering: 3m, 6m, 12m, custom
    const range = String(req.query.range || '12m');
    let filtered = allRecords;

    if (range === '3m' || range === '6m' || range === '12m') {
      const limit = range === '3m' ? 3 : range === '6m' ? 6 : 12;
      filtered = allRecords.slice(-limit);
    } else if (range === 'custom') {
      const startYear = Number(req.query.startYear);
      const startMonth = Number(req.query.startMonth);
      const endYear = Number(req.query.endYear);
      const endMonth = Number(req.query.endMonth);
      if (startYear && startMonth && endYear && endMonth) {
        const startScore = startYear * 12 + startMonth;
        const endScore = endYear * 12 + endMonth;
        filtered = allRecords.filter((r) => {
          const score = r.reportingYear * 12 + r.reportingMonth;
          return score >= startScore && score <= endScore;
        });
      }
    }

    const savedRecords = allRecords.filter((r) => r.status === 'SAVED');
    const latestSaved = savedRecords[savedRecords.length - 1] || null;
    const prevSaved = savedRecords.length >= 2 ? savedRecords[savedRecords.length - 2] : null;
    const latestComparison = latestSaved ? computeRecordComparison(latestSaved, prevSaved) : null;

    res.json({
      records: filtered,
      allRecordsCount: allRecords.length,
      latest: latestSaved,
      previous: prevSaved,
      comparison: latestComparison,
    });
  } catch (err) {
    next(err);
  }
});

// Get previous month's metadata template (never reuses old measurements as new measurements)
router.get('/:clientId/template', requireRole('ADMIN', 'STAFF'), async (req, res, next) => {
  try {
    const clientId = String(req.params.clientId);
    const access = await assertClientAccess(req.user!, clientId);
    if (!access.allowed) {
      res.status(access.status || 403).json({ message: access.message });
      return;
    }

    const client = await Client.findById(clientId).select('businessName instagramUrl');
    const lastRecord = await ClientGrowthRecord.findOne({ clientId })
      .sort({ reportingYear: -1, reportingMonth: -1 })
      .select('instagramUsername reportingMonth reportingYear');

    let extractedHandle = lastRecord?.instagramUsername || '';
    if (!extractedHandle && client?.instagramUrl) {
      const parts = client.instagramUrl.replace(/\/+$/, '').split('/');
      extractedHandle = parts[parts.length - 1] || '';
    }

    res.json({
      template: {
        clientId,
        clientName: client?.businessName || '',
        instagramUsername: extractedHandle,
        previousPeriod: lastRecord
          ? { month: lastRecord.reportingMonth, year: lastRecord.reportingYear }
          : null,
      },
    });
  } catch (err) {
    next(err);
  }
});

const optionalNonNeg = z.preprocess(
  (v) => (v === '' || v === null || v === undefined ? undefined : Number(v)),
  z.number().min(0).optional()
);

const growthRecordSchema = z.object({
  clientId: z.string(),
  reportingMonth: z.coerce.number().min(1).max(12),
  reportingYear: z.coerce.number().min(2020).max(2100),
  recordDate: z.string().optional(),
  instagramUsername: z.string().min(1),
  status: z.enum(['DRAFT', 'SAVED']).default('SAVED'),

  followers: optionalNonNeg,
  followersGained: optionalNonNeg,
  followersLost: optionalNonNeg,
  netFollowerGrowth: z.preprocess(
    (v) => (v === '' || v === null || v === undefined ? undefined : Number(v)),
    z.number().optional()
  ),

  postsPublished: optionalNonNeg,
  reelsPublished: optionalNonNeg,
  carouselsPublished: optionalNonNeg,
  staticPostsPublished: optionalNonNeg,
  storySetsPublished: optionalNonNeg,

  views: optionalNonNeg,
  reach: optionalNonNeg,
  accountsEngaged: optionalNonNeg,
  profileVisits: optionalNonNeg,
  websiteClicks: optionalNonNeg,
  likes: optionalNonNeg,
  comments: optionalNonNeg,
  shares: optionalNonNeg,
  saves: optionalNonNeg,
  engagementRate: optionalNonNeg,

  bestPerformingContent: z
    .object({
      title: z.string().optional(),
      format: z.enum(['REEL', 'CAROUSEL', 'STATIC', 'STORY', 'OTHER']).optional(),
      url: z.string().optional(),
      views: optionalNonNeg,
      reach: optionalNonNeg,
      engagement: optionalNonNeg,
      likes: optionalNonNeg,
      comments: optionalNonNeg,
      shares: optionalNonNeg,
      saves: optionalNonNeg,
      thumbnailUrl: z.string().optional(),
    })
    .optional(),

  insightsScreenshots: z.array(z.string()).default([]),
  staffObservations: z.string().optional(),
  performanceAnalysis: z.string().optional(),
  recommendations: z.string().optional(),
});

// Create a new monthly record (never overwrites an existing month's record)
router.post('/', requireRole('ADMIN', 'STAFF'), async (req, res, next) => {
  try {
    const data = growthRecordSchema.parse(req.body);
    const access = await assertClientAccess(req.user!, data.clientId);
    if (!access.allowed) {
      res.status(access.status || 403).json({ message: access.message });
      return;
    }

    const existing = await ClientGrowthRecord.findOne({
      clientId: data.clientId,
      reportingMonth: data.reportingMonth,
      reportingYear: data.reportingYear,
    });

    if (existing) {
      res.status(409).json({
        message: `A growth record for ${data.reportingMonth}/${data.reportingYear} already exists. Use edit to update it.`,
      });
      return;
    }

    const previous = await findPreviousRecord(
      data.clientId,
      data.reportingMonth,
      data.reportingYear
    );

    // Compute netFollowerGrowth if followers & previous followers exist, or gained/lost exist
    let netGrowth = data.netFollowerGrowth;
    if (netGrowth === undefined) {
      const computedNet = calculateNetFollowerGrowth({
        followers: data.followers,
        previousFollowers: previous?.followers,
        followersGained: data.followersGained,
        followersLost: data.followersLost,
      });
      if (computedNet !== null) netGrowth = computedNet;
    }

    let engagementRate = data.engagementRate;
    if (engagementRate === undefined) {
      const computedEr = calculateEngagementRate({
        likes: data.likes,
        comments: data.comments,
        shares: data.shares,
        saves: data.saves,
        reach: data.reach,
      });
      if (computedEr !== null) engagementRate = computedEr;
    }

    const record = await ClientGrowthRecord.create({
      ...data,
      clientId: new mongoose.Types.ObjectId(data.clientId),
      recordDate: data.recordDate ? new Date(data.recordDate) : new Date(),
      netFollowerGrowth: netGrowth,
      engagementRate,
      createdBy: new mongoose.Types.ObjectId(req.user!.id),
    });

    await logActivity({
      actorId: req.user!.id,
      actorRole: req.user!.role,
      clientId: data.clientId,
      action: `CREATE_GROWTH_RECORD_${data.status}`,
      entityType: 'ClientGrowthRecord',
      entityId: record._id.toString(),
      details: {
        reportingMonth: data.reportingMonth,
        reportingYear: data.reportingYear,
      },
    });

    const comparison = computeRecordComparison(record, previous);
    res.status(201).json({ record, comparison });
  } catch (err) {
    next(err);
  }
});

// Authorized edit of an existing monthly growth record (with editHistory + ActivityLog)
router.patch('/:id', requireRole('ADMIN', 'STAFF'), async (req, res, next) => {
  try {
    const record = await ClientGrowthRecord.findById(req.params.id);
    if (!record) {
      res.status(404).json({ message: 'Growth record not found' });
      return;
    }

    const access = await assertClientAccess(req.user!, record.clientId.toString());
    if (!access.allowed) {
      res.status(access.status || 403).json({ message: access.message });
      return;
    }

    const editSummary = String(req.body.editSummary || 'Updated monthly metrics');
    const parsed = growthRecordSchema.partial().parse(req.body);

    const updatableFields = [
      'instagramUsername',
      'status',
      'followers',
      'followersGained',
      'followersLost',
      'netFollowerGrowth',
      'postsPublished',
      'reelsPublished',
      'carouselsPublished',
      'staticPostsPublished',
      'storySetsPublished',
      'views',
      'reach',
      'accountsEngaged',
      'profileVisits',
      'websiteClicks',
      'likes',
      'comments',
      'shares',
      'saves',
      'engagementRate',
      'bestPerformingContent',
      'insightsScreenshots',
      'staffObservations',
      'performanceAnalysis',
      'recommendations',
    ] as const;

    for (const key of updatableFields) {
      if (parsed[key] !== undefined) {
        (record as any)[key] = parsed[key];
      }
    }
    if (parsed.recordDate) record.recordDate = new Date(parsed.recordDate);

    const previous = await findPreviousRecord(
      record.clientId.toString(),
      record.reportingMonth,
      record.reportingYear
    );

    if (
      parsed.netFollowerGrowth === undefined &&
      (parsed.followers !== undefined ||
        parsed.followersGained !== undefined ||
        parsed.followersLost !== undefined)
    ) {
      const computedNet = calculateNetFollowerGrowth({
        followers: record.followers,
        previousFollowers: previous?.followers,
        followersGained: record.followersGained,
        followersLost: record.followersLost,
      });
      if (computedNet !== null) record.netFollowerGrowth = computedNet;
    }

    if (
      parsed.engagementRate === undefined &&
      (parsed.likes !== undefined ||
        parsed.comments !== undefined ||
        parsed.shares !== undefined ||
        parsed.saves !== undefined ||
        parsed.reach !== undefined)
    ) {
      const computedEr = calculateEngagementRate({
        likes: record.likes,
        comments: record.comments,
        shares: record.shares,
        saves: record.saves,
        reach: record.reach,
      });
      if (computedEr !== null) record.engagementRate = computedEr;
    }

    record.updatedBy = new mongoose.Types.ObjectId(req.user!.id);
    record.editHistory.push({
      editedBy: new mongoose.Types.ObjectId(req.user!.id),
      editedAt: new Date(),
      summary: editSummary,
    });

    await record.save();

    await logActivity({
      actorId: req.user!.id,
      actorRole: req.user!.role,
      clientId: record.clientId.toString(),
      action: 'EDIT_GROWTH_RECORD',
      entityType: 'ClientGrowthRecord',
      entityId: record._id.toString(),
      details: {
        reportingMonth: record.reportingMonth,
        reportingYear: record.reportingYear,
        editSummary,
      },
    });

    const comparison = computeRecordComparison(record, previous);

    res.json({ record, comparison });
  } catch (err) {
    next(err);
  }
});

export default router;
