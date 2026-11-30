import mongoose, { Document, Schema } from 'mongoose';

export interface IFeedPlanItem {
  itemId: string;
  title: string;
  contentType: 'REEL' | 'CAROUSEL' | 'STATIC' | 'STORY' | 'OTHER';
  thumbnailUrl: string;
  caption?: string;
  plannedDate?: Date;
  order: number;
  linkedContentItemId?: mongoose.Types.ObjectId;
}

export interface IFeedPlan extends Document {
  clientId: mongoose.Types.ObjectId;
  month: number;
  year: number;
  items: IFeedPlanItem[];
  updatedBy: mongoose.Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

const FeedPlanItemSchema = new Schema<IFeedPlanItem>(
  {
    itemId: { type: String, required: true },
    title: { type: String, required: true, trim: true },
    contentType: {
      type: String,
      enum: ['REEL', 'CAROUSEL', 'STATIC', 'STORY', 'OTHER'],
      default: 'STATIC',
    },
    thumbnailUrl: { type: String, required: true },
    caption: { type: String, trim: true },
    plannedDate: { type: Date },
    order: { type: Number, required: true },
    linkedContentItemId: { type: Schema.Types.ObjectId, ref: 'ContentItem' },
  },
  { _id: false }
);

const FeedPlanSchema = new Schema<IFeedPlan>(
  {
    clientId: { type: Schema.Types.ObjectId, ref: 'Client', required: true, index: true },
    month: { type: Number, required: true, min: 1, max: 12 },
    year: { type: Number, required: true, min: 2020, max: 2100 },
    items: [FeedPlanItemSchema],
    updatedBy: { type: Schema.Types.ObjectId, ref: 'User', required: true },
  },
  { timestamps: true }
);

FeedPlanSchema.index({ clientId: 1, year: 1, month: 1 }, { unique: true });

export const FeedPlan = mongoose.model<IFeedPlan>('FeedPlan', FeedPlanSchema);
