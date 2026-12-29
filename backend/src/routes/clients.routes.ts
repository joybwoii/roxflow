import bcrypt from 'bcryptjs';
import crypto from 'crypto';
import { Router } from 'express';
import mongoose from 'mongoose';
import { z } from 'zod';
import { env } from '../config/env';
import { assertClientAccess, authenticate, requireRole } from '../middleware/auth';
import { ActivityLog } from '../models/ActivityLog';
import { Client } from '../models/Client';
import { ClientAssignment } from '../models/ClientAssignment';
import { ClientServiceCycle } from '../models/ClientServiceCycle';
import { ContentItem } from '../models/ContentItem';
import { Invitation } from '../models/Invitation';
import { Invoice } from '../models/Invoice';
import { PerformanceReport } from '../models/PerformanceReport';
import { Ticket } from '../models/Ticket';
import { User } from '../models/User';
import { logActivity } from '../services/activityLog.service';
import { sendEmailNotification } from '../services/notification.service';
import {
  calculateCompletionPercentage,
  calculatePendingDeliverables,
} from '../utils/calculations';
import { hashToken } from './auth.routes';

const router = Router();
router.use(authenticate);

function serializeClientForRole(client: any, role: string) {
  const obj = typeof client.toObject === 'function' ? client.toObject() : { ...client };
  if (role === 'STAFF') {
    return {
      _id: obj._id,
      clientCode: obj.clientCode,
      businessName: obj.businessName,
      businessCategory: obj.businessCategory,
      description: obj.description,
      instagramUrl: obj.instagramUrl,
      websiteUrl: obj.websiteUrl,
      accountStatus: obj.accountStatus,
      monthlyDeliverableTarget: obj.monthlyDeliverableTarget,
      assignedStaff: obj.assignedStaff,
      showGrowthSummaryToClient: obj.showGrowthSummaryToClient,
      createdAt: obj.createdAt,
      updatedAt: obj.updatedAt,
    };
  }
  return obj;
}

async function generateUniqueClientCode(): Promise<string> {
  const count = await Client.countDocuments();
  const num = String(count + 1).padStart(4, '0');
  const code = `CL-${new Date().getFullYear()}-${num}`;
  const exists = await Client.findOne({ clientCode: code });
  if (exists) {
    return `CL-${new Date().getFullYear()}-${Date.now().toString().slice(-4)}`;
  }
  return code;
}

export async function calculateClientMonthlyMetrics(
  clientId: string,
  month: number,
  year: number,
  role = 'ADMIN'
) {
  const [client, cycle, items, invoice] = await Promise.all([
    Client.findById(clientId).lean(),
    ClientServiceCycle.findOne({ clientId, month, year }).lean(),
    ContentItem.find({ clientId, month, year }).select('publishingStatus').lean(),
    role === 'STAFF'
      ? Promise.resolve(null)
      : Invoice.findOne({
          clientId,
          billingMonth: month,
          billingYear: year,
        })
          .sort({ createdAt: -1 })
          .lean(),
  ]);

  if (!client) return null;

  const totalDeliverables = cycle ? cycle.deliverableTarget : client.monthlyDeliverableTarget;
  const postedCount = items.filter((i) => i.publishingStatus === 'POSTED').length;
  const pendingCount = calculatePendingDeliverables(postedCount, totalDeliverables);
  const completionPercentage = calculateCompletionPercentage(postedCount, totalDeliverables);

  const base = {
    clientId,
    clientName: client.businessName,
    clientCode: client.clientCode,
    month,
    year,
    totalDeliverables,
    totalPlanned: items.length,
    postedCount,
    pendingCount,
    completionPercentage,
  };

  if (role === 'STAFF') {
    return base;
  }

  return {
    ...base,
    invoiceDate: invoice?.invoiceDate || cycle?.invoiceDate || null,
    invoiceAmount: invoice?.amount ?? cycle?.serviceAmount ?? client.monthlyServiceAmount,
    invoicePaymentStatus: invoice?.paymentStatus || 'PENDING',
    serviceCycle: cycle || {
      cycleStartDate: client.serviceCycleStartDate,
      cycleEndDate: client.serviceCycleEndDate,
      invoiceDay: client.invoiceDate,
    },
  };
}

