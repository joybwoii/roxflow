import { Router } from 'express';
import jwt from 'jsonwebtoken';
import mongoose from 'mongoose';
import nodemailer from 'nodemailer';
import { Resend } from 'resend';
import { z } from 'zod';
import { env } from '../config/env';
import { assertClientAccess, authenticate, requireRole } from '../middleware/auth';
import { Client } from '../models/Client';
import { ContentItem } from '../models/ContentItem';
import { DocumentShareLog } from '../models/DocumentShareLog';
import { IntegrationConfig } from '../models/IntegrationConfig';
import { Invoice } from '../models/Invoice';
import { PerformanceReport } from '../models/PerformanceReport';
import { SpecialDay } from '../models/SpecialDay';
import { logActivity } from '../services/activityLog.service';
import { createNotifications } from '../services/notification.service';
import { generateCalendarPdf, generatePerformanceReportPdf } from '../services/pdf.service';
import { buildBroadcastEmailHtml, buildDocumentShareEmailHtml } from '../utils/emailTemplates';
import { getRegionalSpecialDaysForMonth } from '../utils/regionalSpecialDays';

const router = Router();

const MONTH_NAMES = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];

async function getEffectiveIntegrations() {
  const doc = await IntegrationConfig.findOne({ key: 'default' }).lean();
  return {
    email: {
      provider: doc?.email?.provider || (env.email.provider as 'resend' | 'smtp') || 'resend',
      resendApiKey: doc?.email?.resendApiKey || env.email.resendApiKey,
      senderEmail: doc?.email?.senderEmail || env.email.from,
      senderName: doc?.email?.senderName || 'Userox Innovations',
      smtpHost: doc?.email?.smtpHost || env.email.smtpHost,
      smtpPort: doc?.email?.smtpPort || env.email.smtpPort,
      smtpUser: doc?.email?.smtpUser || env.email.smtpUser,
      smtpPass: doc?.email?.smtpPass || env.email.smtpPass,
    },
    whatsapp: {
      enabled: doc?.whatsapp?.enabled ?? env.whatsapp.enabled,
      phoneNumberId: doc?.whatsapp?.phoneNumberId || env.whatsapp.phoneNumberId,
      accessToken: doc?.whatsapp?.accessToken || env.whatsapp.accessToken,
      apiVersion: doc?.whatsapp?.apiVersion || env.whatsapp.apiVersion || 'v19.0',
    },
  };
}

interface DocumentTokenPayload {
  purpose: 'DOCUMENT_DOWNLOAD';
  clientId: string;
  documentType: 'CONTENT_CALENDAR' | 'PERFORMANCE_REPORT';
  month: number;
  year: number;
  reportId?: string;
}

function signDocumentToken(payload: Omit<DocumentTokenPayload, 'purpose'>): string {
  return jwt.sign({ purpose: 'DOCUMENT_DOWNLOAD', ...payload }, env.jwtSecret, {
    expiresIn: '7d',
  });
}

function normalizeWhatsAppDigits(raw: string): string {
  const digits = raw.replace(/[^0-9]/g, '');
  // Normalize 10-digit Indian mobile numbers (starting with 6-9) to include country code 91
  if (digits.length === 10 && /^[6-9]/.test(digits)) {
    return `91${digits}`;
  }
  return digits;
}

async function resolveClientInvoiceNumber(clientId: mongoose.Types.ObjectId, month: number, year: number) {
  const periodInvoice = await Invoice.findOne({
    clientId,
    billingMonth: month,
    billingYear: year,
  })
    .select('invoiceNumber')
    .lean();
  if (periodInvoice?.invoiceNumber) return periodInvoice.invoiceNumber;

  const latestInvoice = await Invoice.findOne({ clientId })
    .sort({ billingYear: -1, billingMonth: -1, createdAt: -1 })
    .select('invoiceNumber')
    .lean();
  return latestInvoice?.invoiceNumber || '';
}

