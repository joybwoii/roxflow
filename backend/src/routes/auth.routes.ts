import bcrypt from 'bcryptjs';
import crypto from 'crypto';
import { Router } from 'express';
import { z } from 'zod';
import { env } from '../config/env';
import { authenticate, clearAuthCookie, setAuthCookie, signAuthToken } from '../middleware/auth';
import { Invitation } from '../models/Invitation';
import { PasswordResetToken } from '../models/PasswordResetToken';
import { User } from '../models/User';
import { logActivity } from '../services/activityLog.service';
import { sendEmailNotification } from '../services/notification.service';

const router = Router();

const MAX_FAILED_ATTEMPTS = 5;
const LOCK_DURATION_MS = 15 * 60 * 1000; // 15 minutes

export function hashToken(raw: string): string {
  return crypto.createHash('sha256').update(raw).digest('hex');
}

const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(6),
  expectedRole: z.enum(['ADMIN', 'STAFF', 'CLIENT']).optional(),
});

router.post('/login', async (req, res, next) => {
  try {
    const { email, password, expectedRole } = loginSchema.parse(req.body);
    const user = await User.findOne({ email: email.toLowerCase() });

    if (!user || !user.isActive) {
      res.status(401).json({ message: 'Invalid email or password' });
      return;
    }

    if (user.lockUntil && user.lockUntil.getTime() > Date.now()) {
      const minsLeft = Math.ceil((user.lockUntil.getTime() - Date.now()) / 60000);
      res.status(429).json({
        message: `Account temporarily locked due to failed login attempts. Try again in ${minsLeft} minute(s).`,
      });
      return;
    }

    if (expectedRole && user.role !== expectedRole) {
      res.status(403).json({ message: `This portal is restricted to ${expectedRole} accounts` });
      return;
    }

    const valid = await bcrypt.compare(password, user.passwordHash);
    if (!valid) {
      user.failedLoginAttempts = (user.failedLoginAttempts || 0) + 1;
      if (user.failedLoginAttempts >= MAX_FAILED_ATTEMPTS) {
        user.lockUntil = new Date(Date.now() + LOCK_DURATION_MS);
      }
      await user.save();
      res.status(401).json({ message: 'Invalid email or password' });
      return;
    }

    user.failedLoginAttempts = 0;
    user.lockUntil = undefined;
    user.lastLoginAt = new Date();
    await user.save();

    const authUser = {
      id: user._id.toString(),
      name: user.name,
      email: user.email,
      role: user.role,
      clientId: user.clientId ? user.clientId.toString() : undefined,
      tokenVersion: user.tokenVersion,
    };

    const token = signAuthToken(authUser);
    setAuthCookie(res, token);

    await logActivity({
      actorId: authUser.id,
      actorRole: authUser.role,
      clientId: authUser.clientId,
      action: 'LOGIN',
      entityType: 'User',
      entityId: authUser.id,
    });

    res.json({ user: authUser, mustChangePassword: user.mustChangePassword, token });
  } catch (err) {
    next(err);
  }
});

router.post('/logout', (_req, res) => {
  clearAuthCookie(res);
  res.json({ message: 'Logged out successfully' });
});

router.post('/revoke-sessions', authenticate, async (req, res, next) => {
  try {
    await User.findByIdAndUpdate(req.user!.id, { $inc: { tokenVersion: 1 } });
    clearAuthCookie(res);
    res.json({ message: 'All active sessions revoked' });
  } catch (err) {
    next(err);
  }
});

router.get('/me', authenticate, async (req, res, next) => {
  try {
    const user = await User.findById(req.user!.id).select('-passwordHash');
    if (!user) {
      res.status(404).json({ message: 'User not found' });
      return;
    }
    res.json({ user });
  } catch (err) {
    next(err);
  }
});

const updateProfileSchema = z.object({
  name: z.string().min(2).optional(),
  phone: z.string().optional(),
  designation: z.string().optional(),
  currentPassword: z.string().optional(),
  newPassword: z.string().min(6).optional(),
});

