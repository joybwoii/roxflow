import mongoose, { Document, Schema } from 'mongoose';

export type ShareDocumentType = 'CONTENT_CALENDAR' | 'PERFORMANCE_REPORT';
export type SharingMethod = 'WHATSAPP_CLICK_TO_CHAT' | 'WHATSAPP_CLOUD_API' | 'EMAIL';
export type DeliveryStatus = 'PREPARED' | 'SENT' | 'DELIVERED' | 'READ' | 'FAILED';

export interface IDocumentShareLog extends Document {
  clientId: mongoose.Types.ObjectId;
  documentType: ShareDocumentType;
  documentId: string;
  documentName: string;
  reportingMonth: number;
  reportingYear: number;
  recipient: string;
  sharingMethod: SharingMethod;
  deliveryStatus: DeliveryStatus;
  providerMessageId?: string;
  errorDetails?: string;
  sentBy: mongoose.Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

const DocumentShareLogSchema = new Schema<IDocumentShareLog>(
  {
    clientId: { type: Schema.Types.ObjectId, ref: 'Client', required: true, index: true },
    documentType: {
      type: String,
      enum: ['CONTENT_CALENDAR', 'PERFORMANCE_REPORT'],
      required: true,
    },
    documentId: { type: String, required: true },
    documentName: { type: String, required: true, trim: true },
    reportingMonth: { type: Number, required: true, min: 1, max: 12 },
    reportingYear: { type: Number, required: true, min: 2020, max: 2100 },
    recipient: { type: String, required: true, trim: true },
    sharingMethod: {
      type: String,
      enum: ['WHATSAPP_CLICK_TO_CHAT', 'WHATSAPP_CLOUD_API', 'EMAIL'],
      required: true,
    },
    deliveryStatus: {
      type: String,
      enum: ['PREPARED', 'SENT', 'DELIVERED', 'READ', 'FAILED'],
      required: true,
      index: true,
    },
    providerMessageId: { type: String, trim: true },
    errorDetails: { type: String, trim: true },
    sentBy: { type: Schema.Types.ObjectId, ref: 'User', required: true },
  },
  { timestamps: true, collection: 'DocumentShareLogs' }
);

DocumentShareLogSchema.index({ clientId: 1, documentType: 1, createdAt: -1 });

export const DocumentShareLog = mongoose.model<IDocumentShareLog>(
  'DocumentShareLog',
  DocumentShareLogSchema
);
