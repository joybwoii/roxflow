import mongoose, { Document, Schema } from 'mongoose';

export type InvoiceStatus = 'PAID' | 'PENDING' | 'OVERDUE' | 'PARTIALLY_PAID';

export interface IInvoice extends Document {
  clientId: mongoose.Types.ObjectId;
  serviceCycleId?: mongoose.Types.ObjectId;
  invoiceNumber: string;
  billingMonth: number; // 1 - 12
  billingYear: number;
  invoiceDate: Date;
  dueDate: Date;
  amount: number;
  paymentStatus: InvoiceStatus;
  pdfUrl?: string;
  notes?: string;
  uploadedBy: mongoose.Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

const InvoiceSchema = new Schema<IInvoice>(
  {
    clientId: { type: Schema.Types.ObjectId, ref: 'Client', required: true, index: true },
    serviceCycleId: { type: Schema.Types.ObjectId, ref: 'ClientServiceCycle' },
    invoiceNumber: { type: String, required: true, unique: true, trim: true },
    billingMonth: { type: Number, required: true, min: 1, max: 12 },
    billingYear: { type: Number, required: true, min: 2020, max: 2100 },
    invoiceDate: { type: Date, required: true },
    dueDate: { type: Date, required: true },
    amount: { type: Number, required: true, min: 0 },
    paymentStatus: {
      type: String,
      enum: ['PAID', 'PENDING', 'OVERDUE', 'PARTIALLY_PAID'],
      default: 'PENDING',
      index: true,
    },
    pdfUrl: { type: String, trim: true },
    notes: { type: String, trim: true },
    uploadedBy: { type: Schema.Types.ObjectId, ref: 'User', required: true },
  },
  { timestamps: true }
);

InvoiceSchema.index({ clientId: 1, billingYear: 1, billingMonth: 1 });

export const Invoice = mongoose.model<IInvoice>('Invoice', InvoiceSchema);
