import crypto from 'crypto';
import { Router } from 'express';
import mongoose from 'mongoose';
import { z } from 'zod';
import { assertClientAccess, authenticate, requireRole } from '../middleware/auth';
import { Client } from '../models/Client';
import { ClientServiceCycle } from '../models/ClientServiceCycle';
import { Invoice } from '../models/Invoice';
import { logActivity } from '../services/activityLog.service';
import { createNotifications } from '../services/notification.service';
import { generateInvoicePdf } from '../services/pdf.service';
import { calculateInvoiceBalance, calculateInvoiceTotals } from '../utils/calculations';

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
    }

    if (req.query.clientId && req.user!.role === 'ADMIN') {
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

// Download branded Invoice PDF (generated on-demand)
router.get('/:id/pdf', requireRole('ADMIN', 'CLIENT'), async (req, res, next) => {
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

    const client = await Client.findById(invoice.clientId);
    if (!client) {
      res.status(404).json({ message: 'Client not found' });
      return;
    }

    const pdfBuffer = await generateInvoicePdf({ client, invoice });
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="ROXFLOW-Invoice-${invoice.invoiceNumber}.pdf"`
    );
    res.send(pdfBuffer);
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
  taxableAmount: z.coerce.number().min(0).optional(),
  gstRate: z.coerce.number().min(0).max(100).default(0),
  amount: z.coerce.number().min(0).optional(),
  initialPaidAmount: z.coerce.number().min(0).optional(),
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

    const baseTaxable =
      data.taxableAmount !== undefined ? data.taxableAmount : (data.amount ?? 0);
    const totals = calculateInvoiceTotals({
      taxableAmount: baseTaxable,
      gstRate: data.gstRate,
    });

    const initialPayments = [];
    if (data.initialPaidAmount && data.initialPaidAmount > 0) {
      if (data.initialPaidAmount > totals.totalAmount) {
        res.status(400).json({
          message: 'Initial payment amount cannot exceed the invoice total',
        });
        return;
      }
      initialPayments.push({
        paymentId: `PAY-${crypto.randomBytes(4).toString('hex').toUpperCase()}`,
        amount: data.initialPaidAmount,
        paidAt: new Date(data.invoiceDate),
        method: 'BANK_TRANSFER' as const,
        notes: 'Initial payment recorded at invoice creation',
        recordedBy: new mongoose.Types.ObjectId(req.user!.id),
      });
    } else if (data.paymentStatus === 'PAID' && totals.totalAmount > 0) {
      initialPayments.push({
        paymentId: `PAY-${crypto.randomBytes(4).toString('hex').toUpperCase()}`,
        amount: totals.totalAmount,
        paidAt: new Date(data.invoiceDate),
        method: 'BANK_TRANSFER' as const,
        notes: 'Marked paid on creation',
        recordedBy: new mongoose.Types.ObjectId(req.user!.id),
      });
    }

    const balance = calculateInvoiceBalance({
      totalAmount: totals.totalAmount,
      payments: initialPayments,
      currentStatus: data.paymentStatus,
    });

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
      taxableAmount: totals.taxableAmount,
      gstRate: totals.gstRate,
      gstAmount: totals.gstAmount,
      amount: totals.totalAmount,
      paidAmount: balance.paidAmount,
      outstandingBalance: balance.outstandingBalance,
      payments: initialPayments,
      paymentStatus: balance.derivedStatus,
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
      details: {
        invoiceNumber: data.invoiceNumber,
        totalAmount: totals.totalAmount,
        outstandingBalance: balance.outstandingBalance,
      },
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
  taxableAmount: z.coerce.number().min(0).optional(),
  gstRate: z.coerce.number().min(0).max(100).optional(),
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
    if (data.pdfUrl !== undefined) invoice.pdfUrl = data.pdfUrl;
    if (data.notes !== undefined) invoice.notes = data.notes;

    if (
      data.taxableAmount !== undefined ||
      data.gstRate !== undefined ||
      data.amount !== undefined
    ) {
      const nextTaxable =
        data.taxableAmount !== undefined
          ? data.taxableAmount
          : data.amount !== undefined
            ? data.amount
            : invoice.taxableAmount || invoice.amount;
      const nextGstRate = data.gstRate !== undefined ? data.gstRate : invoice.gstRate || 0;
      const totals = calculateInvoiceTotals({
        taxableAmount: nextTaxable,
        gstRate: nextGstRate,
      });
      invoice.taxableAmount = totals.taxableAmount;
      invoice.gstRate = totals.gstRate;
      invoice.gstAmount = totals.gstAmount;
      invoice.amount = totals.totalAmount;
    }

    if (data.paymentStatus === 'PAID' && invoice.payments.length === 0 && invoice.amount > 0) {
      invoice.payments.push({
        paymentId: `PAY-${crypto.randomBytes(4).toString('hex').toUpperCase()}`,
        amount: invoice.amount,
        paidAt: new Date(),
        method: 'BANK_TRANSFER',
        notes: 'Settled via status update',
        recordedBy: new mongoose.Types.ObjectId(req.user!.id),
      });
    }

    const balance = calculateInvoiceBalance({
      totalAmount: invoice.amount,
      payments: invoice.payments,
      currentStatus: data.paymentStatus || invoice.paymentStatus,
    });

    invoice.paidAmount = balance.paidAmount;
    invoice.outstandingBalance = balance.outstandingBalance;
    invoice.paymentStatus =
      data.paymentStatus === 'OVERDUE' && balance.outstandingBalance > 0
        ? 'OVERDUE'
        : balance.derivedStatus;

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

const recordPaymentSchema = z.object({
  amount: z.coerce.number().positive(),
  paidAt: z.string().optional(),
  method: z.enum(['BANK_TRANSFER', 'UPI', 'CARD', 'CASH', 'OTHER']).default('BANK_TRANSFER'),
  reference: z.string().trim().optional(),
  notes: z.string().trim().optional(),
});

// Record a partial or full payment against an invoice (ADMIN ONLY)
router.post('/:id/payments', requireRole('ADMIN'), async (req, res, next) => {
  try {
    const data = recordPaymentSchema.parse(req.body);
    const invoice = await Invoice.findById(req.params.id);
    if (!invoice) {
      res.status(404).json({ message: 'Invoice not found' });
      return;
    }

    // Prevent duplicate payment reference
    if (data.reference) {
      const dup = invoice.payments.find(
        (p) => p.reference && p.reference.toLowerCase() === data.reference!.toLowerCase()
      );
      if (dup) {
        res.status(409).json({
          message: `A payment with reference "${data.reference}" has already been recorded on this invoice.`,
        });
        return;
      }
    }

    const currentBalance = calculateInvoiceBalance({
      totalAmount: invoice.amount,
      payments: invoice.payments,
      currentStatus: invoice.paymentStatus,
    });

    if (currentBalance.outstandingBalance <= 0) {
      res.status(400).json({ message: 'This invoice is already fully paid.' });
      return;
    }

    if (Math.round(data.amount * 100) > Math.round(currentBalance.outstandingBalance * 100)) {
      res.status(400).json({
        message: `Payment amount (${data.amount}) exceeds outstanding balance (${currentBalance.outstandingBalance}).`,
      });
      return;
    }

    invoice.payments.push({
      paymentId: `PAY-${crypto.randomBytes(4).toString('hex').toUpperCase()}`,
      amount: data.amount,
      paidAt: data.paidAt ? new Date(data.paidAt) : new Date(),
      method: data.method,
      reference: data.reference,
      notes: data.notes,
      recordedBy: new mongoose.Types.ObjectId(req.user!.id),
    });

    const nextBalance = calculateInvoiceBalance({
      totalAmount: invoice.amount,
      payments: invoice.payments,
      currentStatus: invoice.paymentStatus,
    });

    invoice.paidAmount = nextBalance.paidAmount;
    invoice.outstandingBalance = nextBalance.outstandingBalance;
    invoice.paymentStatus = nextBalance.derivedStatus;

    await invoice.save();

    await logActivity({
      actorId: req.user!.id,
      actorRole: req.user!.role,
      clientId: invoice.clientId.toString(),
      action: 'RECORD_INVOICE_PAYMENT',
      entityType: 'Invoice',
      entityId: invoice._id.toString(),
      details: {
        invoiceNumber: invoice.invoiceNumber,
        paymentAmount: data.amount,
        outstandingBalance: nextBalance.outstandingBalance,
        paymentStatus: nextBalance.derivedStatus,
      },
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

export default router;
