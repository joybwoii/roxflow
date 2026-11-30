import mongoose, { Document, Schema } from 'mongoose';

export interface ITicketMessage extends Document {
  ticketId: mongoose.Types.ObjectId;
  clientId: mongoose.Types.ObjectId;
  senderId: mongoose.Types.ObjectId;
  message: string;
  isInternalNote: boolean;
  attachmentUrl?: string;
  createdAt: Date;
  updatedAt: Date;
}

const TicketMessageSchema = new Schema<ITicketMessage>(
  {
    ticketId: { type: Schema.Types.ObjectId, ref: 'Ticket', required: true, index: true },
    clientId: { type: Schema.Types.ObjectId, ref: 'Client', required: true, index: true },
    senderId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    message: { type: String, required: true, trim: true },
    isInternalNote: { type: Boolean, default: false, index: true },
    attachmentUrl: { type: String, trim: true },
  },
  { timestamps: true }
);

TicketMessageSchema.index({ ticketId: 1, createdAt: 1 });

export const TicketMessage = mongoose.model<ITicketMessage>('TicketMessage', TicketMessageSchema);
