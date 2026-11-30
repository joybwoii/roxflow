import mongoose, { Document, Schema } from 'mongoose';

export type ReportStatus = 'DRAFT' | 'SUBMITTED' | 'APPROVED' | 'PUBLISHED';

export interface IPerformanceReport extends Document {
  clientId: mongoose.Types.ObjectId;
  month: number;
  year: number;
  status: ReportStatus;
  dataSource: 'MANUAL' | 'IMPORTED';
  accountPerformance: {
    totalViews: number;
    totalReach: number;
    totalInteractions: number;
    totalFollowers: number;
    followersGained: number;
    followersLost: number;
    profileVisits: number;
    websiteLinkTaps: number;
  };
  engagement: {
    likes: number;
    comments: number;
    shares: number;
    saves: number;
    engagementRate?: number;
  };
  contentPerformance: {
    totalReels: number;
    totalCarouselPosts: number;
    totalStaticPosts: number;
    topPerformingContent?: string;
    bestPerformingReel?: string;
    bestPerformingPost?: string;
  };
  observations: {
    whatPerformedWell?: string;
    whatNeedsImprovement?: string;
    audienceObservations?: string;
    contentInsights?: string;
    recommendations?: string;
  };
  screenshots: string[];
  createdBy: mongoose.Types.ObjectId;
  reviewedBy?: mongoose.Types.ObjectId;
  publishedAt?: Date;
  createdAt: Date;
  updatedAt: Date;
}

const PerformanceReportSchema = new Schema<IPerformanceReport>(
  {
    clientId: { type: Schema.Types.ObjectId, ref: 'Client', required: true, index: true },
    month: { type: Number, required: true, min: 1, max: 12 },
    year: { type: Number, required: true, min: 2020, max: 2100 },
    status: {
      type: String,
      enum: ['DRAFT', 'SUBMITTED', 'APPROVED', 'PUBLISHED'],
      default: 'DRAFT',
      index: true,
    },
    dataSource: { type: String, enum: ['MANUAL', 'IMPORTED'], default: 'MANUAL' },
    accountPerformance: {
      totalViews: { type: Number, default: 0, min: 0 },
      totalReach: { type: Number, default: 0, min: 0 },
      totalInteractions: { type: Number, default: 0, min: 0 },
      totalFollowers: { type: Number, default: 0, min: 0 },
      followersGained: { type: Number, default: 0, min: 0 },
      followersLost: { type: Number, default: 0, min: 0 },
      profileVisits: { type: Number, default: 0, min: 0 },
      websiteLinkTaps: { type: Number, default: 0, min: 0 },
    },
    engagement: {
      likes: { type: Number, default: 0, min: 0 },
      comments: { type: Number, default: 0, min: 0 },
      shares: { type: Number, default: 0, min: 0 },
      saves: { type: Number, default: 0, min: 0 },
      engagementRate: { type: Number, min: 0 },
    },
    contentPerformance: {
      totalReels: { type: Number, default: 0, min: 0 },
      totalCarouselPosts: { type: Number, default: 0, min: 0 },
      totalStaticPosts: { type: Number, default: 0, min: 0 },
      topPerformingContent: { type: String, trim: true },
      bestPerformingReel: { type: String, trim: true },
      bestPerformingPost: { type: String, trim: true },
    },
    observations: {
      whatPerformedWell: { type: String, trim: true },
      whatNeedsImprovement: { type: String, trim: true },
      audienceObservations: { type: String, trim: true },
      contentInsights: { type: String, trim: true },
      recommendations: { type: String, trim: true },
    },
    screenshots: [{ type: String }],
    createdBy: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    reviewedBy: { type: Schema.Types.ObjectId, ref: 'User' },
    publishedAt: { type: Date },
  },
  { timestamps: true }
);

PerformanceReportSchema.index({ clientId: 1, year: 1, month: 1 }, { unique: true });

export const PerformanceReport = mongoose.model<IPerformanceReport>(
  'PerformanceReport',
  PerformanceReportSchema
);
