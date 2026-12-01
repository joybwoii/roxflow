import { Router } from 'express';
import mongoose from 'mongoose';
import { z } from 'zod';
import { assertClientAccess, authenticate, requireRole } from '../middleware/auth';
import { Client } from '../models/Client';
import { ClientServiceCycle } from '../models/ClientServiceCycle';
import { Invoice } from '../models/Invoice';
import { logActivity } from '../services/activityLog.service';
import { createNotifications } from '../services/notification.service';

const router = Router();
router.use(authenticate);

// List invoices (ADMIN: all, CLIENT: own only; STAFF restricted from pricing/financials)
router.get('/', requireRole('ADMIN', 'CLIENT'), async (req, res, next) => {
  try {
    const query: Record<string, unknown> = {};
    if (req.user!.role === 'CLIENT') {
      if (!req.user!.clientId) {
        res.json({ invoices: [] });
        return;
      }
      query.clientId = new mongoose.Types.ObjectId(req.user!.clientId);
    } else if (req.user!.role === 'STAFF') {
      const assignedClients = await Client.find({ assignedStaff: req.user!.id }).select('_id');
      query.clientId = { $in: assignedClients.map((c) => c._id) };
    }

    if (req.query.clientId && req.user!.role !== 'CLIENT') {
      query.clientId = new mongoose.Types.ObjectId(String(req.query.clientId));
    }
    if (req.query.paymentStatus) query.paymentStatus = req.query.paymentStatus;
    if (req.query.billingMonth) query.billingMonth = Number(req.query.billingMonth);
    if (req.query.billingYear) query.billingYear = Number(req.query.billingYear);

    const invoices = await Invoice.find(query)
      .populate('clientId', 'businessName clientCode')
      .sort({ billingYear: -1, billingMonth: -1, invoiceDate: -1 });

    res.json({ invoices });
  } catch (err) {
    next(err);
  }
});

// Get single invoice
router.get('/:id', requireRole('ADMIN', 'CLIENT'), async (req, res, next) => {
  try {
    const invoice = await Invoice.findById(req.params.id).populate(
      'clientId',
      'businessName clientCode'
    );
    if (!invoice) {
      res.status(404).json({ message: 'Invoice not found' });
      return;
    }

    const access = await assertClientAccess(req.user!, invoice.clientId._id.toString());
    if (!access.allowed) {
      res.status(access.status || 403).json({ message: access.message });
      return;
    }

    res.json({ invoice });
  } catch (err) {
    next(err);
  }
});

const createInvoiceSchema = z.object({
  clientId: z.string(),
  invoiceNumber: z.string().min(2),
  billingMonth: z.coerce.number().min(1).max(12),
  billingYear: z.coerce.number().min(2020).max(2100),
  invoiceDate: z.string(),
  dueDate: z.string(),
  amount: z.coerce.number().min(0),
  paymentStatus: z.enum(['PAID', 'PENDING', 'OVERDUE', 'PARTIALLY_PAID']).default('PENDING'),
  pdfUrl: z.string().optional(),
  notes: z.string().optional(),
});

router.post('/', requireRole('ADMIN'), async (req, res, next) => {
  try {
    const data = createInvoiceSchema.parse(req.body);
    const access = await assertClientAccess(req.user!, data.clientId);
    if (!access.allowed) {
      res.status(access.status || 403).json({ message: access.message });
      return;
    }

    const cycle = await ClientServiceCycle.findOne({
      clientId: data.clientId,
      month: data.billingMonth,
      year: data.billingYear,
    });

    const invoice = await Invoice.create({
      clientId: new mongoose.Types.ObjectId(data.clientId),
      serviceCycleId: cycle?._id,
      invoiceNumber: data.invoiceNumber,
      billingMonth: data.billingMonth,
      billingYear: data.billingYear,
      invoiceDate: new Date(data.invoiceDate),
      dueDate: new Date(data.dueDate),
      amount: data.amount,
      paymentStatus: data.paymentStatus,
      pdfUrl: data.pdfUrl,
      notes: data.notes,
      uploadedBy: new mongoose.Types.ObjectId(req.user!.id),
    });

    const client = await Client.findById(data.clientId);
    if (client?.userId) {
      await createNotifications({
        userIds: [client.userId.toString()],
        clientId: data.clientId,
        type: 'INVOICE_UPLOADED',
        title: `New Invoice ${data.invoiceNumber}`,
        message: `Invoice ${data.invoiceNumber} for ${data.billingMonth}/${data.billingYear} has been uploaded.`,
        link: '/client/invoices',
      });
    }

    await logActivity({
      actorId: req.user!.id,
      actorRole: req.user!.role,
      clientId: data.clientId,
      action: 'CREATE_INVOICE',
      entityType: 'Invoice',
      entityId: invoice._id.toString(),
      details: { invoiceNumber: data.invoiceNumber, amount: data.amount },
    });

    const populated = await Invoice.findById(invoice._id).populate(
      'clientId',
      'businessName clientCode'
    );
    res.status(201).json({ invoice: populated });
  } catch (err) {
    next(err);
  }
});

const updateInvoiceSchema = z.object({
  invoiceDate: z.string().optional(),
  dueDate: z.string().optional(),
  amount: z.coerce.number().min(0).optional(),
  paymentStatus: z.enum(['PAID', 'PENDING', 'OVERDUE', 'PARTIALLY_PAID']).optional(),
  pdfUrl: z.string().optional(),
  notes: z.string().optional(),
});

router.patch('/:id', requireRole('ADMIN'), async (req, res, next) => {
  try {
    const invoice = await Invoice.findById(req.params.id);
    if (!invoice) {
      res.status(404).json({ message: 'Invoice not found' });
      return;
    }

    const access = await assertClientAccess(req.user!, invoice.clientId.toString());
    if (!access.allowed) {
      res.status(access.status || 403).json({ message: access.message });
      return;
    }

    const data = updateInvoiceSchema.parse(req.body);
    if (data.invoiceDate) invoice.invoiceDate = new Date(data.invoiceDate);
    if (data.dueDate) invoice.dueDate = new Date(data.dueDate);
    if (data.amount !== undefined) invoice.amount = data.amount;
    if (data.paymentStatus) invoice.paymentStatus = data.paymentStatus;
    if (data.pdfUrl !== undefined) invoice.pdfUrl = data.pdfUrl;
    if (data.notes !== undefined) invoice.notes = data.notes;

    await invoice.save();
    const populated = await Invoice.findById(invoice._id).populate(
      'clientId',
      'businessName clientCode'
    );
    res.json({ invoice: populated });
  } catch (err) {
    next(err);
  }
});

export default router;
