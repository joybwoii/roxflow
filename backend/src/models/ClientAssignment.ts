import mongoose, { Document, Schema } from 'mongoose';

export interface IClientAssignment extends Document {
  clientId: mongoose.Types.ObjectId;
  staffId: mongoose.Types.ObjectId;
  roleTitle: string;
  isPrimary: boolean;
  assignedBy: mongoose.Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

const ClientAssignmentSchema = new Schema<IClientAssignment>(
  {
    clientId: { type: Schema.Types.ObjectId, ref: 'Client', required: true, index: true },
    staffId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    roleTitle: { type: String, default: 'Account Manager', trim: true },
    isPrimary: { type: Boolean, default: false },
    assignedBy: { type: Schema.Types.ObjectId, ref: 'User', required: true },
  },
  { timestamps: true, collection: 'ClientAssignments' }
);

ClientAssignmentSchema.index({ clientId: 1, staffId: 1 }, { unique: true });

export const ClientAssignment = mongoose.model<IClientAssignment>(
  'ClientAssignment',
  ClientAssignmentSchema
);
