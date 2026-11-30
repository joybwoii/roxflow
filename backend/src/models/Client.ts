import mongoose, { Document, Schema } from 'mongoose';

export type ClientStatus = 'ACTIVE' | 'INACTIVE';

export interface IClient extends Document {
  clientCode: string;
  businessName: string;
  contactPerson: string;
  email: string;
  phone: string;
  whatsappNumber?: string;
  businessCategory: string;
  description?: string;
  instagramUrl?: string;
  websiteUrl?: string;
  accountStatus: ClientStatus;
  monthlyPackageName: string;
  monthlyDeliverableTarget: number;
  monthlyServiceAmount: number;
  invoiceDate: number; // Day of month (1-28/31)
  serviceCycleStartDate: Date;
  serviceCycleEndDate: Date;
  assignedStaff: mongoose.Types.ObjectId[];
  showGrowthSummaryToClient: boolean;
  userId?: mongoose.Types.ObjectId;
  createdBy?: mongoose.Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

const ClientSchema = new Schema<IClient>(
  {
    clientCode: { type: String, required: true, unique: true, trim: true },
    businessName: { type: String, required: true, trim: true },
    contactPerson: { type: String, required: true, trim: true },
    email: { type: String, required: true, lowercase: true, trim: true },
    phone: { type: String, required: true, trim: true },
    whatsappNumber: { type: String, trim: true },
    businessCategory: { type: String, required: true, trim: true },
    description: { type: String, trim: true },
    instagramUrl: { type: String, trim: true },
    websiteUrl: { type: String, trim: true },
    accountStatus: { type: String, enum: ['ACTIVE', 'INACTIVE'], default: 'ACTIVE' },
    monthlyPackageName: { type: String, required: true, trim: true },
    monthlyDeliverableTarget: { type: Number, required: true, min: 0, default: 12 },
    monthlyServiceAmount: { type: Number, required: true, min: 0, default: 0 },
    invoiceDate: { type: Number, required: true, min: 1, max: 31, default: 1 },
    serviceCycleStartDate: { type: Date, required: true },
    serviceCycleEndDate: { type: Date, required: true },
    assignedStaff: [{ type: Schema.Types.ObjectId, ref: 'User', index: true }],
    showGrowthSummaryToClient: { type: Boolean, default: false },
    userId: { type: Schema.Types.ObjectId, ref: 'User' },
    createdBy: { type: Schema.Types.ObjectId, ref: 'User' },
  },
  { timestamps: true }
);

ClientSchema.index({ accountStatus: 1, businessName: 1 });

export const Client = mongoose.model<IClient>('Client', ClientSchema);
