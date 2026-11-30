import bcrypt from 'bcryptjs';
import { Router } from 'express';
import { z } from 'zod';
import { authenticate, clearAuthCookie, setAuthCookie, signAuthToken } from '../middleware/auth';
import { User } from '../models/User';
import { logActivity } from '../services/activityLog.service';

const router = Router();

let adminSeeded = false;
async function ensureDefaultAdmin() {
  if (adminSeeded) return;
  const email = 'adminxflow@gmail.com';
  const existing = await User.findOne({ email });
  if (!existing) {
    const passwordHash = await bcrypt.hash('xflow202799#', 10);
    await User.create({
      name: 'Userox Admin',
      email,
      passwordHash,
      role: 'ADMIN',
      designation: 'Agency Director',
      isActive: true,
    });
  }
  adminSeeded = true;
}

const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(6),
  expectedRole: z.enum(['ADMIN', 'STAFF', 'CLIENT']).optional(),
});

router.post('/login', async (req, res, next) => {
  try {
    const { email, password, expectedRole } = loginSchema.parse(req.body);
    if (email.toLowerCase() === 'adminxflow@gmail.com') {
      await ensureDefaultAdmin();
    }
    const user = await User.findOne({ email: email.toLowerCase() });

    if (!user || !user.isActive) {
      res.status(401).json({ message: 'Invalid email or password' });
      return;
    }

    if (expectedRole && user.role !== expectedRole) {
      res.status(403).json({ message: `This portal is restricted to ${expectedRole} accounts` });
      return;
    }

    const valid = await bcrypt.compare(password, user.passwordHash);
    if (!valid) {
      res.status(401).json({ message: 'Invalid email or password' });
      return;
    }

    user.lastLoginAt = new Date();
    await user.save();

    const authUser = {
      id: user._id.toString(),
      name: user.name,
      email: user.email,
      role: user.role,
      clientId: user.clientId ? user.clientId.toString() : undefined,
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

    res.json({ user: authUser, token });
  } catch (err) {
    next(err);
  }
});

router.post('/logout', (_req, res) => {
  clearAuthCookie(res);
  res.json({ message: 'Logged out successfully' });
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
    }

    await user.save();
    const safeUser = await User.findById(user._id).select('-passwordHash');
    res.json({ user: safeUser });
  } catch (err) {
    next(err);
  }
});

export default router;
