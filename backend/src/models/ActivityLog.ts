import mongoose, { Document, Schema } from 'mongoose';

export interface IActivityLog extends Document {
  actorId: mongoose.Types.ObjectId;
  actorRole: 'ADMIN' | 'STAFF' | 'CLIENT';
  clientId?: mongoose.Types.ObjectId;
  action: string;
  entityType: string;
  entityId?: string;
  details?: Record<string, unknown>;
  createdAt: Date;
  updatedAt: Date;
}

const ActivityLogSchema = new Schema<IActivityLog>(
  {
    actorId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    actorRole: { type: String, enum: ['ADMIN', 'STAFF', 'CLIENT'], required: true },
    clientId: { type: Schema.Types.ObjectId, ref: 'Client', index: true },
    action: { type: String, required: true, trim: true },
    entityType: { type: String, required: true, trim: true },
    entityId: { type: String, trim: true },
    details: { type: Schema.Types.Mixed },
  },
  { timestamps: true }
);

ActivityLogSchema.index({ createdAt: -1 });

export const ActivityLog = mongoose.model<IActivityLog>('ActivityLog', ActivityLogSchema);
