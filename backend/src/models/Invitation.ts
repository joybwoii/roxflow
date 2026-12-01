import mongoose, { Document, Schema } from 'mongoose';
import { UserRole } from './User';

export interface IInvitation extends Document {
  email: string;
  userId: mongoose.Types.ObjectId;
  role: UserRole;
  clientId?: mongoose.Types.ObjectId;
  tokenHash: string;
  expiresAt: Date;
  acceptedAt?: Date;
  invitedBy: mongoose.Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

const InvitationSchema = new Schema<IInvitation>(
  {
    email: { type: String, required: true, lowercase: true, trim: true, index: true },
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    role: { type: String, enum: ['ADMIN', 'STAFF', 'CLIENT'], required: true },
    clientId: { type: Schema.Types.ObjectId, ref: 'Client' },
    tokenHash: { type: String, required: true, unique: true },
    expiresAt: { type: Date, required: true, index: true },
    acceptedAt: { type: Date },
    invitedBy: { type: Schema.Types.ObjectId, ref: 'User', required: true },
  },
  { timestamps: true, collection: 'Invitations' }
);

export const Invitation = mongoose.model<IInvitation>('Invitation', InvitationSchema);
