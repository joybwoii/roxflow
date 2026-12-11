import mongoose, { Document, Schema } from 'mongoose';

export type TicketCategory =
  | 'CONTENT_CORRECTION'
  | 'NEW_CONTENT_REQUEST'
  | 'DESIGN_CHANGES'
  | 'CAMPAIGN_ENQUIRY'
  | 'BILLING_QUERY'
  | 'GENERAL_SUPPORT';

export type TicketPriority = 'LOW' | 'MEDIUM' | 'HIGH' | 'URGENT';
export type TicketStatus = 'OPEN' | 'IN_PROGRESS' | 'WAITING_FOR_CLIENT' | 'RESOLVED' | 'CLOSED';

export interface ITicket extends Document {
  ticketNumber: string; // e.g., ROX-2026-0001
  clientId: mongoose.Types.ObjectId;
  createdBy: mongoose.Types.ObjectId;
  assignedStaff?: mongoose.Types.ObjectId;
  subject: string;
  category: TicketCategory;
  description: string;
  priority: TicketPriority;
  status: TicketStatus;
  attachmentUrl?: string;
  resolvedAt?: Date;
  readBy: mongoose.Types.ObjectId[];
  createdAt: Date;
  updatedAt: Date;
}

const TicketSchema = new Schema<ITicket>(
  {
    ticketNumber: { type: String, required: true, unique: true, trim: true },
    clientId: { type: Schema.Types.ObjectId, ref: 'Client', required: true, index: true },
    createdBy: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    assignedStaff: { type: Schema.Types.ObjectId, ref: 'User', index: true },
    subject: { type: String, required: true, trim: true },
    category: {
      type: String,
      enum: [
        'CONTENT_CORRECTION',
        'NEW_CONTENT_REQUEST',
        'DESIGN_CHANGES',
        'CAMPAIGN_ENQUIRY',
        'BILLING_QUERY',
        'GENERAL_SUPPORT',
      ],
      required: true,
    },
    description: { type: String, required: true, trim: true },
    priority: {
      type: String,
      enum: ['LOW', 'MEDIUM', 'HIGH', 'URGENT'],
      default: 'MEDIUM',
    },
    status: {
      type: String,
      enum: ['OPEN', 'IN_PROGRESS', 'WAITING_FOR_CLIENT', 'RESOLVED', 'CLOSED'],
      default: 'OPEN',
      index: true,
    },
    attachmentUrl: { type: String, trim: true },
    resolvedAt: { type: Date },
    readBy: [{ type: Schema.Types.ObjectId, ref: 'User' }],
  },
  { timestamps: true }
);

TicketSchema.index({ clientId: 1, status: 1 });

export const Ticket = mongoose.model<ITicket>('Ticket', TicketSchema);
