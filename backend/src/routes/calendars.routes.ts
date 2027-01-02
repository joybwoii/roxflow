import { Router } from 'express';
import mongoose from 'mongoose';
import { z } from 'zod';
import { assertClientAccess, authenticate, requireRole } from '../middleware/auth';
import { Client } from '../models/Client';
import { ContentCalendar } from '../models/ContentCalendar';
import { ContentItem } from '../models/ContentItem';
import { SpecialDay } from '../models/SpecialDay';
import { logActivity } from '../services/activityLog.service';
import { createNotifications } from '../services/notification.service';
import { generateCalendarPdf } from '../services/pdf.service';
import { getRegionalSpecialDaysForMonth, SpecialDayRegion } from '../utils/regionalSpecialDays';
import { calculateClientMonthlyMetrics } from './clients.routes';

const router = Router();
router.use(authenticate);

function extractMonthYear(dateInput: string | Date): { date: Date; month: number; year: number } {
  const d = new Date(dateInput);
  return {
    date: d,
    month: d.getUTCMonth() + 1,
    year: d.getUTCFullYear(),
  };
}

async function generateContentCode(): Promise<string> {
  const count = await ContentItem.countDocuments();
  const code = `CNT-${new Date().getFullYear()}-${String(count + 1).padStart(5, '0')}`;
  const exists = await ContentItem.findOne({ contentCode: code });
  if (exists) {
    return `CNT-${new Date().getFullYear()}-${Date.now().toString().slice(-5)}`;
  }
  return code;
}

// Get calendar, items, special days & metrics for a client + month/year
router.get('/:clientId/:year/:month', async (req, res, next) => {
  try {
    const { clientId } = req.params;
    const year = Number(req.params.year);
    const month = Number(req.params.month);

    const access = await assertClientAccess(req.user!, clientId);
    if (!access.allowed) {
      res.status(access.status || 403).json({ message: access.message });
      return;
    }

    const calendar = await ContentCalendar.findOne({ clientId, year, month });
    const itemQuery: Record<string, unknown> = { clientId, year, month };
    if (req.query.contentType) itemQuery.contentType = req.query.contentType;
    if (req.query.publishingStatus) itemQuery.publishingStatus = req.query.publishingStatus;

    const regionsParam = req.query.regions ? String(req.query.regions) : '';
    const requestedRegions = regionsParam
      ? (regionsParam
          .split(',')
          .map((r) => r.trim().toUpperCase())
          .filter((r): r is SpecialDayRegion =>
            ['KERALA', 'KARNATAKA', 'TAMIL_NADU', 'INDIA'].includes(r)
          ))
      : undefined;

    const [items, customSpecialDays, metrics] = await Promise.all([
      ContentItem.find(itemQuery)
        .populate('assignedStaff', 'name email')
        .sort({ publishingDate: 1 }),
      SpecialDay.find({ clientId, year, month }).sort({ date: 1 }).lean(),
      calculateClientMonthlyMetrics(clientId, month, year),
    ]);

    const presetSpecialDays = getRegionalSpecialDaysForMonth(year, month, requestedRegions);
    const mergedSpecialDays = [
      ...presetSpecialDays,
      ...customSpecialDays.map((sd) => ({ ...sd, isPreset: false })),
    ].sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());

    res.json({ calendar, items, specialDays: mergedSpecialDays, metrics });
  } catch (err) {
    next(err);
  }
});

// Create or update monthly calendar metadata
const upsertCalendarSchema = z.object({
  clientId: z.string(),
  month: z.coerce.number().min(1).max(12),
  year: z.coerce.number().min(2020).max(2100),
  title: z.string().min(2),
  status: z.enum(['DRAFT', 'PUBLISHED']).default('PUBLISHED'),
  notes: z.string().optional(),
});