// Admin & Staff overview dashboard summary
router.get('/overview/summary', requireRole('ADMIN', 'STAFF'), async (req, res, next) => {
  try {
    const now = new Date();
    const month = Number(req.query.month) || now.getMonth() + 1;
    const year = Number(req.query.year) || now.getFullYear();
    const filterClientId = req.query.clientId as string | undefined;
    const filterStaffId = req.query.staffId as string | undefined;

    const clientQuery: Record<string, unknown> = {};
    if (req.user!.role === 'STAFF') {
      clientQuery.assignedStaff = new mongoose.Types.ObjectId(req.user!.id);
    }
    if (filterClientId && mongoose.Types.ObjectId.isValid(filterClientId)) {
      clientQuery._id = new mongoose.Types.ObjectId(filterClientId);
    }
    if (filterStaffId && mongoose.Types.ObjectId.isValid(filterStaffId)) {
      clientQuery.assignedStaff = new mongoose.Types.ObjectId(filterStaffId);
    }

    const clients = await Client.find(clientQuery)
      .populate('assignedStaff', 'name email designation')
      .sort({ createdAt: -1 });

    const clientIds = clients.map((c) => c._id);

    const [
      staffCount,
      openTickets,
      unresolvedTickets,
      reportsAwaitingReview,
      reportsPublished,
      pendingInvoices,
      cycles,
      contentAgg,
      invoices,
    ] = await Promise.all([
      User.countDocuments({ role: 'STAFF', isActive: true }),
      Ticket.countDocuments({ clientId: { $in: clientIds }, status: 'OPEN' }),
      Ticket.countDocuments({
        clientId: { $in: clientIds },
        status: { $in: ['OPEN', 'IN_PROGRESS', 'WAITING_FOR_CLIENT'] },
      }),
      PerformanceReport.countDocuments({
        clientId: { $in: clientIds },
        month,
        year,
        status: 'SUBMITTED',
      }),
      PerformanceReport.countDocuments({
        clientId: { $in: clientIds },
        month,
        year,
        status: 'PUBLISHED',
      }),
      Invoice.countDocuments({
        clientId: { $in: clientIds },
        paymentStatus: { $in: ['PENDING', 'OVERDUE', 'PARTIALLY_PAID'] },
      }),
      ClientServiceCycle.find({ clientId: { $in: clientIds }, month, year }).lean(),
      ContentItem.aggregate([
        { $match: { clientId: { $in: clientIds }, month, year } },
        {
          $group: {
            _id: '$clientId',
            postedCount: {
              $sum: { $cond: [{ $eq: ['$publishingStatus', 'POSTED'] }, 1, 0] },
            },
          },
        },
      ]),
      req.user!.role === 'STAFF'
        ? Promise.resolve([])
        : Invoice.find({
            clientId: { $in: clientIds },
            billingMonth: month,
            billingYear: year,
          })
            .sort({ createdAt: -1 })
            .lean(),
    ]);

    const cycleByClient = new Map<string, any>(
      cycles.map((cy) => [cy.clientId.toString(), cy])
    );
    const postedByClient = new Map<string, number>(
      contentAgg.map((g: any) => [g._id.toString(), g.postedCount])
    );
    const invoiceByClient = new Map<string, any>();
    for (const inv of invoices as any[]) {
      const cid = inv.clientId.toString();
      if (!invoiceByClient.has(cid)) invoiceByClient.set(cid, inv);
    }

    let totalMonthlyDeliverables = 0;
    let totalPostedContent = 0;
    let totalPendingContent = 0;
    const clientRows = [];

    for (const c of clients) {
      const cid = c._id.toString();
      const cycle = cycleByClient.get(cid);
      const totalDeliverables = cycle ? cycle.deliverableTarget : c.monthlyDeliverableTarget;
      const postedCount = postedByClient.get(cid) || 0;
      const pendingCount = calculatePendingDeliverables(postedCount, totalDeliverables);
      const completionPercentage = calculateCompletionPercentage(postedCount, totalDeliverables);

      if (c.accountStatus === 'ACTIVE') {
        totalMonthlyDeliverables += totalDeliverables;
        totalPostedContent += postedCount;
        totalPendingContent += pendingCount;
      }

      const row: Record<string, unknown> = {
        _id: c._id,
        clientCode: c.clientCode,
        businessName: c.businessName,
        accountStatus: c.accountStatus,
        assignedStaff: c.assignedStaff,
        monthlyTarget: totalDeliverables,
        posted: postedCount,
        pending: pendingCount,
        completion: completionPercentage,
      };
      if (req.user!.role === 'ADMIN') {
        const inv = invoiceByClient.get(cid);
        row.invoiceDate = inv?.invoiceDate || cycle?.invoiceDate || null;
        row.invoiceStatus = inv?.paymentStatus || 'PENDING';
      }
      clientRows.push(row);
    }

    const monthlyCompletionPercentage = calculateCompletionPercentage(
      totalPostedContent,
      totalMonthlyDeliverables
    );

    const recentLogs = await ActivityLog.find(
      req.user!.role === 'ADMIN' ? {} : { clientId: { $in: clientIds } }
    )
      .populate('actorId', 'name role')
      .sort({ createdAt: -1 })
      .limit(12);

    res.json({
      month,
      year,
      summary: {
        totalActiveClients: clients.filter((c) => c.accountStatus === 'ACTIVE').length,
        totalStaff: staffCount,
        totalMonthlyDeliverables,
        totalPostedContent,
        totalPendingContent,
        monthlyCompletionPercentage,
        openTickets,
        unresolvedTickets,
        reportsAwaitingReview,
        reportsPublished,
        pendingInvoices: req.user!.role === 'ADMIN' ? pendingInvoices : undefined,
      },
      clients: clientRows,
      recentActivity: recentLogs,
    });
  } catch (err) {
    next(err);
  }
});