async function sendConfiguredEmail(params: {
  to: string;
  subject: string;
  html: string;
  attachments?: Array<{ filename: string; content: Buffer }>;
}): Promise<{ providerMessageId?: string }> {
  const integrations = await getEffectiveIntegrations();
  const fromHeader = `${integrations.email.senderName} <${
    integrations.email.senderEmail?.includes('<')
      ? integrations.email.senderEmail.split('<')[1].replace('>', '').trim()
      : integrations.email.senderEmail || 'noreply@userox.com'
  }>`;

  if (integrations.email.provider === 'resend' && integrations.email.resendApiKey) {
    const resend = new Resend(integrations.email.resendApiKey);
    const result = await resend.emails.send({
      from: fromHeader,
      to: params.to,
      subject: params.subject,
      html: params.html,
      attachments: params.attachments,
    });
    if (result.error) {
      throw new Error(result.error.message);
    }
    return { providerMessageId: result.data?.id };
  }

  if (integrations.email.smtpHost && integrations.email.smtpUser && integrations.email.smtpPass) {
    const transporter = nodemailer.createTransport({
      host: integrations.email.smtpHost,
      port: integrations.email.smtpPort || 587,
      secure: (integrations.email.smtpPort || 587) === 465,
      auth: {
        user: integrations.email.smtpUser,
        pass: integrations.email.smtpPass,
      },
    });
    const info = await transporter.sendMail({
      from: fromHeader,
      to: params.to,
      subject: params.subject,
      html: params.html,
      attachments: params.attachments,
    });
    return { providerMessageId: info.messageId };
  }

  throw new Error(
    'Email provider not configured. Configure Resend or SMTP credentials in Admin Settings.'
  );
}

async function buildDocumentBundle(params: {
  clientId: string;
  documentType: 'CONTENT_CALENDAR' | 'PERFORMANCE_REPORT';
  month: number;
  year: number;
  reportId?: string;
}) {
  const client = await Client.findById(params.clientId);
  if (!client) {
    throw new Error('Client not found');
  }

  const monthName = MONTH_NAMES[params.month - 1] || String(params.month);

  if (params.documentType === 'CONTENT_CALENDAR') {
    const [items, customSpecialDays, cycle] = await Promise.all([
      ContentItem.find({
        clientId: client._id,
        month: params.month,
        year: params.year,
      }).sort({ publishingDate: 1 }),
      SpecialDay.find({
        clientId: client._id,
        month: params.month,
        year: params.year,
      })
        .sort({ date: 1 })
        .lean(),
      (await import('../models/ClientServiceCycle')).ClientServiceCycle.findOne({
        clientId: client._id,
        month: params.month,
        year: params.year,
      }).lean(),
    ]);

    const specialDays = [
      ...getRegionalSpecialDaysForMonth(params.year, params.month),
      ...customSpecialDays.map((sd) => ({ ...sd, isPreset: false })),
    ].sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());

    const pdfBuffer = await generateCalendarPdf({
      client,
      month: params.month,
      year: params.year,
      items,
      specialDays,
      totalDeliverables: cycle?.deliverableTarget ?? client.monthlyDeliverableTarget,
    });

    return {
      client,
      pdfBuffer,
      documentId: `${client._id.toString()}-${params.year}-${params.month}`,
      documentName: `${monthName} ${params.year} Content Calendar – ${client.businessName}`,
      filename: `ROXFLOW-Calendar-${client.clientCode}-${params.year}-${String(params.month).padStart(2, '0')}.pdf`,
      monthName,
    };
  }

  const report = params.reportId
    ? await PerformanceReport.findOne({ _id: params.reportId, clientId: client._id })
    : await PerformanceReport.findOne({
        clientId: client._id,
        month: params.month,
        year: params.year,
      });

  if (!report) {
    throw new Error('Performance report not found for this client and period');
  }

  const pdfBuffer = await generatePerformanceReportPdf({ client, report });
  return {
    client,
    pdfBuffer,
    documentId: report._id.toString(),
    documentName: `${monthName} ${report.year} Performance Report – ${client.businessName}`,
    filename: `ROXFLOW-Report-${client.clientCode}-${report.year}-${String(report.month).padStart(2, '0')}.pdf`,
    monthName,
  };
}