router.post('/', requireRole('ADMIN', 'STAFF'), async (req, res, next) => {
  try {
    const data = upsertCalendarSchema.parse(req.body);
    const access = await assertClientAccess(req.user!, data.clientId);
    if (!access.allowed) {
      res.status(access.status || 403).json({ message: access.message });
      return;
    }

    const calendar = await ContentCalendar.findOneAndUpdate(
      { clientId: data.clientId, month: data.month, year: data.year },
      {
        clientId: new mongoose.Types.ObjectId(data.clientId),
        month: data.month,
        year: data.year,
        title: data.title,
        status: data.status,
        notes: data.notes,
        updatedBy: new mongoose.Types.ObjectId(req.user!.id),
        $setOnInsert: { createdBy: new mongoose.Types.ObjectId(req.user!.id) },
      },
      { upsert: true, new: true }
    );

    if (data.status === 'PUBLISHED') {
      const client = await Client.findById(data.clientId);
      if (client?.userId) {
        await createNotifications({
          userIds: [client.userId.toString()],
          clientId: data.clientId,
          type: 'CALENDAR_AVAILABLE',
          title: 'Monthly Content Calendar Available',
          message: `Your content calendar "${data.title}" is now available to view.`,
          link: '/client/calendar',
        });
      }
    }

    res.status(201).json({ calendar });
  } catch (err) {
    next(err);
  }
});

// Add content item
const createItemSchema = z.object({
  clientId: z.string(),
  month: z.coerce.number().min(1).max(12),
  year: z.coerce.number().min(2020).max(2100),
  title: z.string().min(2),
  description: z.string().optional(),
  contentType: z.enum(['REEL', 'CAROUSEL', 'STATIC', 'STORY', 'OTHER']),
  publishingDate: z.string(),
  publishingTime: z.string().optional(),
  caption: z.string().optional(),
  hashtags: z.string().optional(),
  creativeDirection: z.string().optional(),
  referenceImageUrl: z.string().optional(),
  finalCreativeUrl: z.string().optional(),
  assignedStaff: z.string().optional(),
  notes: z.string().optional(),
});

router.post('/items', requireRole('ADMIN', 'STAFF'), async (req, res, next) => {
  try {
    const data = createItemSchema.parse(req.body);
    const access = await assertClientAccess(req.user!, data.clientId);
    if (!access.allowed) {
      res.status(access.status || 403).json({ message: access.message });
      return;
    }

    const { date: pubDate, month: itemMonth, year: itemYear } = extractMonthYear(
      data.publishingDate
    );

    // Ensure calendar exists for this client+month+year derived from publishingDate
    let calendar = await ContentCalendar.findOne({
      clientId: data.clientId,
      month: itemMonth,
      year: itemYear,
    });
    if (!calendar) {
      calendar = await ContentCalendar.create({
        clientId: new mongoose.Types.ObjectId(data.clientId),
        month: itemMonth,
        year: itemYear,
        title: `Content Calendar ${itemMonth}/${itemYear}`,
        status: 'PUBLISHED',
        createdBy: new mongoose.Types.ObjectId(req.user!.id),
      });
    }

    const contentCode = await generateContentCode();
    const item = await ContentItem.create({
      contentCode,
      calendarId: calendar._id,
      clientId: new mongoose.Types.ObjectId(data.clientId),
      month: itemMonth,
      year: itemYear,
      title: data.title,
      description: data.description,
      contentType: data.contentType,
      publishingDate: pubDate,
      publishingTime: data.publishingTime,
      caption: data.caption,
      hashtags: data.hashtags,
      creativeDirection: data.creativeDirection,
      referenceImageUrl: data.referenceImageUrl,
      finalCreativeUrl: data.finalCreativeUrl,
      assignedStaff: data.assignedStaff
        ? new mongoose.Types.ObjectId(data.assignedStaff)
        : new mongoose.Types.ObjectId(req.user!.id),
      notes: data.notes,
      publishingStatus: 'NOT_POSTED',
      createdBy: new mongoose.Types.ObjectId(req.user!.id),
    });

    await logActivity({
      actorId: req.user!.id,
      actorRole: req.user!.role,
      clientId: data.clientId,
      action: 'CREATE_CONTENT_ITEM',
      entityType: 'ContentItem',
      entityId: item._id.toString(),
      details: { title: item.title, contentCode },
    });

    const metrics = await calculateClientMonthlyMetrics(
      data.clientId,
      itemMonth,
      itemYear,
      req.user!.role
    );
    res.status(201).json({ item, metrics });
  } catch (err) {
    next(err);
  }
});