// List clients
router.get('/', async (req, res, next) => {
  try {
    const query: Record<string, unknown> = {};
    if (req.user!.role === 'CLIENT') {
      if (!req.user!.clientId) {
        res.json({ clients: [] });
        return;
      }
      query._id = new mongoose.Types.ObjectId(req.user!.clientId);
    } else if (req.user!.role === 'STAFF') {
      query.assignedStaff = new mongoose.Types.ObjectId(req.user!.id);
    }

    if (req.query.status) {
      query.accountStatus = req.query.status;
    }

    const clients = await Client.find(query)
      .populate('assignedStaff', 'name email designation')
      .sort({ createdAt: -1 });

    res.json({
      clients: clients.map((c) => serializeClientForRole(c, req.user!.role)),
    });
  } catch (err) {
    next(err);
  }
});

const createClientSchema = z.object({
  businessName: z.string().min(2),
  contactPerson: z.string().min(2),
  email: z.string().email(),
  phone: z.string().min(5),
  whatsappNumber: z.string().optional(),
  businessCategory: z.string().min(2),
  description: z.string().optional(),
  instagramUrl: z.string().optional(),
  websiteUrl: z.string().optional(),
  monthlyPackageName: z.string().min(2),
  monthlyDeliverableTarget: z.coerce.number().min(0),
  monthlyServiceAmount: z.coerce.number().min(0),
  invoiceDate: z.coerce.number().min(1).max(31),
  serviceCycleStartDate: z.string(),
  serviceCycleEndDate: z.string(),
  assignedStaff: z.array(z.string()).optional(),
  portalPassword: z.preprocess(
    (v) => (v === '' ? undefined : v),
    z.string().min(6).optional()
  ),
});