// Signed client-authorised PDF download endpoint (used by WhatsApp links)
router.get('/download', async (req, res, next) => {
  try {
    const token = String(req.query.token || '');
    if (!token) {
      res.status(401).json({ message: 'Document download token is required' });
      return;
    }

    let decoded: DocumentTokenPayload;
    try {
      decoded = jwt.verify(token, env.jwtSecret) as DocumentTokenPayload;
    } catch {
      res.status(401).json({ message: 'Invalid or expired document link' });
      return;
    }

    if (decoded.purpose !== 'DOCUMENT_DOWNLOAD') {
      res.status(403).json({ message: 'Invalid token purpose' });
      return;
    }

    const bundle = await buildDocumentBundle({
      clientId: decoded.clientId,
      documentType: decoded.documentType,
      month: decoded.month,
      year: decoded.year,
      reportId: decoded.reportId,
    });

    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename="${bundle.filename}"`);
    res.send(bundle.pdfBuffer);
  } catch (err) {
    next(err);
  }
});

router.use(authenticate);

const shareRequestSchema = z.object({
  clientId: z.string(),
  documentType: z.enum(['CONTENT_CALENDAR', 'PERFORMANCE_REPORT']),
  month: z.coerce.number().min(1).max(12),
  year: z.coerce.number().min(2020).max(2100),
  reportId: z.string().optional(),
  mode: z.enum(['auto', 'click_to_chat', 'cloud_api']).default('auto'),
  force: z.boolean().default(false),
  recipientOverride: z.string().trim().optional(),
  invoiceNumber: z.string().trim().optional(),
  customNote: z.string().trim().optional(),
});

async function checkDuplicateShare(params: {
  clientId: string;
  documentType: 'CONTENT_CALENDAR' | 'PERFORMANCE_REPORT';
  month: number;
  year: number;
  sharingMethod: string;
}) {
  const sixtySecondsAgo = new Date(Date.now() - 60 * 1000);
  return DocumentShareLog.findOne({
    clientId: params.clientId,
    documentType: params.documentType,
    reportingMonth: params.month,
    reportingYear: params.year,
    sharingMethod: params.sharingMethod,
    deliveryStatus: { $in: ['SENT', 'DELIVERED', 'READ'] },
    createdAt: { $gte: sixtySecondsAgo },
  });
}

// WhatsApp Sharing (Click-to-Chat or WhatsApp Business Cloud API)
router.post('/whatsapp', requireRole('ADMIN', 'STAFF'), async (req, res, next) => {
  try {
    const data = shareRequestSchema.parse(req.body);
    const access = await assertClientAccess(req.user!, data.clientId);
    if (!access.allowed) {
      res.status(access.status || 403).json({ message: access.message });
      return;
    }

    const bundle = await buildDocumentBundle(data);
    const rawNumber =
      data.recipientOverride || bundle.client.whatsappNumber || bundle.client.phone || '';
    const digits = normalizeWhatsAppDigits(rawNumber);
    if (!digits || digits.length < 7) {
      res.status(400).json({ message: 'Client does not have a valid WhatsApp/phone number' });
      return;
    }

    const docToken = signDocumentToken({
      clientId: data.clientId,
      documentType: data.documentType,
      month: data.month,
      year: data.year,
      reportId: data.reportId,
    });

    const forwardedProto = req.get('x-forwarded-proto')?.split(',')[0]?.trim();
    const forwardedHost = req.get('x-forwarded-host')?.split(',')[0]?.trim();
    const requestOrigin = `${forwardedProto || req.protocol}://${forwardedHost || req.get('host')}`;
    const origin =
      env.isProd && env.frontendUrl ? env.frontendUrl.replace(/\/$/, '') : requestOrigin;
    const secureDownloadUrl = `${origin}/api/sharing/download?token=${encodeURIComponent(docToken)}`;

    const docLabel =
      data.documentType === 'CONTENT_CALENDAR'
        ? `${bundle.monthName} ${data.year} Content Calendar`
        : `${bundle.monthName} ${data.year} Performance Report`;

    const customLine = data.customNote ? `\n\n${data.customNote}` : '';
    const messageText = `Hello ${bundle.client.contactPerson || bundle.client.businessName},\n\nWarm greetings from Userox Innovations! Please find your ${docLabel} for ${bundle.client.businessName}.${customLine}\n\nSecure PDF Download Link:\n${secureDownloadUrl}\n\nKindly go through it and let us know if you need any changes or support.\n\nRegards,\nUserox Innovations (Userox flow)`;

    const integrations = await getEffectiveIntegrations();
    const useCloudApi =
      data.mode === 'cloud_api' ||
      (data.mode === 'auto' &&
        integrations.whatsapp.enabled &&
        Boolean(integrations.whatsapp.phoneNumberId) &&
        Boolean(integrations.whatsapp.accessToken));

    if (useCloudApi) {
      if (!data.force) {
        const dup = await checkDuplicateShare({
          clientId: data.clientId,
          documentType: data.documentType,
          month: data.month,
          year: data.year,
          sharingMethod: 'WHATSAPP_CLOUD_API',
        });
        if (dup) {
          res.status(409).json({
            message: 'This document was just sent via WhatsApp within the last minute.',
          });
          return;
        }
      }

      const apiUrl = `https://graph.facebook.com/${integrations.whatsapp.apiVersion}/${integrations.whatsapp.phoneNumberId}/messages`;
      const waResp = await fetch(apiUrl, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${integrations.whatsapp.accessToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          messaging_product: 'whatsapp',
          to: digits,
          type: 'document',
          document: {
            link: secureDownloadUrl,
            filename: bundle.filename,
            caption: `Your ${docLabel} from Userox Innovations`,
          },
        }),
      });

      const waJson = (await waResp.json().catch(() => ({}))) as {
        messages?: Array<{ id?: string }>;
        error?: { message?: string };
      };

      if (!waResp.ok) {
        const errMsg = waJson?.error?.message || 'WhatsApp Cloud API request failed';
        const log = await DocumentShareLog.create({
          clientId: bundle.client._id,
          documentType: data.documentType,
          documentId: bundle.documentId,
          documentName: bundle.documentName,
          reportingMonth: data.month,
          reportingYear: data.year,
          recipient: rawNumber,
          sharingMethod: 'WHATSAPP_CLOUD_API',
          deliveryStatus: 'FAILED',
          errorDetails: errMsg,
          sentBy: new mongoose.Types.ObjectId(req.user!.id),
        });
        res.status(502).json({ message: errMsg, log });
        return;
      }

      const providerMessageId = waJson?.messages?.[0]?.id;
      const log = await DocumentShareLog.create({
        clientId: bundle.client._id,
        documentType: data.documentType,
        documentId: bundle.documentId,
        documentName: bundle.documentName,
        reportingMonth: data.month,
        reportingYear: data.year,
        recipient: rawNumber,
        sharingMethod: 'WHATSAPP_CLOUD_API',
        deliveryStatus: 'SENT',
        providerMessageId,
        sentBy: new mongoose.Types.ObjectId(req.user!.id),
      });

      res.json({
        method: 'WHATSAPP_CLOUD_API',
        message: 'PDF document sent via WhatsApp Business Cloud API',
        log,
      });
      return;
    }

    // WhatsApp Click-to-Chat (user-initiated; does not attach local files)
    const waUrl = `https://wa.me/${digits}?text=${encodeURIComponent(messageText)}`;
    const log = await DocumentShareLog.create({
      clientId: bundle.client._id,
      documentType: data.documentType,
      documentId: bundle.documentId,
      documentName: bundle.documentName,
      reportingMonth: data.month,
      reportingYear: data.year,
      recipient: rawNumber,
      sharingMethod: 'WHATSAPP_CLICK_TO_CHAT',
      deliveryStatus: 'PREPARED',
      sentBy: new mongoose.Types.ObjectId(req.user!.id),
    });

    await logActivity({
      actorId: req.user!.id,
      actorRole: req.user!.role,
      clientId: bundle.client._id.toString(),
      action: 'SHARE_WHATSAPP_PREPARED',
      entityType: 'DocumentShareLog',
      entityId: log._id.toString(),
    });

    res.json({
      method: 'WHATSAPP_CLICK_TO_CHAT',
      waUrl,
      messageText,
      secureDownloadUrl,
      note: 'WhatsApp Click-to-Chat opens with your prefilled message and a secure PDF download link.',
      log,
    });
  } catch (err) {
    next(err);
  }
});

