import mongoose, { Document, Schema } from 'mongoose';

export type GrowthRecordStatus = 'DRAFT' | 'SAVED';

export interface IBestPerformingContent {
  title?: string;
  format?: 'REEL' | 'CAROUSEL' | 'STATIC' | 'STORY' | 'OTHER';
  url?: string;
  views?: number;
  reach?: number;
  engagement?: number;
  likes?: number;
  comments?: number;
  shares?: number;
  saves?: number;
  thumbnailUrl?: string;
}

export interface IGrowthEditEntry {
  editedBy: mongoose.Types.ObjectId;
  editedAt: Date;
  summary: string;
}

export interface IClientGrowthRecord extends Document {
  clientId: mongoose.Types.ObjectId;
  reportingMonth: number;
  reportingYear: number;
  recordDate: Date;
  instagramUsername: string;
  status: GrowthRecordStatus;

  // Audience metrics (nullable so missing data is never treated as 0)
  followers?: number;
  followersGained?: number;
  followersLost?: number;
  netFollowerGrowth?: number;

  // Content metrics
  postsPublished?: number;
  reelsPublished?: number;
  carouselsPublished?: number;
  staticPostsPublished?: number;
  storySetsPublished?: number;

  // Performance metrics
  views?: number;
  reach?: number;
  accountsEngaged?: number;
  profileVisits?: number;
  websiteClicks?: number;
  likes?: number;
  comments?: number;
  shares?: number;
  saves?: number;
  engagementRate?: number;

  bestPerformingContent?: IBestPerformingContent;
  insightsScreenshots: string[];
  staffObservations?: string;
  performanceAnalysis?: string;
  recommendations?: string;

  createdBy: mongoose.Types.ObjectId;
  updatedBy?: mongoose.Types.ObjectId;
  editHistory: IGrowthEditEntry[];
  createdAt: Date;
  updatedAt: Date;
}

const BestPerformingContentSchema = new Schema<IBestPerformingContent>(
  {
    title: { type: String, trim: true },
    format: { type: String, enum: ['REEL', 'CAROUSEL', 'STATIC', 'STORY', 'OTHER'] },
    url: { type: String, trim: true },
    views: { type: Number, min: 0 },
    reach: { type: Number, min: 0 },
    engagement: { type: Number, min: 0 },
    likes: { type: Number, min: 0 },
    comments: { type: Number, min: 0 },
    shares: { type: Number, min: 0 },
    saves: { type: Number, min: 0 },
    thumbnailUrl: { type: String, trim: true },
  },
  { _id: false }
);

const ClientGrowthRecordSchema = new Schema<IClientGrowthRecord>(
  {
    clientId: { type: Schema.Types.ObjectId, ref: 'Client', required: true, index: true },
    reportingMonth: { type: Number, required: true, min: 1, max: 12 },
    reportingYear: { type: Number, required: true, min: 2020, max: 2100 },
    recordDate: { type: Date, default: Date.now },
    instagramUsername: { type: String, required: true, trim: true },
    status: { type: String, enum: ['DRAFT', 'SAVED'], default: 'SAVED' },

    followers: { type: Number, min: 0 },
    followersGained: { type: Number, min: 0 },
    followersLost: { type: Number, min: 0 },
    netFollowerGrowth: { type: Number },

    postsPublished: { type: Number, min: 0 },
    reelsPublished: { type: Number, min: 0 },
    carouselsPublished: { type: Number, min: 0 },
    staticPostsPublished: { type: Number, min: 0 },
    storySetsPublished: { type: Number, min: 0 },

    views: { type: Number, min: 0 },
    reach: { type: Number, min: 0 },
    accountsEngaged: { type: Number, min: 0 },
    profileVisits: { type: Number, min: 0 },
    websiteClicks: { type: Number, min: 0 },
    likes: { type: Number, min: 0 },
    comments: { type: Number, min: 0 },
    shares: { type: Number, min: 0 },
    saves: { type: Number, min: 0 },
    engagementRate: { type: Number, min: 0 },

    bestPerformingContent: { type: BestPerformingContentSchema },
    insightsScreenshots: [{ type: String }],
    staffObservations: { type: String, trim: true },
    performanceAnalysis: { type: String, trim: true },
    recommendations: { type: String, trim: true },

    createdBy: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    updatedBy: { type: Schema.Types.ObjectId, ref: 'User' },
    editHistory: [
      {
        editedBy: { type: Schema.Types.ObjectId, ref: 'User', required: true },
        editedAt: { type: Date, default: Date.now },
        summary: { type: String, required: true },
      },
    ],
  },
  { timestamps: true, collection: 'ClientGrowthRecords' }
);

ClientGrowthRecordSchema.index(
  { clientId: 1, reportingMonth: 1, reportingYear: 1 },
  { unique: true }
);

export const ClientGrowthRecord = mongoose.model<IClientGrowthRecord>(
  'ClientGrowthRecord',
  ClientGrowthRecordSchema
);