// Create client (ADMIN ONLY — Staff cannot independently create clients or issue client logins)
router.post('/', requireRole('ADMIN'), async (req, res, next) => {
  try {
    const data = createClientSchema.parse(req.body);
    const clientCode = await generateUniqueClientCode();

    const staffIds = Array.from(new Set<string>(data.assignedStaff || []));

    const client = await Client.create({
      clientCode,
      businessName: data.businessName,
      contactPerson: data.contactPerson,
      email: data.email.toLowerCase(),
      phone: data.phone,
      whatsappNumber: data.whatsappNumber || data.phone,
      businessCategory: data.businessCategory,
      description: data.description,
      instagramUrl: data.instagramUrl,
      websiteUrl: data.websiteUrl,
      monthlyPackageName: data.monthlyPackageName,
      monthlyDeliverableTarget: data.monthlyDeliverableTarget,
      monthlyServiceAmount: data.monthlyServiceAmount,
      invoiceDate: data.invoiceDate,
      serviceCycleStartDate: new Date(data.serviceCycleStartDate),
      serviceCycleEndDate: new Date(data.serviceCycleEndDate),
      assignedStaff: staffIds.map((id) => new mongoose.Types.ObjectId(id)),
      createdBy: new mongoose.Types.ObjectId(req.user!.id),
    });

    for (let i = 0; i < staffIds.length; i++) {
      await ClientAssignment.findOneAndUpdate(
        { clientId: client._id, staffId: staffIds[i] },
        {
          clientId: client._id,
          staffId: new mongoose.Types.ObjectId(staffIds[i]),
          roleTitle: i === 0 ? 'Primary Account Manager' : 'Team Member',
          isPrimary: i === 0,
          assignedBy: new mongoose.Types.ObjectId(req.user!.id),
        },
        { upsert: true }
      );
    }

    // Create client portal login user & invitation
    let invitationUrl: string | undefined;
    let portalUser = await User.findOne({ email: data.email.toLowerCase() });
    if (!portalUser) {
      const hasExplicitPassword = Boolean(data.portalPassword);
      const tempSecret = data.portalPassword || crypto.randomBytes(16).toString('hex');
      const passwordHash = await bcrypt.hash(tempSecret, 10);
      portalUser = await User.create({
        name: data.contactPerson,
        email: data.email.toLowerCase(),
        passwordHash,
        role: 'CLIENT',
        phone: data.phone,
        clientId: client._id,
        isActive: true,
        invitationStatus: hasExplicitPassword ? 'ACTIVE' : 'PENDING',
      });
      client.userId = portalUser._id;
      await client.save();

      const rawToken = crypto.randomBytes(32).toString('hex');
      await Invitation.create({
        email: portalUser.email,
        userId: portalUser._id,
        role: 'CLIENT',
        clientId: client._id,
        tokenHash: hashToken(rawToken),
        expiresAt: new Date(Date.now() + 72 * 60 * 60 * 1000),
        invitedBy: new mongoose.Types.ObjectId(req.user!.id),
      });
      invitationUrl = `${env.frontendUrl}/accept-invitation?token=${rawToken}`;
      await sendEmailNotification(
        portalUser.email,
        `Welcome to ROXFLOW — ${client.businessName} Portal`,
        `<p>Hello ${data.contactPerson},</p><p>Your ROXFLOW Client Portal for ${client.businessName} is ready. Set your password and activate your account here:</p><p><a href="${invitationUrl}">${invitationUrl}</a></p>`
      );
    }

    // Create initial service cycle record for current month
    const startDate = new Date(data.serviceCycleStartDate);
    const m = startDate.getMonth() + 1;
    const y = startDate.getFullYear();
    await ClientServiceCycle.findOneAndUpdate(
      { clientId: client._id, month: m, year: y },
      {
        clientId: client._id,
        month: m,
        year: y,
        deliverableTarget: data.monthlyDeliverableTarget,
        serviceAmount: data.monthlyServiceAmount,
        invoiceDate: new Date(y, m - 1, Math.min(data.invoiceDate, new Date(y, m, 0).getDate())),
        cycleStartDate: startDate,
        cycleEndDate: new Date(data.serviceCycleEndDate),
      },
      { upsert: true, new: true }
    );

    await logActivity({
      actorId: req.user!.id,
      actorRole: req.user!.role,
      clientId: client._id.toString(),
      action: 'CREATE_CLIENT',
      entityType: 'Client',
      entityId: client._id.toString(),
      details: { businessName: client.businessName, clientCode },
    });

    const populated = await Client.findById(client._id).populate(
      'assignedStaff',
      'name email designation'
    );
    res.status(201).json({ client: populated, invitationUrl });
  } catch (err) {
    next(err);
  }
});