// Email Sharing with actual generated PDF attachment
router.post('/email', requireRole('ADMIN', 'STAFF'), async (req, res, next) => {
  try {
    const data = shareRequestSchema.parse(req.body);
    const access = await assertClientAccess(req.user!, data.clientId);
    if (!access.allowed) {
      res.status(access.status || 403).json({ message: access.message });
      return;
    }

    const bundle = await buildDocumentBundle(data);
    const recipientEmail = data.recipientOverride || bundle.client.email;
    if (!recipientEmail) {
      res.status(400).json({ message: 'Client does not have a registered email address' });
      return;
    }

    if (!data.force) {
      const dup = await checkDuplicateShare({
        clientId: data.clientId,
        documentType: data.documentType,
        month: data.month,
        year: data.year,
        sharingMethod: 'EMAIL',
      });
      if (dup) {
        res.status(409).json({
          message: 'This document was already emailed to the client within the last minute.',
        });
        return;
      }
    }

    const invoiceNumber =
      data.invoiceNumber ||
      (await resolveClientInvoiceNumber(bundle.client._id, data.month, data.year));

    const subject = invoiceNumber
      ? `${bundle.documentName} | Invoice ${invoiceNumber}`
      : bundle.documentName;

    const htmlBody = buildDocumentShareEmailHtml({
      contactPerson: bundle.client.contactPerson,
      businessName: bundle.client.businessName,
      clientCode: bundle.client.clientCode,
      documentType: data.documentType,
      monthName: bundle.monthName,
      year: data.year,
      invoiceNumber: invoiceNumber || undefined,
      customNote: data.customNote,
    });

    try {
      const { providerMessageId } = await sendConfiguredEmail({
        to: recipientEmail,
        subject,
        html: htmlBody,
        attachments: [
          {
            filename: bundle.filename,
            content: bundle.pdfBuffer,
          },
        ],
      });

      const log = await DocumentShareLog.create({
        clientId: bundle.client._id,
        documentType: data.documentType,
        documentId: bundle.documentId,
        documentName: bundle.documentName,
        reportingMonth: data.month,
        reportingYear: data.year,
        recipient: recipientEmail,
        sharingMethod: 'EMAIL',
        deliveryStatus: 'SENT',
        providerMessageId,
        sentBy: new mongoose.Types.ObjectId(req.user!.id),
      });

      await logActivity({
        actorId: req.user!.id,
        actorRole: req.user!.role,
        clientId: bundle.client._id.toString(),
        action: 'SHARE_EMAIL_SENT',
        entityType: 'DocumentShareLog',
        entityId: log._id.toString(),
      });

      res.json({
        message: `PDF emailed to ${recipientEmail}`,
        invoiceNumber: invoiceNumber || undefined,
        log,
      });
    } catch (sendErr: any) {
      const errMsg = sendErr?.message || 'Failed to send email';
      const log = await DocumentShareLog.create({
        clientId: bundle.client._id,
        documentType: data.documentType,
        documentId: bundle.documentId,
        documentName: bundle.documentName,
        reportingMonth: data.month,
        reportingYear: data.year,
        recipient: recipientEmail,
        sharingMethod: 'EMAIL',
        deliveryStatus: 'FAILED',
        errorDetails: errMsg,
        sentBy: new mongoose.Types.ObjectId(req.user!.id),
      });

      res.status(400).json({ message: errMsg, log });
    }
  } catch (err) {
    next(err);
  }
});

