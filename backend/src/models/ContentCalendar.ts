import mongoose, { Document, Schema } from 'mongoose';

export type CalendarStatus = 'DRAFT' | 'PUBLISHED';

export interface IContentCalendar extends Document {
  clientId: mongoose.Types.ObjectId;
  month: number; // 1 - 12
  year: number;
  title: string;
  status: CalendarStatus;
  notes?: string;
  createdBy: mongoose.Types.ObjectId;
  updatedBy?: mongoose.Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

const ContentCalendarSchema = new Schema<IContentCalendar>(
  {
    clientId: { type: Schema.Types.ObjectId, ref: 'Client', required: true, index: true },
    month: { type: Number, required: true, min: 1, max: 12 },
    year: { type: Number, required: true, min: 2020, max: 2100 },
    title: { type: String, required: true, trim: true },
    status: { type: String, enum: ['DRAFT', 'PUBLISHED'], default: 'PUBLISHED' },
    notes: { type: String, trim: true },
    createdBy: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    updatedBy: { type: Schema.Types.ObjectId, ref: 'User' },
  },
  { timestamps: true }
);

ContentCalendarSchema.index({ clientId: 1, year: 1, month: 1 }, { unique: true });

export const ContentCalendar = mongoose.model<IContentCalendar>(
  'ContentCalendar',
  ContentCalendarSchema
);