// Update content item (including date/type/caption/files)
const updateItemSchema = z.object({
  title: z.string().min(2).optional(),
  description: z.string().optional(),
  contentType: z.enum(['REEL', 'CAROUSEL', 'STATIC', 'STORY', 'OTHER']).optional(),
  publishingDate: z.string().optional(),
  publishingTime: z.string().optional(),
  caption: z.string().optional(),
  hashtags: z.string().optional(),
  creativeDirection: z.string().optional(),
  referenceImageUrl: z.string().optional(),
  finalCreativeUrl: z.string().optional(),
  assignedStaff: z.string().optional(),
  productionStatus: z.enum(['PLANNED', 'IN_PRODUCTION', 'READY']).optional(),
  notes: z.string().optional(),
});

router.patch('/items/:itemId', requireRole('ADMIN', 'STAFF'), async (req, res, next) => {
  try {
    const item = await ContentItem.findById(req.params.itemId);
    if (!item) {
      res.status(404).json({ message: 'Content item not found' });
      return;
    }

    const access = await assertClientAccess(req.user!, item.clientId.toString());
    if (!access.allowed) {
      res.status(access.status || 403).json({ message: access.message });
      return;
    }

    const data = updateItemSchema.parse(req.body);
    if (data.title !== undefined) item.title = data.title;
    if (data.description !== undefined) item.description = data.description;
    if (data.contentType !== undefined) item.contentType = data.contentType;
    if (data.publishingDate !== undefined) {
      const { date: pubDate, month: itemMonth, year: itemYear } = extractMonthYear(
        data.publishingDate
      );
      item.publishingDate = pubDate;
      if (item.month !== itemMonth || item.year !== itemYear) {
        let targetCalendar = await ContentCalendar.findOne({
          clientId: item.clientId,
          month: itemMonth,
          year: itemYear,
        });
        if (!targetCalendar) {
          targetCalendar = await ContentCalendar.create({
            clientId: item.clientId,
            month: itemMonth,
            year: itemYear,
            title: `Content Calendar ${itemMonth}/${itemYear}`,
            status: 'PUBLISHED',
            createdBy: new mongoose.Types.ObjectId(req.user!.id),
          });
        }
        item.month = itemMonth;
        item.year = itemYear;
        item.calendarId = targetCalendar._id;
      }
    }
    if (data.publishingTime !== undefined) item.publishingTime = data.publishingTime;
    if (data.caption !== undefined) item.caption = data.caption;
    if (data.hashtags !== undefined) item.hashtags = data.hashtags;
    if (data.creativeDirection !== undefined) item.creativeDirection = data.creativeDirection;
    if (data.referenceImageUrl !== undefined) item.referenceImageUrl = data.referenceImageUrl;
    if (data.finalCreativeUrl !== undefined) item.finalCreativeUrl = data.finalCreativeUrl;
    if (data.assignedStaff !== undefined) {
      item.assignedStaff = new mongoose.Types.ObjectId(data.assignedStaff);
    }
    if (data.productionStatus !== undefined) item.productionStatus = data.productionStatus;
    if (data.notes !== undefined) item.notes = data.notes;

    await item.save();
    res.json({ item });
  } catch (err) {
    next(err);
  }
});

// Mark content item as POSTED or NOT_POSTED
const publishingStatusSchema = z.object({
  publishingStatus: z.enum(['POSTED', 'NOT_POSTED']),
  actualPublishedAt: z.string().optional(),
  publishedUrl: z.string().optional(),
  finalCreativeUrl: z.string().optional(),
});

