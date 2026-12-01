import { NextFunction, Request, Response } from 'express';
import jwt from 'jsonwebtoken';
import mongoose from 'mongoose';
import { env } from '../config/env';
import { Client } from '../models/Client';
import { User, UserRole } from '../models/User';

export interface AuthUser {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  clientId?: string;
  tokenVersion?: number;
}

declare global {
  namespace Express {
    interface Request {
      user?: AuthUser;
    }
  }
}

export function signAuthToken(payload: AuthUser): string {
  return jwt.sign(payload, env.jwtSecret, {
    expiresIn: env.jwtExpiresIn as jwt.SignOptions['expiresIn'],
  });
}

export function setAuthCookie(res: Response, token: string): void {
  const isSameOriginVercel = Boolean(process.env.VERCEL);
  res.cookie(env.cookieName, token, {
    httpOnly: true,
    secure: env.isProd,
    sameSite: env.isProd && !isSameOriginVercel ? 'none' : 'lax',
    maxAge: 7 * 24 * 60 * 60 * 1000,
    path: '/',
  });
}

export function clearAuthCookie(res: Response): void {
  const isSameOriginVercel = Boolean(process.env.VERCEL);
  res.clearCookie(env.cookieName, {
    httpOnly: true,
    secure: env.isProd,
    sameSite: env.isProd && !isSameOriginVercel ? 'none' : 'lax',
    path: '/',
  });
}

export async function authenticate(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    let token = req.cookies?.[env.cookieName];
    if (!token && req.headers.authorization?.startsWith('Bearer ')) {
      token = req.headers.authorization.slice(7);
    }

    if (!token) {
      res.status(401).json({ message: 'Authentication required' });
      return;
    }

    const decoded = jwt.verify(token, env.jwtSecret) as AuthUser;
    const user = await User.findById(decoded.id).select(
      'name email role clientId isActive tokenVersion mustChangePassword'
    );

    if (!user || !user.isActive) {
      res.status(401).json({ message: 'Invalid or inactive account' });
      return;
    }

    if (
      typeof decoded.tokenVersion === 'number' &&
      decoded.tokenVersion !== user.tokenVersion
    ) {
      res.status(401).json({ message: 'Session has been revoked. Please sign in again.' });
      return;
    }

    req.user = {
      id: user._id.toString(),
      name: user.name,
      email: user.email,
      role: user.role,
      clientId: user.clientId ? user.clientId.toString() : undefined,
      tokenVersion: user.tokenVersion,
    };

    next();
  } catch {
    res.status(401).json({ message: 'Invalid or expired authentication token' });
  }
}

export function requireRole(...roles: UserRole[]) {
  return (req: Request, res: Response, next: NextFunction): void => {
    if (!req.user) {
      res.status(401).json({ message: 'Authentication required' });
      return;
    }
    if (!roles.includes(req.user.role)) {
      res.status(403).json({ message: 'Insufficient permissions for this action' });
      return;
    }
    next();
  };
}

/**
 * Verifies that the authenticated user is allowed to access the requested clientId.
 * - ADMIN: full access
 * - STAFF: must be assigned to the client
 * - CLIENT: must match their own req.user.clientId
 */
export async function assertClientAccess(
  user: AuthUser,
  clientId: string
): Promise<{ allowed: boolean; status?: number; message?: string }> {
  if (!mongoose.Types.ObjectId.isValid(clientId)) {
    return { allowed: false, status: 400, message: 'Invalid client ID' };
  }

  if (user.role === 'ADMIN') {
    return { allowed: true };
  }

  if (user.role === 'CLIENT') {
    if (!user.clientId || user.clientId !== clientId) {
      return { allowed: false, status: 403, message: 'Access denied to this client workspace' };
    }
    return { allowed: true };
  }

  if (user.role === 'STAFF') {
    const client = await Client.findById(clientId).select('assignedStaff');
    if (!client) {
      return { allowed: false, status: 404, message: 'Client not found' };
    }
    const isAssigned = client.assignedStaff.some((id) => id.toString() === user.id);
    if (!isAssigned) {
      return { allowed: false, status: 403, message: 'You are not assigned to this client' };
    }
    return { allowed: true };
  }

  return { allowed: false, status: 403, message: 'Access denied' };
}