// Client sharing metadata (recipient info, latest invoice number, email readiness)
router.get('/client-meta/:clientId/:year/:month', requireRole('ADMIN', 'STAFF'), async (req, res, next) => {
  try {
    const clientId = String(req.params.clientId);
    const year = Number(req.params.year);
    const month = Number(req.params.month);

    const access = await assertClientAccess(req.user!, clientId);
    if (!access.allowed) {
      res.status(access.status || 403).json({ message: access.message });
      return;
    }

    const client = await Client.findById(clientId).select(
      'businessName contactPerson email phone whatsappNumber clientCode'
    );
    if (!client) {
      res.status(404).json({ message: 'Client not found' });
      return;
    }

    const [invoiceNumber, integrations] = await Promise.all([
      resolveClientInvoiceNumber(client._id, month, year),
      getEffectiveIntegrations(),
    ]);

    const emailConfigured = Boolean(
      (integrations.email.provider === 'resend' && integrations.email.resendApiKey) ||
        (integrations.email.smtpHost && integrations.email.smtpUser && integrations.email.smtpPass)
    );

    res.json({
      meta: {
        businessName: client.businessName,
        contactPerson: client.contactPerson,
        clientCode: client.clientCode,
        email: client.email,
        phone: client.phone,
        whatsappNumber: client.whatsappNumber || client.phone || '',
        invoiceNumber,
        emailConfigured,
      },
    });
  } catch (err) {
    next(err);
  }
});