router.patch('/items/:itemId/status', requireRole('ADMIN', 'STAFF'), async (req, res, next) => {
  try {
    const item = await ContentItem.findById(req.params.itemId);
    if (!item) {
      res.status(404).json({ message: 'Content item not found' });
      return;
    }

    const access = await assertClientAccess(req.user!, item.clientId.toString());
    if (!access.allowed) {
      res.status(access.status || 403).json({ message: access.message });
      return;
    }

    const data = publishingStatusSchema.parse(req.body);
    item.publishingStatus = data.publishingStatus;

    if (data.publishingStatus === 'POSTED') {
      item.actualPublishedAt = data.actualPublishedAt ? new Date(data.actualPublishedAt) : new Date();
      if (data.publishedUrl !== undefined) item.publishedUrl = data.publishedUrl;
      if (data.finalCreativeUrl !== undefined) item.finalCreativeUrl = data.finalCreativeUrl;
    } else {
      item.actualPublishedAt = undefined;
      item.publishedUrl = undefined;
    }

    await item.save();

    await logActivity({
      actorId: req.user!.id,
      actorRole: req.user!.role,
      clientId: item.clientId.toString(),
      action: `MARK_CONTENT_${data.publishingStatus}`,
      entityType: 'ContentItem',
      entityId: item._id.toString(),
      details: { title: item.title, publishedUrl: item.publishedUrl },
    });

    const metrics = await calculateClientMonthlyMetrics(
      item.clientId.toString(),
      item.month,
      item.year,
      req.user!.role
    );

    res.json({ item, metrics });
  } catch (err) {
    next(err);
  }
});

// Duplicate content item (ADMIN & STAFF)
router.post('/items/:itemId/duplicate', requireRole('ADMIN', 'STAFF'), async (req, res, next) => {
  try {
    const source = await ContentItem.findById(req.params.itemId);
    if (!source) {
      res.status(404).json({ message: 'Content item not found' });
      return;
    }

    const access = await assertClientAccess(req.user!, source.clientId.toString());
    if (!access.allowed) {
      res.status(access.status || 403).json({ message: access.message });
      return;
    }

    const targetDate = req.body?.publishingDate
      ? extractMonthYear(req.body.publishingDate)
      : { date: source.publishingDate, month: source.month, year: source.year };

    let calendar = await ContentCalendar.findOne({
      clientId: source.clientId,
      month: targetDate.month,
      year: targetDate.year,
    });
    if (!calendar) {
      calendar = await ContentCalendar.create({
        clientId: source.clientId,
        month: targetDate.month,
        year: targetDate.year,
        title: `Content Calendar ${targetDate.month}/${targetDate.year}`,
        status: 'PUBLISHED',
        createdBy: new mongoose.Types.ObjectId(req.user!.id),
      });
    }

    const contentCode = await generateContentCode();
    const duplicated = await ContentItem.create({
      contentCode,
      calendarId: calendar._id,
      clientId: source.clientId,
      month: targetDate.month,
      year: targetDate.year,
      title: `${source.title} (Copy)`,
      description: source.description,
      contentType: source.contentType,
      publishingDate: targetDate.date,
      publishingTime: source.publishingTime,
      caption: source.caption,
      hashtags: source.hashtags,
      creativeDirection: source.creativeDirection,
      referenceImageUrl: source.referenceImageUrl,
      finalCreativeUrl: source.finalCreativeUrl,
      assignedStaff: source.assignedStaff,
      productionStatus: 'PLANNED',
      publishingStatus: 'NOT_POSTED',
      notes: source.notes,
      createdBy: new mongoose.Types.ObjectId(req.user!.id),
    });

    await logActivity({
      actorId: req.user!.id,
      actorRole: req.user!.role,
      clientId: source.clientId.toString(),
      action: 'DUPLICATE_CONTENT_ITEM',
      entityType: 'ContentItem',
      entityId: duplicated._id.toString(),
      details: { sourceId: source._id.toString(), title: duplicated.title, contentCode },
    });

    const metrics = await calculateClientMonthlyMetrics(
      source.clientId.toString(),
      targetDate.month,
      targetDate.year,
      req.user!.role
    );
    res.status(201).json({ item: duplicated, metrics });
  } catch (err) {
    next(err);
  }
});

