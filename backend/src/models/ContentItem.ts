import mongoose, { Document, Schema } from 'mongoose';

export type ContentType = 'REEL' | 'CAROUSEL' | 'STATIC' | 'STORY' | 'OTHER';
export type PublishingStatus = 'NOT_POSTED' | 'POSTED';
export type ProductionStatus = 'PLANNED' | 'IN_PRODUCTION' | 'READY';

export interface IContentItem extends Document {
  contentCode: string;
  calendarId: mongoose.Types.ObjectId;
  clientId: mongoose.Types.ObjectId;
  month: number;
  year: number;
  title: string;
  description?: string;
  contentType: ContentType;
  publishingDate: Date;
  publishingTime?: string;
  caption?: string;
  hashtags?: string;
  creativeDirection?: string;
  referenceImageUrl?: string;
  finalCreativeUrl?: string;
  assignedStaff?: mongoose.Types.ObjectId;
  productionStatus: ProductionStatus;
  publishingStatus: PublishingStatus;
  actualPublishedAt?: Date;
  publishedUrl?: string;
  notes?: string;
  createdBy: mongoose.Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

const ContentItemSchema = new Schema<IContentItem>(
  {
    contentCode: { type: String, required: true, unique: true, trim: true },
    calendarId: { type: Schema.Types.ObjectId, ref: 'ContentCalendar', required: true, index: true },
    clientId: { type: Schema.Types.ObjectId, ref: 'Client', required: true, index: true },
    month: { type: Number, required: true, min: 1, max: 12 },
    year: { type: Number, required: true, min: 2020, max: 2100 },
    title: { type: String, required: true, trim: true },
    description: { type: String, trim: true },
    contentType: {
      type: String,
      enum: ['REEL', 'CAROUSEL', 'STATIC', 'STORY', 'OTHER'],
      required: true,
    },
    publishingDate: { type: Date, required: true },
    publishingTime: { type: String, trim: true },
    caption: { type: String, trim: true },
    hashtags: { type: String, trim: true },
    creativeDirection: { type: String, trim: true },
    referenceImageUrl: { type: String, trim: true },
    finalCreativeUrl: { type: String, trim: true },
    assignedStaff: { type: Schema.Types.ObjectId, ref: 'User' },
    productionStatus: {
      type: String,
      enum: ['PLANNED', 'IN_PRODUCTION', 'READY'],
      default: 'PLANNED',
    },
    publishingStatus: {
      type: String,
      enum: ['NOT_POSTED', 'POSTED'],
      default: 'NOT_POSTED',
      index: true,
    },
    actualPublishedAt: { type: Date },
    publishedUrl: { type: String, trim: true },
    notes: { type: String, trim: true },
    createdBy: { type: Schema.Types.ObjectId, ref: 'User', required: true },
  },
  { timestamps: true }
);

ContentItemSchema.index({ clientId: 1, year: 1, month: 1, publishingStatus: 1 });
ContentItemSchema.index({ clientId: 1, publishingDate: 1 });

export const ContentItem = mongoose.model<IContentItem>('ContentItem', ContentItemSchema);
