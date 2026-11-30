import mongoose, { Document, Schema } from 'mongoose';

export type SpecialDayCategory =
  | 'FESTIVAL'
  | 'HOLIDAY'
  | 'ANNIVERSARY'
  | 'CAMPAIGN'
  | 'BRAND_EVENT'
  | 'BUSINESS_DATE';

export interface ISpecialDay extends Document {
  clientId: mongoose.Types.ObjectId;
  title: string;
  date: Date;
  month: number;
  year: number;
  category: SpecialDayCategory;
  description?: string;
  createdBy: mongoose.Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

const SpecialDaySchema = new Schema<ISpecialDay>(
  {
    clientId: { type: Schema.Types.ObjectId, ref: 'Client', required: true, index: true },
    title: { type: String, required: true, trim: true },
    date: { type: Date, required: true },
    month: { type: Number, required: true, min: 1, max: 12 },
    year: { type: Number, required: true, min: 2020, max: 2100 },
    category: {
      type: String,
      enum: ['FESTIVAL', 'HOLIDAY', 'ANNIVERSARY', 'CAMPAIGN', 'BRAND_EVENT', 'BUSINESS_DATE'],
      default: 'BRAND_EVENT',
    },
    description: { type: String, trim: true },
    createdBy: { type: Schema.Types.ObjectId, ref: 'User', required: true },
  },
  { timestamps: true }
);

SpecialDaySchema.index({ clientId: 1, year: 1, month: 1 });

export const SpecialDay = mongoose.model<ISpecialDay>('SpecialDay', SpecialDaySchema);
