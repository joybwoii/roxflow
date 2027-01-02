import mongoose, { Document, Schema } from 'mongoose';

export type NotificationType =
  | 'TICKET_CREATED'
  | 'TICKET_REPLIED'
  | 'TICKET_ASSIGNED'
  | 'TICKET_RESOLVED'
  | 'REPORT_PUBLISHED'
  | 'CALENDAR_AVAILABLE'
  | 'INVOICE_UPLOADED'
  | 'ADMIN_BROADCAST';

export interface INotification extends Document {
  userId: mongoose.Types.ObjectId;
  clientId?: mongoose.Types.ObjectId;
  type: NotificationType;
  title: string;
  message: string;
  link?: string;
  isRead: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const NotificationSchema = new Schema<INotification>(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    clientId: { type: Schema.Types.ObjectId, ref: 'Client', index: true },
    type: {
      type: String,
      enum: [
        'TICKET_CREATED',
        'TICKET_REPLIED',
        'TICKET_ASSIGNED',
        'TICKET_RESOLVED',
        'REPORT_PUBLISHED',
        'CALENDAR_AVAILABLE',
        'INVOICE_UPLOADED',
        'ADMIN_BROADCAST',
      ],
      required: true,
    },
    title: { type: String, required: true, trim: true },
    message: { type: String, required: true, trim: true },
    link: { type: String, trim: true },
    isRead: { type: Boolean, default: false, index: true },
  },
  { timestamps: true }
);

NotificationSchema.index({ userId: 1, isRead: 1, createdAt: -1 });

export const Notification = mongoose.model<INotification>('Notification', NotificationSchema);
