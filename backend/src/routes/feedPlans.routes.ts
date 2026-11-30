import { Router } from 'express';
import mongoose from 'mongoose';
import { z } from 'zod';
import { assertClientAccess, authenticate, requireRole } from '../middleware/auth';
import { FeedPlan } from '../models/FeedPlan';

const router = Router();
router.use(authenticate);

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

    const feedPlan = await FeedPlan.findOne({ clientId, year, month });
    res.json({
      feedPlan: feedPlan || {
        clientId,
        month,
        year,
        items: [],
      },
    });
  } catch (err) {
    next(err);
  }
});

const saveFeedSchema = z.object({
  clientId: z.string(),
  month: z.coerce.number().min(1).max(12),
  year: z.coerce.number().min(2020).max(2100),
  items: z.array(
    z.object({
      itemId: z.string(),
      title: z.string(),
      contentType: z.enum(['REEL', 'CAROUSEL', 'STATIC', 'STORY', 'OTHER']),
      thumbnailUrl: z.string(),
      caption: z.string().optional(),
      plannedDate: z.string().optional(),
      order: z.number(),
      linkedContentItemId: z.string().optional(),
    })
  ),
});

router.put('/', requireRole('ADMIN', 'STAFF'), async (req, res, next) => {
  try {
    const data = saveFeedSchema.parse(req.body);
    const access = await assertClientAccess(req.user!, data.clientId);
    if (!access.allowed) {
      res.status(access.status || 403).json({ message: access.message });
      return;
    }

    const mappedItems = data.items.map((item, idx) => ({
      ...item,
      order: idx,
      plannedDate: item.plannedDate ? new Date(item.plannedDate) : undefined,
      linkedContentItemId: item.linkedContentItemId
        ? new mongoose.Types.ObjectId(item.linkedContentItemId)
        : undefined,
    }));

    const feedPlan = await FeedPlan.findOneAndUpdate(
      { clientId: data.clientId, month: data.month, year: data.year },
      {
        clientId: new mongoose.Types.ObjectId(data.clientId),
        month: data.month,
        year: data.year,
        items: mappedItems,
        updatedBy: new mongoose.Types.ObjectId(req.user!.id),
      },
      { upsert: true, new: true }
    );

    res.json({ feedPlan });
  } catch (err) {
    next(err);
  }
});

export default router;