// Delete content item
router.delete('/items/:itemId', requireRole('ADMIN', 'STAFF'), async (req, res, next) => {
  try {
    const item = await ContentItem.findById(req.params.itemId);
    if (!item) {
      res.status(404).json({ message: 'Content item not found' });
      return;
    }

    const access = await assertClientAccess(req.user!, item.clientId.toString());
    if (!access.allowed) {
      res.status(access.status || 403).json({ message: access.message });
      return;
    }

    await item.deleteOne();
    const metrics = await calculateClientMonthlyMetrics(
      item.clientId.toString(),
      item.month,
      item.year,
      req.user!.role
    );

    res.json({ message: 'Content item deleted', metrics });
  } catch (err) {
    next(err);
  }
});

// Special days CRUD
const specialDaySchema = z.object({
  clientId: z.string(),
  title: z.string().min(2),
  date: z.string(),
  category: z
    .enum(['FESTIVAL', 'HOLIDAY', 'ANNIVERSARY', 'CAMPAIGN', 'BRAND_EVENT', 'BUSINESS_DATE'])
    .default('BRAND_EVENT'),
  description: z.string().optional(),
});

router.post('/special-days', requireRole('ADMIN', 'STAFF'), async (req, res, next) => {
  try {
    const data = specialDaySchema.parse(req.body);
    const access = await assertClientAccess(req.user!, data.clientId);
    if (!access.allowed) {
      res.status(access.status || 403).json({ message: access.message });
      return;
    }

    const { date: d, month: sdMonth, year: sdYear } = extractMonthYear(data.date);
    const specialDay = await SpecialDay.create({
      clientId: new mongoose.Types.ObjectId(data.clientId),
      title: data.title,
      date: d,
      month: sdMonth,
      year: sdYear,
      category: data.category,
      description: data.description,
      createdBy: new mongoose.Types.ObjectId(req.user!.id),
    });

    res.status(201).json({ specialDay });
  } catch (err) {
    next(err);
  }
});

router.delete('/special-days/:id', requireRole('ADMIN', 'STAFF'), async (req, res, next) => {
  try {
    const sd = await SpecialDay.findById(req.params.id);
    if (!sd) {
      res.status(404).json({ message: 'Special day not found' });
      return;
    }
    const access = await assertClientAccess(req.user!, sd.clientId.toString());
    if (!access.allowed) {
      res.status(access.status || 403).json({ message: access.message });
      return;
    }
    await sd.deleteOne();
    res.json({ message: 'Special day deleted' });
  } catch (err) {
    next(err);
  }
});

// Export Monthly Calendar PDF
router.get('/:clientId/:year/:month/pdf', async (req, res, next) => {
  try {
    const { clientId } = req.params;
    const year = Number(req.params.year);
    const month = Number(req.params.month);

    const access = await assertClientAccess(req.user!, clientId);
    if (!access.allowed) {
      res.status(access.status || 403).json({ message: access.message });
      return;
    }

    const client = await Client.findById(clientId);
    if (!client) {
      res.status(404).json({ message: 'Client not found' });
      return;
    }

    const [items, customSpecialDays, metrics] = await Promise.all([
      ContentItem.find({ clientId, year, month }).sort({ publishingDate: 1 }),
      SpecialDay.find({ clientId, year, month }).sort({ date: 1 }).lean(),
      calculateClientMonthlyMetrics(clientId, month, year, req.user!.role),
    ]);

    const specialDays = [
      ...getRegionalSpecialDaysForMonth(year, month),
      ...customSpecialDays.map((sd) => ({ ...sd, isPreset: false })),
    ].sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());

    const pdfBuffer = await generateCalendarPdf({
      client,
      month,
      year,
      items,
      specialDays,
      totalDeliverables: metrics?.totalDeliverables,
    });

    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="ROXFLOW-Calendar-${client.clientCode}-${year}-${String(month).padStart(2, '0')}.pdf"`
    );
    res.send(pdfBuffer);
  } catch (err) {
    next(err);
  }
});

export default router;
