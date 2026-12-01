import mongoose, { Document, Schema } from 'mongoose';

export type UserRole = 'ADMIN' | 'STAFF' | 'CLIENT';

export interface IUser extends Document {
  name: string;
  email: string;
  passwordHash: string;
  role: UserRole;
  phone?: string;
  avatarUrl?: string;
  designation?: string;
  department?: string;
  clientId?: mongoose.Types.ObjectId;
  isActive: boolean;
  invitationStatus: 'PENDING' | 'ACTIVE';
  mustChangePassword: boolean;
  tokenVersion: number;
  failedLoginAttempts: number;
  lockUntil?: Date;
  lastLoginAt?: Date;
  createdAt: Date;
  updatedAt: Date;
}

const UserSchema = new Schema<IUser>(
  {
    name: { type: String, required: true, trim: true },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    passwordHash: { type: String, required: true },
    role: { type: String, enum: ['ADMIN', 'STAFF', 'CLIENT'], required: true },
    phone: { type: String, trim: true },
    avatarUrl: { type: String, trim: true },
    designation: { type: String, trim: true },
    department: { type: String, trim: true },
    clientId: { type: Schema.Types.ObjectId, ref: 'Client', index: true },
    isActive: { type: Boolean, default: true },
    invitationStatus: { type: String, enum: ['PENDING', 'ACTIVE'], default: 'ACTIVE' },
    mustChangePassword: { type: Boolean, default: false },
    tokenVersion: { type: Number, default: 0 },
    failedLoginAttempts: { type: Number, default: 0 },
    lockUntil: { type: Date },
    lastLoginAt: { type: Date },
  },
  { timestamps: true }
);

UserSchema.index({ role: 1, isActive: 1 });

export const User = mongoose.model<IUser>('User', UserSchema);
