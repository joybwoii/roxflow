import mongoose, { Document, Schema } from 'mongoose';

export type InvoiceStatus = 'PAID' | 'PENDING' | 'OVERDUE' | 'PARTIALLY_PAID';

export interface IInvoicePayment {
  paymentId: string;
  amount: number;
  paidAt: Date;
  method: 'BANK_TRANSFER' | 'UPI' | 'CARD' | 'CASH' | 'OTHER';
  reference?: string;
  notes?: string;
  recordedBy: mongoose.Types.ObjectId;
}

export interface IInvoice extends Document {
  clientId: mongoose.Types.ObjectId;
  serviceCycleId?: mongoose.Types.ObjectId;
  invoiceNumber: string;
  billingMonth: number; // 1 - 12
  billingYear: number;
  invoiceDate: Date;
  dueDate: Date;
  taxableAmount: number;
  gstRate: number;
  gstAmount: number;
  amount: number; // Total invoice amount (taxableAmount + gstAmount)
  paidAmount: number;
  outstandingBalance: number;
  payments: IInvoicePayment[];
  paymentStatus: InvoiceStatus;
  pdfUrl?: string;
  notes?: string;
  uploadedBy: mongoose.Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

const InvoicePaymentSchema = new Schema<IInvoicePayment>(
  {
    paymentId: { type: String, required: true },
    amount: { type: Number, required: true, min: 0.01 },
    paidAt: { type: Date, required: true, default: Date.now },
    method: {
      type: String,
      enum: ['BANK_TRANSFER', 'UPI', 'CARD', 'CASH', 'OTHER'],
      default: 'BANK_TRANSFER',
    },
    reference: { type: String, trim: true },
    notes: { type: String, trim: true },
    recordedBy: { type: Schema.Types.ObjectId, ref: 'User', required: true },
  },
  { _id: false }
);

const InvoiceSchema = new Schema<IInvoice>(
  {
    clientId: { type: Schema.Types.ObjectId, ref: 'Client', required: true, index: true },
    serviceCycleId: { type: Schema.Types.ObjectId, ref: 'ClientServiceCycle' },
    invoiceNumber: { type: String, required: true, unique: true, trim: true },
    billingMonth: { type: Number, required: true, min: 1, max: 12 },
    billingYear: { type: Number, required: true, min: 2020, max: 2100 },
    invoiceDate: { type: Date, required: true },
    dueDate: { type: Date, required: true },
    taxableAmount: { type: Number, min: 0, default: 0 },
    gstRate: { type: Number, min: 0, max: 100, default: 0 },
    gstAmount: { type: Number, min: 0, default: 0 },
    amount: { type: Number, required: true, min: 0 },
    paidAmount: { type: Number, min: 0, default: 0 },
    outstandingBalance: { type: Number, min: 0, default: 0 },
    payments: { type: [InvoicePaymentSchema], default: [] },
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
InvoiceSchema.index({ clientId: 1, paymentStatus: 1 });

export const Invoice = mongoose.model<IInvoice>('Invoice', InvoiceSchema);
