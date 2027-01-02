export type UserRole = 'ADMIN' | 'STAFF' | 'CLIENT';

export interface AuthUser {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  clientId?: string;
  phone?: string;
  designation?: string;
}

export interface StaffMember {
  _id: string;
  name: string;
  email: string;
  role: 'ADMIN' | 'STAFF';
  phone?: string;
  designation?: string;
  isActive: boolean;
  lastLoginAt?: string;
  createdAt: string;
}

export interface ClientRecord {
  _id: string;
  clientCode: string;
  businessName: string;
  contactPerson: string;
  email: string;
  phone: string;
  whatsappNumber?: string;
  businessCategory: string;
  description?: string;
  instagramUrl?: string;
  websiteUrl?: string;
  accountStatus: 'ACTIVE' | 'INACTIVE';
  monthlyPackageName: string;
  monthlyDeliverableTarget: number;
  monthlyServiceAmount: number;
  invoiceDate: number;
  serviceCycleStartDate: string;
  serviceCycleEndDate: string;
  assignedStaff: Array<{ _id: string; name: string; email: string; designation?: string }>;
  createdAt: string;
}

export interface ClientMonthlyMetrics {
  clientId: string;
  clientName: string;
  clientCode: string;
  month: number;
  year: number;
  totalDeliverables: number;
  totalPlanned: number;
  postedCount: number;
  pendingCount: number;
  completionPercentage: number;
  invoiceDate: string | null;
  invoiceAmount: number;
  invoicePaymentStatus: 'PAID' | 'PENDING' | 'OVERDUE' | 'PARTIALLY_PAID';
}

export type ContentType = 'REEL' | 'CAROUSEL' | 'STATIC' | 'STORY' | 'OTHER';
export type PublishingStatus = 'NOT_POSTED' | 'POSTED';

export interface ContentItem {
  _id: string;
  contentCode: string;
  calendarId: string;
  clientId: string;
  month: number;
  year: number;
  title: string;
  description?: string;
  contentType: ContentType;
  publishingDate: string;
  publishingTime?: string;
  caption?: string;
  hashtags?: string;
  creativeDirection?: string;
  referenceImageUrl?: string;
  finalCreativeUrl?: string;
  assignedStaff?: { _id: string; name: string; email: string };
  productionStatus: 'PLANNED' | 'IN_PRODUCTION' | 'READY';
  publishingStatus: PublishingStatus;
  actualPublishedAt?: string;
  publishedUrl?: string;
  notes?: string;
}

export type SpecialDayRegion = 'KERALA' | 'KARNATAKA' | 'TAMIL_NADU' | 'INDIA';

export interface SpecialDay {
  _id: string;
  clientId?: string;
  title: string;
  date: string;
  month: number;
  year: number;
  category: string;
  region?: SpecialDayRegion;
  isPreset?: boolean;
  description?: string;
}

export interface FeedPlanItem {
  itemId: string;
  title: string;
  contentType: ContentType;
  thumbnailUrl: string;
  caption?: string;
  plannedDate?: string;
  order: number;
}

export interface PerformanceReport {
  _id: string;
  clientId: { _id: string; businessName: string; clientCode: string } | string;
  month: number;
  year: number;
  status: 'DRAFT' | 'SUBMITTED' | 'APPROVED' | 'PUBLISHED';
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
  publishedAt?: string;
  createdAt: string;
}

export interface TicketRecord {
  _id: string;
  ticketNumber: string;
  clientId: { _id: string; businessName: string; clientCode: string };
  assignedStaff?: { _id: string; name: string; email: string };
  createdBy: { _id: string; name: string; email: string; role: UserRole };
  subject: string;
  category: string;
  description: string;
  priority: 'LOW' | 'MEDIUM' | 'HIGH' | 'URGENT';
  status: 'OPEN' | 'IN_PROGRESS' | 'WAITING_FOR_CLIENT' | 'RESOLVED' | 'CLOSED';
  attachmentUrl?: string;
  isUnread?: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface TicketMessageRecord {
  _id: string;
  ticketId: string;
  senderId: { _id: string; name: string; email: string; role: UserRole };
  message: string;
  isInternalNote: boolean;
  attachmentUrl?: string;
  isUnread?: boolean;
  createdAt: string;
}

export interface InvoicePaymentRecord {
  paymentId: string;
  amount: number;
  paidAt: string;
  method: 'BANK_TRANSFER' | 'UPI' | 'CARD' | 'CASH' | 'OTHER';
  reference?: string;
  notes?: string;
}

export interface InvoiceRecord {
  _id: string;
  clientId: { _id: string; businessName: string; clientCode: string };
  invoiceNumber: string;
  billingMonth: number;
  billingYear: number;
  invoiceDate: string;
  dueDate: string;
  taxableAmount?: number;
  gstRate?: number;
  gstAmount?: number;
  amount: number;
  paidAmount?: number;
  outstandingBalance?: number;
  payments?: InvoicePaymentRecord[];
  paymentStatus: 'PAID' | 'PENDING' | 'OVERDUE' | 'PARTIALLY_PAID';
  pdfUrl?: string;
  notes?: string;
}

export interface NotificationRecord {
  _id: string;
  type: string;
  title: string;
  message: string;
  link?: string;
  isRead: boolean;
  createdAt: string;
}

export interface MetricDelta {
  current: number | null;
  previous: number | null;
  delta: number | null;
  percent: number | null;
  direction: 'up' | 'down' | 'neutral' | 'unavailable';
}

export interface GrowthComparison {
  hasPrevious: boolean;
  previousPeriod: { month: number; year: number } | null;
  followers: MetricDelta;
  views: MetricDelta;
  reach: MetricDelta;
  profileVisits: MetricDelta;
  accountsEngaged: MetricDelta;
  websiteClicks: MetricDelta;
  topContentChanged: boolean;
  previousTopContent: string | null;
  currentTopContent: string | null;
}

export interface ClientGrowthRecord {
  _id: string;
  clientId: string;
  reportingMonth: number;
  reportingYear: number;
  recordDate: string;
  instagramUsername: string;
  status: 'DRAFT' | 'SAVED';
  followers?: number;
  followersGained?: number;
  followersLost?: number;
  netFollowerGrowth?: number;
  postsPublished?: number;
  reelsPublished?: number;
  carouselsPublished?: number;
  staticPostsPublished?: number;
  storySetsPublished?: number;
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
  bestPerformingContent?: {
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
  };
  insightsScreenshots: string[];
  staffObservations?: string;
  performanceAnalysis?: string;
  recommendations?: string;
  createdBy?: { _id: string; name: string; email: string };
  updatedBy?: { _id: string; name: string; email: string };
  editHistory?: Array<{
    editedBy?: { _id: string; name: string };
    editedAt: string;
    summary: string;
  }>;
  createdAt: string;
  updatedAt: string;
}

