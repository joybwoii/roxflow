import bcrypt from 'bcryptjs';
import { connectDatabase, disconnectDatabase } from '../config/db';
import { Client } from '../models/Client';
import { ClientGrowthRecord } from '../models/ClientGrowthRecord';
import { ClientServiceCycle } from '../models/ClientServiceCycle';
import { ContentCalendar } from '../models/ContentCalendar';
import { ContentItem } from '../models/ContentItem';
import { Invoice } from '../models/Invoice';
import { PerformanceReport } from '../models/PerformanceReport';
import { SpecialDay } from '../models/SpecialDay';
import { Ticket } from '../models/Ticket';
import { TicketMessage } from '../models/TicketMessage';
import { User } from '../models/User';

async function seed() {
  await connectDatabase();
  console.log('[ROXFLOW Seed] Connected to MongoDB');

  // Clear existing demo data if needed
  await Promise.all([
    User.deleteMany({}),
    Client.deleteMany({}),
    ClientServiceCycle.deleteMany({}),
    ContentCalendar.deleteMany({}),
    ContentItem.deleteMany({}),
    SpecialDay.deleteMany({}),
    PerformanceReport.deleteMany({}),
    ClientGrowthRecord.deleteMany({}),
    Ticket.deleteMany({}),
    TicketMessage.deleteMany({}),
    Invoice.deleteMany({}),
  ]);

  const adminPass = await bcrypt.hash('xflow202799#', 10);
  const staffPass = await bcrypt.hash('Staff@123', 10);
  const clientPass = await bcrypt.hash('Client@123', 10);

  const admin = await User.create({
    name: 'Userox Admin',
    email: 'adminxflow@gmail.com',
    passwordHash: adminPass,
    role: 'ADMIN',
    designation: 'Agency Director',
    phone: '+91 9876543210',
  });

  const staff = await User.create({
    name: 'Priya Nair',
    email: 'staff@userox.com',
    passwordHash: staffPass,
    role: 'STAFF',
    designation: 'Senior Social Media Strategist',
    phone: '+91 9876543211',
  });

  const now = new Date();
  const month = now.getMonth() + 1;
  const year = now.getFullYear();

  const client1 = await Client.create({
    clientCode: `CL-${year}-0001`,
    businessName: 'Aurora Botanicals',
    contactPerson: 'Neha Kapoor',
    email: 'client@aurorabotanicals.com',
    phone: '+91 9811122233',
    whatsappNumber: '+91 9811122233',
    businessCategory: 'Skincare & Wellness',
    description: 'Clean botanical skincare brand focused on organic facial oils and serums.',
    instagramUrl: 'https://instagram.com/aurorabotanicals',
    websiteUrl: 'https://aurorabotanicals.example.com',
    monthlyPackageName: 'Growth Retainer',
    monthlyDeliverableTarget: 12,
    monthlyServiceAmount: 35000,
    invoiceDate: 5,
    serviceCycleStartDate: new Date(year, month - 1, 1),
    serviceCycleEndDate: new Date(year, month, 0),
    assignedStaff: [staff._id],
    createdBy: admin._id,
  });

  const client1User = await User.create({
    name: 'Neha Kapoor',
    email: 'client@aurorabotanicals.com',
    passwordHash: clientPass,
    role: 'CLIENT',
    phone: '+91 9811122233',
    clientId: client1._id,
  });
  client1.userId = client1User._id;
  await client1.save();

  await ClientServiceCycle.create({
    clientId: client1._id,
    month,
    year,
    deliverableTarget: 12,
    serviceAmount: 35000,
    invoiceDate: new Date(year, month - 1, 5),
    cycleStartDate: new Date(year, month - 1, 1),
    cycleEndDate: new Date(year, month, 0),
  });

  const calendar = await ContentCalendar.create({
    clientId: client1._id,
    month,
    year,
    title: `Aurora Botanicals — ${month}/${year} Calendar`,
    status: 'PUBLISHED',
    createdBy: staff._id,
  });

  await SpecialDay.create({
    clientId: client1._id,
    title: 'Aurora Brand Anniversary',
    date: new Date(year, month - 1, 18),
    month,
    year,
    category: 'ANNIVERSARY',
    description: 'Special anniversary campaign post and story sequence.',
    createdBy: staff._id,
  });

  await ContentItem.create([
    {
      contentCode: `CNT-${year}-00001`,
      calendarId: calendar._id,
      clientId: client1._id,
      month,
      year,
      title: 'Vitamin C Serum Morning Routine',
      description: 'Short-form reel demonstrating morning skincare steps.',
      contentType: 'REEL',
      publishingDate: new Date(year, month - 1, 3),
      publishingTime: '18:00',
      caption: 'Glow naturally every morning with Aurora Botanicals.',
      hashtags: '#AuroraBotanicals #CleanSkincare',
      publishingStatus: 'POSTED',
      actualPublishedAt: new Date(year, month - 1, 3),
      publishedUrl: 'https://instagram.com/p/demo-reel-1',
      assignedStaff: staff._id,
      createdBy: staff._id,
    },
    {
      contentCode: `CNT-${year}-00002`,
      calendarId: calendar._id,
      clientId: client1._id,
      month,
      year,
      title: '5 Ingredients Your Skin Loves',
      description: 'Educational carousel breaking down botanical extracts.',
      contentType: 'CAROUSEL',
      publishingDate: new Date(year, month - 1, 8),
      publishingTime: '17:30',
      caption: 'Swipe to discover why cold-pressed oils matter.',
      publishingStatus: 'POSTED',
      actualPublishedAt: new Date(year, month - 1, 8),
      publishedUrl: 'https://instagram.com/p/demo-carousel-2',
      assignedStaff: staff._id,
      createdBy: staff._id,
    },
    {
      contentCode: `CNT-${year}-00003`,
      calendarId: calendar._id,
      clientId: client1._id,
      month,
      year,
      title: 'Hydration Mist Product Spotlight',
      description: 'Clean studio flatlay static post.',
      contentType: 'STATIC',
      publishingDate: new Date(year, month - 1, 20),
      publishingTime: '19:00',
      caption: 'Instant hydration on the go.',
      publishingStatus: 'NOT_POSTED',
      assignedStaff: staff._id,
      createdBy: staff._id,
    },
  ]);

  await PerformanceReport.create({
    clientId: client1._id,
    month,
    year,
    status: 'PUBLISHED',
    dataSource: 'MANUAL',
    accountPerformance: {
      totalViews: 48200,
      totalReach: 31500,
      totalInteractions: 3420,
      totalFollowers: 12450,
      followersGained: 620,
      followersLost: 45,
      profileVisits: 1890,
      websiteLinkTaps: 410,
    },
    engagement: {
      likes: 2650,
      comments: 210,
      shares: 320,
      saves: 240,
      engagementRate: 4.8,
    },
    contentPerformance: {
      totalReels: 6,
      totalCarouselPosts: 4,
      totalStaticPosts: 2,
      topPerformingContent: 'Vitamin C Serum Morning Routine',
      bestPerformingReel: 'Vitamin C Serum Morning Routine',
      bestPerformingPost: '5 Ingredients Your Skin Loves',
    },
    observations: {
      whatPerformedWell: 'Educational reels and ingredient carousels drove highest saves.',
      whatNeedsImprovement: 'Story poll engagement can be improved with interactive Q&A.',
      recommendations: 'Increase behind-the-scenes formulation reels next month.',
    },
    screenshots: [],
    createdBy: staff._id,
    reviewedBy: admin._id,
    publishedAt: new Date(),
  });

  await Invoice.create({
    clientId: client1._id,
    invoiceNumber: `INV-${year}-001`,
    billingMonth: month,
    billingYear: year,
    invoiceDate: new Date(year, month - 1, 5),
    dueDate: new Date(year, month - 1, 12),
    amount: 35000,
    paymentStatus: 'PAID',
    uploadedBy: staff._id,
  });

  const ticket = await Ticket.create({
    ticketNumber: `ROX-${year}-0001`,
    clientId: client1._id,
    createdBy: client1User._id,
    assignedStaff: staff._id,
    subject: 'Update caption on Hydration Mist post',
    category: 'CONTENT_CORRECTION',
    description: 'Could we mention our new 100ml travel bottle in the caption?',
    priority: 'MEDIUM',
    status: 'IN_PROGRESS',
  });

  await TicketMessage.create([
    {
      ticketId: ticket._id,
      clientId: client1._id,
      senderId: client1User._id,
      message: 'Could we mention our new 100ml travel bottle in the caption?',
      isInternalNote: false,
    },
    {
      ticketId: ticket._id,
      clientId: client1._id,
      senderId: staff._id,
      message: 'Internal note: Confirm 100ml SKU pricing before updating.',
      isInternalNote: true,
    },
    {
      ticketId: ticket._id,
      clientId: client1._id,
      senderId: staff._id,
      message: 'Sure Neha! We are updating the caption and will share the revised draft shortly.',
      isInternalNote: false,
    },
  ]);

  // Seed 2 months of ClientGrowthRecords
  const prevMonth = month === 1 ? 12 : month - 1;
  const prevYear = month === 1 ? year - 1 : year;
  await ClientGrowthRecord.create([
    {
      clientId: client1._id,
      reportingMonth: prevMonth,
      reportingYear: prevYear,
      instagramUsername: 'aurorabotanicals',
      status: 'SAVED',
      followers: 11800,
      followersGained: 480,
      followersLost: 50,
      netFollowerGrowth: 430,
      postsPublished: 12,
      reelsPublished: 5,
      carouselsPublished: 4,
      staticPostsPublished: 3,
      storySetsPublished: 10,
      views: 39400,
      reach: 26800,
      accountsEngaged: 2890,
      profileVisits: 1520,
      websiteClicks: 310,
      likes: 2150,
      comments: 170,
      shares: 240,
      saves: 330,
      engagementRate: 4.3,
      bestPerformingContent: {
        title: 'Night Repair Oil Ritual',
        format: 'REEL',
        url: 'https://instagram.com/p/aurora-prev-1',
        views: 12400,
        reach: 9100,
        likes: 820,
        saves: 190,
      },
      staffObservations: 'Internal: Skincare routine reels outperformed static product shots.',
      recommendations: 'Increase ingredient education carousels.',
      createdBy: staff._id,
    },
    {
      clientId: client1._id,
      reportingMonth: month,
      reportingYear: year,
      instagramUsername: 'aurorabotanicals',
      status: 'SAVED',
      followers: 12450,
      followersGained: 695,
      followersLost: 45,
      netFollowerGrowth: 650,
      postsPublished: 12,
      reelsPublished: 6,
      carouselsPublished: 4,
      staticPostsPublished: 2,
      storySetsPublished: 12,
      views: 48200,
      reach: 31500,
      accountsEngaged: 3420,
      profileVisits: 1890,
      websiteClicks: 410,
      likes: 2650,
      comments: 210,
      shares: 320,
      saves: 240,
      engagementRate: 4.8,
      bestPerformingContent: {
        title: 'Vitamin C Serum Morning Routine',
        format: 'REEL',
        url: 'https://instagram.com/p/demo-reel-1',
        views: 18200,
        reach: 13400,
        likes: 1120,
        saves: 280,
      },
      staffObservations: 'Internal: Strong organic saves on morning routine reel.',
      recommendations: 'Test 2 founder-led reels next month.',
      createdBy: staff._id,
    },
  ]);

  console.log('[ROXFLOW Seed] Seeded Admin, Staff, Client, Calendar, Report, Growth Records, Invoice, and Ticket.');
  console.log('Demo Logins:');
  console.log('  Admin : admin@userox.com / Admin@123');
  console.log('  Staff : staff@userox.com / Staff@123');
  console.log('  Client: client@aurorabotanicals.com / Client@123');

  await disconnectDatabase();
}

seed().catch((err) => {
  console.error('[ROXFLOW Seed] Error:', err);
  process.exit(1);
});