// Get single client
router.get('/:id', async (req, res, next) => {
  try {
    const access = await assertClientAccess(req.user!, req.params.id);
    if (!access.allowed) {
      res.status(access.status || 403).json({ message: access.message });
      return;
    }

    const client = await Client.findById(req.params.id).populate(
      'assignedStaff',
      'name email designation phone'
    );
    if (!client) {
      res.status(404).json({ message: 'Client not found' });
      return;
    }
    res.json({ client: serializeClientForRole(client, req.user!.role) });
  } catch (err) {
    next(err);
  }
});

// Get client monthly dashboard metrics
router.get('/:id/metrics', async (req, res, next) => {
  try {
    const access = await assertClientAccess(req.user!, req.params.id);
    if (!access.allowed) {
      res.status(access.status || 403).json({ message: access.message });
      return;
    }

    const now = new Date();
    const month = Number(req.query.month) || now.getMonth() + 1;
    const year = Number(req.query.year) || now.getFullYear();

    const metrics = await calculateClientMonthlyMetrics(
      String(req.params.id),
      month,
      year,
      req.user!.role
    );
    if (!metrics) {
      res.status(404).json({ message: 'Client not found' });
      return;
    }

    res.json({ metrics });
  } catch (err) {
    next(err);
  }
});

const updateClientSchema = z.object({
  businessName: z.string().min(2).optional(),
  contactPerson: z.string().min(2).optional(),
  phone: z.string().min(5).optional(),
  whatsappNumber: z.string().optional(),
  businessCategory: z.string().optional(),
  description: z.string().optional(),
  instagramUrl: z.string().optional(),
  websiteUrl: z.string().optional(),
  accountStatus: z.enum(['ACTIVE', 'INACTIVE']).optional(),
  monthlyPackageName: z.string().optional(),
  monthlyDeliverableTarget: z.coerce.number().min(0).optional(),
  monthlyServiceAmount: z.coerce.number().min(0).optional(),
  invoiceDate: z.coerce.number().min(1).max(31).optional(),
  serviceCycleStartDate: z.string().optional(),
  serviceCycleEndDate: z.string().optional(),
  assignedStaff: z.array(z.string()).optional(),
  showGrowthSummaryToClient: z.boolean().optional(),
  portalPassword: z.preprocess(
    (v) => (v === '' ? undefined : v),
    z.string().min(6).optional()
  ),
});