// Admin-only Broadcast Email to Clients
const broadcastSchema = z.object({
  subject: z.string().min(2).max(200),
  message: z.string().min(5).max(10000),
  clientIds: z.array(z.string()).optional(),
  sendToAllActive: z.boolean().default(true),
  includeInactive: z.boolean().default(false),
  createInAppNotification: z.boolean().default(true),
});

router.post('/broadcast', requireRole('ADMIN'), async (req, res, next) => {
  try {
    const data = broadcastSchema.parse(req.body);

    const integrations = await getEffectiveIntegrations();
    const emailConfigured = Boolean(
      (integrations.email.provider === 'resend' && integrations.email.resendApiKey) ||
        (integrations.email.smtpHost && integrations.email.smtpUser && integrations.email.smtpPass)
    );
    if (!emailConfigured) {
      res.status(400).json({
        message:
          'Email provider not configured. Configure Resend or SMTP credentials in Admin Settings before sending broadcast emails.',
      });
      return;
    }

    const query: Record<string, unknown> = {};
    if (data.clientIds && data.clientIds.length > 0 && !data.sendToAllActive) {
      query._id = { $in: data.clientIds.map((id) => new mongoose.Types.ObjectId(id)) };
    } else if (!data.includeInactive) {
      query.accountStatus = 'ACTIVE';
    }

    const clients = await Client.find(query).select(
      'businessName contactPerson email userId accountStatus clientCode'
    );
    const targets = clients.filter((c) => Boolean(c.email && c.email.trim()));

    if (targets.length === 0) {
      res.status(400).json({ message: 'No matching clients with valid email addresses found.' });
      return;
    }

    const results: Array<{
      clientId: string;
      businessName: string;
      email: string;
      status: 'SENT' | 'FAILED';
      error?: string;
    }> = [];

    const notifyUserIds: string[] = [];

    for (const client of targets) {
      try {
        const html = buildBroadcastEmailHtml({
          contactPerson: client.contactPerson,
          businessName: client.businessName,
          subject: data.subject,
          message: data.message,
        });
        await sendConfiguredEmail({
          to: client.email,
          subject: data.subject,
          html,
        });
        results.push({
          clientId: client._id.toString(),
          businessName: client.businessName,
          email: client.email,
          status: 'SENT',
        });
        if (data.createInAppNotification && client.userId) {
          notifyUserIds.push(client.userId.toString());
        }
      } catch (err: any) {
        results.push({
          clientId: client._id.toString(),
          businessName: client.businessName,
          email: client.email,
          status: 'FAILED',
          error: err?.message || 'Failed to send email',
        });
      }
    }

    if (data.createInAppNotification && notifyUserIds.length > 0) {
      await createNotifications({
        userIds: notifyUserIds,
        type: 'ADMIN_BROADCAST',
        title: data.subject,
        message: data.message.slice(0, 240),
        link: '/client',
      });
    }

    const sentCount = results.filter((r) => r.status === 'SENT').length;
    const failedCount = results.length - sentCount;

    await logActivity({
      actorId: req.user!.id,
      actorRole: req.user!.role,
      action: 'ADMIN_BROADCAST_EMAIL',
      entityType: 'ClientBroadcast',
      entityId: req.user!.id,
      details: {
        subject: data.subject,
        totalTargets: results.length,
        sentCount,
        failedCount,
      },
    });

    res.json({
      message: `Broadcast completed: ${sentCount} sent, ${failedCount} failed.`,
      totalTargets: results.length,
      sentCount,
      failedCount,
      results,
    });
  } catch (err) {
    next(err);
  }
});

