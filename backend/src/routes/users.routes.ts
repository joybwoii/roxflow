import bcrypt from 'bcryptjs';
import { Router } from 'express';
import { z } from 'zod';
import { authenticate, requireRole } from '../middleware/auth';
import { User } from '../models/User';
import { logActivity } from '../services/activityLog.service';

const router = Router();

router.use(authenticate);

// List staff members (Admin gets all details; Staff can see basic list for assignment dropdowns)
router.get('/staff', requireRole('ADMIN', 'STAFF'), async (_req, res, next) => {
  try {
    const staff = await User.find({ role: { $in: ['STAFF', 'ADMIN'] } })
      .select('name email role phone designation isActive lastLoginAt createdAt')
      .sort({ createdAt: -1 });
    res.json({ staff });
  } catch (err) {
    next(err);
  }
});

const createStaffSchema = z.object({
  name: z.string().min(2),
  email: z.string().email(),
  password: z.string().min(6),
  phone: z.string().optional(),
  designation: z.string().optional(),
  role: z.enum(['STAFF', 'ADMIN']).default('STAFF'),
});

router.post('/staff', requireRole('ADMIN'), async (req, res, next) => {
  try {
    const data = createStaffSchema.parse(req.body);
    const existing = await User.findOne({ email: data.email.toLowerCase() });
    if (existing) {
      res.status(409).json({ message: 'A user with this email already exists' });
      return;
    }

    const passwordHash = await bcrypt.hash(data.password, 10);
    const created = await User.create({
      name: data.name,
      email: data.email.toLowerCase(),
      passwordHash,
      role: data.role,
      phone: data.phone,
      designation: data.designation || 'Social Media Strategist',
      isActive: true,
    });

    await logActivity({
      actorId: req.user!.id,
      actorRole: req.user!.role,
      action: 'CREATE_STAFF',
      entityType: 'User',
      entityId: created._id.toString(),
      details: { email: created.email, role: created.role },
    });

    const safe = await User.findById(created._id).select('-passwordHash');
    res.status(201).json({ staff: safe });
  } catch (err) {
    next(err);
  }
});

const updateStaffSchema = z.object({
  name: z.string().min(2).optional(),
  phone: z.string().optional(),
  designation: z.string().optional(),
  isActive: z.boolean().optional(),
  password: z.string().min(6).optional(),
});

router.patch('/staff/:id', requireRole('ADMIN'), async (req, res, next) => {
  try {
    const data = updateStaffSchema.parse(req.body);
    const user = await User.findById(req.params.id);
    if (!user || user.role === 'CLIENT') {
      res.status(404).json({ message: 'Staff member not found' });
      return;
    }

    if (data.name !== undefined) user.name = data.name;
    if (data.phone !== undefined) user.phone = data.phone;
    if (data.designation !== undefined) user.designation = data.designation;
    if (data.isActive !== undefined) user.isActive = data.isActive;
    if (data.password) user.passwordHash = await bcrypt.hash(data.password, 10);

    await user.save();
    const safe = await User.findById(user._id).select('-passwordHash');
    res.json({ staff: safe });
  } catch (err) {
    next(err);
  }
});

export default router;