router.patch('/:id', requireRole('ADMIN'), async (req, res, next) => {
  try {
    const access = await assertClientAccess(req.user!, String(req.params.id));
    if (!access.allowed) {
      res.status(access.status || 403).json({ message: access.message });
      return;
    }

    const data = updateClientSchema.parse(req.body);
    const client = await Client.findById(req.params.id);
    if (!client) {
      res.status(404).json({ message: 'Client not found' });
      return;
    }

    if (data.businessName !== undefined) client.businessName = data.businessName;
    if (data.contactPerson !== undefined) client.contactPerson = data.contactPerson;
    if (data.phone !== undefined) client.phone = data.phone;
    if (data.whatsappNumber !== undefined) client.whatsappNumber = data.whatsappNumber;
    if (data.businessCategory !== undefined) client.businessCategory = data.businessCategory;
    if (data.description !== undefined) client.description = data.description;
    if (data.instagramUrl !== undefined) client.instagramUrl = data.instagramUrl;
    if (data.websiteUrl !== undefined) client.websiteUrl = data.websiteUrl;
    if (data.accountStatus !== undefined && req.user!.role === 'ADMIN') {
      client.accountStatus = data.accountStatus;
    }
    if (data.monthlyPackageName !== undefined) client.monthlyPackageName = data.monthlyPackageName;
    if (data.monthlyDeliverableTarget !== undefined)
      client.monthlyDeliverableTarget = data.monthlyDeliverableTarget;
    if (data.monthlyServiceAmount !== undefined)
      client.monthlyServiceAmount = data.monthlyServiceAmount;
    if (data.invoiceDate !== undefined) client.invoiceDate = data.invoiceDate;
    if (data.serviceCycleStartDate !== undefined)
      client.serviceCycleStartDate = new Date(data.serviceCycleStartDate);
    if (data.serviceCycleEndDate !== undefined)
      client.serviceCycleEndDate = new Date(data.serviceCycleEndDate);
    if (data.assignedStaff !== undefined) {
      client.assignedStaff = data.assignedStaff.map((id) => new mongoose.Types.ObjectId(id));
    }
    if (data.showGrowthSummaryToClient !== undefined && req.user!.role === 'ADMIN') {
      client.showGrowthSummaryToClient = data.showGrowthSummaryToClient;
    }

    if (data.portalPassword && req.user!.role === 'ADMIN') {
      const passwordHash = await bcrypt.hash(data.portalPassword, 10);
      if (client.userId) {
        await User.findByIdAndUpdate(client.userId, { passwordHash });
      } else {
        const existingUser = await User.findOne({ email: client.email });
        if (existingUser) {
          existingUser.passwordHash = passwordHash;
          await existingUser.save();
          client.userId = existingUser._id;
        }
      }
    }

    await client.save();

    // Sync current month and cycle-start month ClientServiceCycle so dashboard metrics match updated client target/amount/dates
    const hasCycleFieldChange =
      data.monthlyDeliverableTarget !== undefined ||
      data.monthlyServiceAmount !== undefined ||
      data.invoiceDate !== undefined ||
      data.serviceCycleStartDate !== undefined ||
      data.serviceCycleEndDate !== undefined;

    if (hasCycleFieldChange) {
      const now = new Date();
      const targetMonths = [
        { month: now.getMonth() + 1, year: now.getFullYear() },
        {
          month: client.serviceCycleStartDate.getMonth() + 1,
          year: client.serviceCycleStartDate.getFullYear(),
        },
      ];
      const seen = new Set<string>();
      for (const tm of targetMonths) {
        const key = `${tm.year}-${tm.month}`;
        if (seen.has(key)) continue;
        seen.add(key);
        await ClientServiceCycle.findOneAndUpdate(
          { clientId: client._id, month: tm.month, year: tm.year },
          {
            clientId: client._id,
            month: tm.month,
            year: tm.year,
            deliverableTarget: client.monthlyDeliverableTarget,
            serviceAmount: client.monthlyServiceAmount,
            invoiceDate: new Date(
              tm.year,
              tm.month - 1,
              Math.min(client.invoiceDate, 28)
            ),
            cycleStartDate: client.serviceCycleStartDate,
            cycleEndDate: client.serviceCycleEndDate,
          },
          { upsert: true, new: true }
        );
      }
    }

    await logActivity({
      actorId: req.user!.id,
      actorRole: req.user!.role,
      clientId: client._id.toString(),
      action: 'UPDATE_CLIENT',
      entityType: 'Client',
      entityId: client._id.toString(),
    });

    const populated = await Client.findById(client._id).populate(
      'assignedStaff',
      'name email designation'
    );
    res.json({ client: populated });
  } catch (err) {
    next(err);
  }
});

// Configure or update a specific monthly service cycle
const cycleSchema = z.object({
  month: z.coerce.number().min(1).max(12),
  year: z.coerce.number().min(2020).max(2100),
  deliverableTarget: z.coerce.number().min(0),
  serviceAmount: z.coerce.number().min(0),
  invoiceDate: z.string(),
  cycleStartDate: z.string(),
  cycleEndDate: z.string(),
  notes: z.string().optional(),
});