// Document Sharing History (Admin: all, Staff: assigned clients)
router.get('/history', requireRole('ADMIN', 'STAFF'), async (req, res, next) => {
  try {
    const query: Record<string, unknown> = {};
    if (req.user!.role === 'STAFF') {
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

    if (req.query.documentType) query.documentType = req.query.documentType;
    if (req.query.sharingMethod) query.sharingMethod = req.query.sharingMethod;

    const logs = await DocumentShareLog.find(query)
      .populate('clientId', 'businessName clientCode')
      .populate('sentBy', 'name email role')
      .sort({ createdAt: -1 })
      .limit(100);

    res.json({ logs });
  } catch (err) {
    next(err);
  }
});

// Admin-only Integration Settings (never returns raw API secrets)
router.get('/settings', requireRole('ADMIN'), async (_req, res, next) => {
  try {
    const effective = await getEffectiveIntegrations();
    res.json({
      settings: {
        email: {
          provider: effective.email.provider,
          senderEmail: effective.email.senderEmail,
          senderName: effective.email.senderName,
          smtpHost: effective.email.smtpHost,
          smtpPort: effective.email.smtpPort,
          smtpUser: effective.email.smtpUser,
          hasResendApiKey: Boolean(effective.email.resendApiKey),
          hasSmtpPass: Boolean(effective.email.smtpPass),
        },
        whatsapp: {
          enabled: effective.whatsapp.enabled,
          phoneNumberId: effective.whatsapp.phoneNumberId,
          apiVersion: effective.whatsapp.apiVersion,
          hasAccessToken: Boolean(effective.whatsapp.accessToken),
        },
      },
    });
  } catch (err) {
    next(err);
  }
});

const updateSettingsSchema = z.object({
  email: z
    .object({
      provider: z.enum(['resend', 'smtp']).optional(),
      resendApiKey: z.string().optional(),
      senderEmail: z.string().optional(),
      senderName: z.string().optional(),
      smtpHost: z.string().optional(),
      smtpPort: z.coerce.number().optional(),
      smtpUser: z.string().optional(),
      smtpPass: z.string().optional(),
    })
    .optional(),
  whatsapp: z
    .object({
      enabled: z.boolean().optional(),
      phoneNumberId: z.string().optional(),
      accessToken: z.string().optional(),
      apiVersion: z.string().optional(),
    })
    .optional(),
});

router.put('/settings', requireRole('ADMIN'), async (req, res, next) => {
  try {
    const data = updateSettingsSchema.parse(req.body);
    let doc = await IntegrationConfig.findOne({ key: 'default' });
    if (!doc) {
      doc = new IntegrationConfig({ key: 'default' });
    }

    if (data.email) {
      if (data.email.provider !== undefined) doc.email.provider = data.email.provider;
      if (data.email.resendApiKey) doc.email.resendApiKey = data.email.resendApiKey;
      if (data.email.senderEmail !== undefined) doc.email.senderEmail = data.email.senderEmail;
      if (data.email.senderName !== undefined) doc.email.senderName = data.email.senderName;
      if (data.email.smtpHost !== undefined) doc.email.smtpHost = data.email.smtpHost;
      if (data.email.smtpPort !== undefined) doc.email.smtpPort = data.email.smtpPort;
      if (data.email.smtpUser !== undefined) doc.email.smtpUser = data.email.smtpUser;
      if (data.email.smtpPass) doc.email.smtpPass = data.email.smtpPass;
    }

    if (data.whatsapp) {
      if (data.whatsapp.enabled !== undefined) doc.whatsapp.enabled = data.whatsapp.enabled;
      if (data.whatsapp.phoneNumberId !== undefined)
        doc.whatsapp.phoneNumberId = data.whatsapp.phoneNumberId;
      if (data.whatsapp.accessToken) doc.whatsapp.accessToken = data.whatsapp.accessToken;
      if (data.whatsapp.apiVersion !== undefined)
        doc.whatsapp.apiVersion = data.whatsapp.apiVersion;
    }

    doc.updatedBy = new mongoose.Types.ObjectId(req.user!.id);
    await doc.save();

    await logActivity({
      actorId: req.user!.id,
      actorRole: req.user!.role,
      action: 'UPDATE_INTEGRATION_SETTINGS',
      entityType: 'IntegrationConfig',
      entityId: doc._id.toString(),
    });

    res.json({ message: 'Integration settings saved securely' });
  } catch (err) {
    next(err);
  }
});

export default router;
