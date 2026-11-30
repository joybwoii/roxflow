import mongoose, { Document, Schema } from 'mongoose';

export interface IClientServiceCycle extends Document {
  clientId: mongoose.Types.ObjectId;
  month: number; // 1 - 12
  year: number;
  deliverableTarget: number;
  serviceAmount: number;
  invoiceDate: Date;
  cycleStartDate: Date;
  cycleEndDate: Date;
  notes?: string;
  createdAt: Date;
  updatedAt: Date;
}

const ClientServiceCycleSchema = new Schema<IClientServiceCycle>(
  {
    clientId: { type: Schema.Types.ObjectId, ref: 'Client', required: true, index: true },
    month: { type: Number, required: true, min: 1, max: 12 },
    year: { type: Number, required: true, min: 2020, max: 2100 },
    deliverableTarget: { type: Number, required: true, min: 0 },
    serviceAmount: { type: Number, required: true, min: 0 },
    invoiceDate: { type: Date, required: true },
    cycleStartDate: { type: Date, required: true },
    cycleEndDate: { type: Date, required: true },
    notes: { type: String, trim: true },
  },
  { timestamps: true }
);

ClientServiceCycleSchema.index({ clientId: 1, year: 1, month: 1 }, { unique: true });

export const ClientServiceCycle = mongoose.model<IClientServiceCycle>(
  'ClientServiceCycle',
  ClientServiceCycleSchema
);
