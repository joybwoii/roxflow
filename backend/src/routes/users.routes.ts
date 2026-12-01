import bcrypt from 'bcryptjs';
import crypto from 'crypto';
import { Router } from 'express';
import mongoose from 'mongoose';
import { z } from 'zod';
import { env } from '../config/env';
import { authenticate, requireRole } from '../middleware/auth';
import { Client } from '../models/Client';
import { ClientAssignment } from '../models/ClientAssignment';
import { Invitation } from '../models/Invitation';
import { User } from '../models/User';
import { logActivity } from '../services/activityLog.service';
import { sendEmailNotification } from '../services/notification.service';
import { hashToken } from './auth.routes';

const router = Router();

router.use(authenticate);

// List staff members (Admin gets all details; Staff can see basic list for assignment dropdowns)
router.get('/staff', requireRole('ADMIN', 'STAFF'), async (_req, res, next) => {
  try {
    const staff = await User.find({ role: { $in: ['STAFF', 'ADMIN'] } })
      .select(
        'name email role phone designation department isActive invitationStatus lastLoginAt createdAt'
      )
      .sort({ createdAt: -1 });
    res.json({ staff });
  } catch (err) {
    next(err);
  }
});

const createStaffSchema = z.object({
  name: z.string().min(2),
  email: z.string().email(),
  password: z.preprocess((v) => (v === '' ? undefined : v), z.string().min(6).optional()),
  phone: z.string().optional(),
  designation: z.string().optional(),
  department: z.string().optional(),
  role: z.enum(['STAFF', 'ADMIN']).default('STAFF'),
  isActive: z.boolean().default(true),
  assignedClients: z.array(z.string()).optional(),
});

router.post('/staff', requireRole('ADMIN'), async (req, res, next) => {
  try {
    const data = createStaffSchema.parse(req.body);
    const existing = await User.findOne({ email: data.email.toLowerCase() });
    if (existing) {
      res.status(409).json({ message: 'A user with this email already exists' });
      return;
    }

    const tempSecret = data.password || crypto.randomBytes(16).toString('hex');
    const passwordHash = await bcrypt.hash(tempSecret, 10);
    const hasExplicitPassword = Boolean(data.password);

    const created = await User.create({
      name: data.name,
      email: data.email.toLowerCase(),
      passwordHash,
      role: data.role,
      phone: data.phone,
      designation: data.designation || 'Social Media Strategist',
      department: data.department || 'Content & Social',
      isActive: data.isActive,
      invitationStatus: hasExplicitPassword ? 'ACTIVE' : 'PENDING',
    });

    // Generate secure invitation token
    const rawToken = crypto.randomBytes(32).toString('hex');
    await Invitation.create({
      email: created.email,
      userId: created._id,
      role: created.role,
      tokenHash: hashToken(rawToken),
      expiresAt: new Date(Date.now() + 72 * 60 * 60 * 1000),
      invitedBy: new mongoose.Types.ObjectId(req.user!.id),
    });

    const invitationUrl = `${env.frontendUrl}/accept-invitation?token=${rawToken}`;
    await sendEmailNotification(
      created.email,
      'Welcome to ROXFLOW — Set Up Your Staff Account',
      `<p>Hello ${created.name},</p><p>An Admin at Userox Innovations has created your ROXFLOW Staff account. Activate your account and set your password here:</p><p><a href="${invitationUrl}">${invitationUrl}</a></p>`
    );

    // Assign any selected clients
    if (data.assignedClients && data.assignedClients.length > 0) {
      for (const cid of data.assignedClients) {
        if (mongoose.Types.ObjectId.isValid(cid)) {
          await ClientAssignment.findOneAndUpdate(
            { clientId: cid, staffId: created._id },
            {
              clientId: new mongoose.Types.ObjectId(cid),
              staffId: created._id,
              roleTitle: created.designation || 'Account Manager',
              isPrimary: false,
              assignedBy: new mongoose.Types.ObjectId(req.user!.id),
            },
            { upsert: true }
          );
          await Client.findByIdAndUpdate(cid, { $addToSet: { assignedStaff: created._id } });
        }
      }
    }

    await logActivity({
      actorId: req.user!.id,
      actorRole: req.user!.role,
      action: 'CREATE_STAFF',
      entityType: 'User',
      entityId: created._id.toString(),
      details: { email: created.email, role: created.role },
    });

    const safe = await User.findById(created._id).select('-passwordHash');
    res.status(201).json({ staff: safe, invitationUrl });
  } catch (err) {
    next(err);
  }
});

const updateStaffSchema = z.object({
  name: z.string().min(2).optional(),
  phone: z.string().optional(),
  designation: z.string().optional(),
  department: z.string().optional(),
  isActive: z.boolean().optional(),
  password: z.preprocess((v) => (v === '' ? undefined : v), z.string().min(6).optional()),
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
    if (data.department !== undefined) user.department = data.department;
    if (data.isActive !== undefined) {
      user.isActive = data.isActive;
      if (!data.isActive) {
        user.tokenVersion = (user.tokenVersion || 0) + 1; // Revoke sessions on deactivation
      }
    }
    if (data.password) {
      user.passwordHash = await bcrypt.hash(data.password, 10);
      user.invitationStatus = 'ACTIVE';
      user.tokenVersion = (user.tokenVersion || 0) + 1;
    }

    await user.save();
    const safe = await User.findById(user._id).select('-passwordHash');
    res.json({ staff: safe });
  } catch (err) {
    next(err);
  }
});

// Resend / issue a fresh invitation link for a staff member
router.post('/staff/:id/invite', requireRole('ADMIN'), async (req, res, next) => {
  try {
    const user = await User.findById(req.params.id);
    if (!user || user.role === 'CLIENT') {
      res.status(404).json({ message: 'Staff member not found' });
      return;
    }

    const rawToken = crypto.randomBytes(32).toString('hex');
    await Invitation.create({
      email: user.email,
      userId: user._id,
      role: user.role,
      tokenHash: hashToken(rawToken),
      expiresAt: new Date(Date.now() + 72 * 60 * 60 * 1000),
      invitedBy: new mongoose.Types.ObjectId(req.user!.id),
    });

    const invitationUrl = `${env.frontendUrl}/accept-invitation?token=${rawToken}`;
    await sendEmailNotification(
      user.email,
      'ROXFLOW Staff Account Invitation',
      `<p>Hello ${user.name},</p><p>Use this link to set or reset your ROXFLOW password:</p><p><a href="${invitationUrl}">${invitationUrl}</a></p>`
    );

    res.json({ invitationUrl, message: 'Invitation issued' });
  } catch (err) {
    next(err);
  }
});

export default router;
