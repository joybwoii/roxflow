import mongoose from 'mongoose';
import { ActivityLog } from '../models/ActivityLog';
import { UserRole } from '../models/User';

export async function logActivity(params: {
  actorId: string;
  actorRole: UserRole;
  clientId?: string;
  action: string;
  entityType: string;
  entityId?: string;
  details?: Record<string, unknown>;
}): Promise<void> {
  try {
    await ActivityLog.create({
      actorId: new mongoose.Types.ObjectId(params.actorId),
      actorRole: params.actorRole,
      clientId: params.clientId ? new mongoose.Types.ObjectId(params.clientId) : undefined,
      action: params.action,
      entityType: params.entityType,
      entityId: params.entityId,
      details: params.details,
    });
  } catch (err) {
    console.error('[ActivityLog] Failed to write log:', err);
  }
}