router.patch('/profile', authenticate, async (req, res, next) => {
  try {
    const data = updateProfileSchema.parse(req.body);
    const user = await User.findById(req.user!.id);
    if (!user) {
      res.status(404).json({ message: 'User not found' });
      return;
    }

    if (data.name) user.name = data.name;
    if (data.phone !== undefined) user.phone = data.phone;
    if (data.designation !== undefined) user.designation = data.designation;

    if (data.newPassword) {
      if (!data.currentPassword) {
        res.status(400).json({ message: 'Current password is required to set a new password' });
        return;
      }
      const match = await bcrypt.compare(data.currentPassword, user.passwordHash);
      if (!match) {
        res.status(400).json({ message: 'Current password is incorrect' });
        return;
      }
      user.passwordHash = await bcrypt.hash(data.newPassword, 10);
      user.mustChangePassword = false;
    }

    await user.save();
    const safeUser = await User.findById(user._id).select('-passwordHash');
    res.json({ user: safeUser });
  } catch (err) {
    next(err);
  }
});

// Accept Staff or Client Invitation and set password
const acceptInviteSchema = z.object({
  token: z.string().min(10),
  password: z.string().min(6),
});

router.post('/accept-invitation', async (req, res, next) => {
  try {
    const { token, password } = acceptInviteSchema.parse(req.body);
    const invite = await Invitation.findOne({
      tokenHash: hashToken(token),
      acceptedAt: { $exists: false },
      expiresAt: { $gt: new Date() },
    });

    if (!invite) {
      res.status(400).json({ message: 'Invalid or expired invitation link' });
      return;
    }

    const user = await User.findById(invite.userId);
    if (!user) {
      res.status(404).json({ message: 'Invited user account not found' });
      return;
    }

    user.passwordHash = await bcrypt.hash(password, 10);
    user.invitationStatus = 'ACTIVE';
    user.isActive = true;
    user.mustChangePassword = false;
    user.tokenVersion = (user.tokenVersion || 0) + 1;
    await user.save();

    invite.acceptedAt = new Date();
    await invite.save();

    await logActivity({
      actorId: user._id.toString(),
      actorRole: user.role,
      clientId: user.clientId?.toString(),
      action: 'ACCEPT_INVITATION',
      entityType: 'User',
      entityId: user._id.toString(),
    });

    res.json({ message: 'Account activated successfully. You may now sign in.' });
  } catch (err) {
    next(err);
  }
});

// Request password reset
router.post('/forgot-password', async (req, res, next) => {
  try {
    const { email } = z.object({ email: z.string().email() }).parse(req.body);
    const user = await User.findOne({ email: email.toLowerCase(), isActive: true });

    if (user) {
      const rawToken = crypto.randomBytes(32).toString('hex');
      await PasswordResetToken.create({
        userId: user._id,
        tokenHash: hashToken(rawToken),
        expiresAt: new Date(Date.now() + 60 * 60 * 1000), // 1 hour
      });

      const resetUrl = `${env.frontendUrl}/reset-password?token=${rawToken}`;
      await sendEmailNotification(
        user.email,
        'ROXFLOW Password Reset',
        `<p>Hello ${user.name},</p><p>Click below to reset your ROXFLOW password (valid for 1 hour):</p><p><a href="${resetUrl}">${resetUrl}</a></p>`
      );
    }

    // Always return generic success to prevent email enumeration
    res.json({
      message: 'If an account with that email exists, password reset instructions have been sent.',
    });
  } catch (err) {
    next(err);
  }
});

// Complete password reset
router.post('/reset-password', async (req, res, next) => {
  try {
    const { token, password } = z
      .object({ token: z.string().min(10), password: z.string().min(6) })
      .parse(req.body);

    const record = await PasswordResetToken.findOne({
      tokenHash: hashToken(token),
      usedAt: { $exists: false },
      expiresAt: { $gt: new Date() },
    });

    if (!record) {
      res.status(400).json({ message: 'Invalid or expired password reset token' });
      return;
    }

    const user = await User.findById(record.userId);
    if (!user) {
      res.status(404).json({ message: 'User not found' });
      return;
    }

    user.passwordHash = await bcrypt.hash(password, 10);
    user.mustChangePassword = false;
    user.failedLoginAttempts = 0;
    user.lockUntil = undefined;
    user.tokenVersion = (user.tokenVersion || 0) + 1;
    await user.save();

    record.usedAt = new Date();
    await record.save();

    res.json({ message: 'Password reset successful. Please sign in with your new password.' });
  } catch (err) {
    next(err);
  }
});

export default router;