router.put('/:id/cycles', requireRole('ADMIN'), async (req, res, next) => {
  try {
    const clientId = String(req.params.id);
    const access = await assertClientAccess(req.user!, clientId);
    if (!access.allowed) {
      res.status(access.status || 403).json({ message: access.message });
      return;
    }

    const data = cycleSchema.parse(req.body);
    const cycle = await ClientServiceCycle.findOneAndUpdate(
      { clientId, month: data.month, year: data.year },
      {
        clientId: new mongoose.Types.ObjectId(clientId),
        month: data.month,
        year: data.year,
        deliverableTarget: data.deliverableTarget,
        serviceAmount: data.serviceAmount,
        invoiceDate: new Date(data.invoiceDate),
        cycleStartDate: new Date(data.cycleStartDate),
        cycleEndDate: new Date(data.cycleEndDate),
        notes: data.notes,
      },
      { upsert: true, new: true }
    );

    res.json({ cycle });
  } catch (err) {
    next(err);
  }
});

router.get('/:id/cycles', requireRole('ADMIN', 'CLIENT'), async (req, res, next) => {
  try {
    const clientId = String(req.params.id);
    const access = await assertClientAccess(req.user!, clientId);
    if (!access.allowed) {
      res.status(access.status || 403).json({ message: access.message });
      return;
    }

    const cycles = await ClientServiceCycle.find({ clientId }).sort({
      year: -1,
      month: -1,
    });
    res.json({ cycles });
  } catch (err) {
    next(err);
  }
});

// Dedicated Client Assignment Management (Admin assigns/reassigns staff with roles)
router.get('/:id/assignments', requireRole('ADMIN', 'STAFF'), async (req, res, next) => {
  try {
    const clientId = String(req.params.id);
    const access = await assertClientAccess(req.user!, clientId);
    if (!access.allowed) {
      res.status(access.status || 403).json({ message: access.message });
      return;
    }

    const assignments = await ClientAssignment.find({ clientId })
      .populate('staffId', 'name email designation department isActive')
      .sort({ isPrimary: -1, createdAt: 1 });
    res.json({ assignments });
  } catch (err) {
    next(err);
  }
});

const assignmentsSchema = z.object({
  assignments: z.array(
    z.object({
      staffId: z.string(),
      roleTitle: z.string().min(2).default('Account Manager'),
      isPrimary: z.boolean().default(false),
    })
  ),
});

router.put('/:id/assignments', requireRole('ADMIN'), async (req, res, next) => {
  try {
    const clientId = String(req.params.id);
    const { assignments } = assignmentsSchema.parse(req.body);
    const client = await Client.findById(clientId);
    if (!client) {
      res.status(404).json({ message: 'Client not found' });
      return;
    }

    await ClientAssignment.deleteMany({ clientId });
    if (assignments.length > 0) {
      await ClientAssignment.insertMany(
        assignments.map((a) => ({
          clientId: client._id,
          staffId: new mongoose.Types.ObjectId(a.staffId),
          roleTitle: a.roleTitle,
          isPrimary: a.isPrimary,
          assignedBy: new mongoose.Types.ObjectId(req.user!.id),
        }))
      );
    }

    client.assignedStaff = assignments.map((a) => new mongoose.Types.ObjectId(a.staffId));
    await client.save();

    await logActivity({
      actorId: req.user!.id,
      actorRole: req.user!.role,
      clientId,
      action: 'UPDATE_CLIENT_ASSIGNMENTS',
      entityType: 'ClientAssignment',
      entityId: clientId,
      details: { count: assignments.length },
    });

    const updated = await ClientAssignment.find({ clientId }).populate(
      'staffId',
      'name email designation department'
    );
    res.json({ assignments: updated });
  } catch (err) {
    next(err);
  }
});

export default router;
