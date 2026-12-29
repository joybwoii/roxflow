import bcrypt from 'bcryptjs';
import { MongoMemoryServer } from 'mongodb-memory-server';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createApp } from '../app';
import { connectDatabase, disconnectDatabase } from '../config/db';
import { User } from '../models/User';

let mongoServer: MongoMemoryServer;
const app = createApp();

let adminToken = '';
let staffToken = '';
let staffId = '';
let clientAToken = '';
let clientAId = '';
let clientBToken = '';
let clientBId = '';

const contentItemIds: string[] = [];
let reportId = '';
let ticketId = '';
let invoiceId = '';

describe('ROXFLOW End-to-End Acceptance Suite (TEST 1 – TEST 18)', () => {
  beforeAll(async () => {
    mongoServer = await MongoMemoryServer.create();
    await connectDatabase(mongoServer.getUri());

    const adminPass = await bcrypt.hash('Admin@123', 10);
    const staffPass = await bcrypt.hash('Staff@123', 10);

    await User.create({
      name: 'Admin User',
      email: 'admin@userox.com',
      passwordHash: adminPass,
      role: 'ADMIN',
    });

    const staffUser = await User.create({
      name: 'Staff User',
      email: 'staff@userox.com',
      passwordHash: staffPass,
      role: 'STAFF',
    });
    staffId = staffUser._id.toString();

    const adminLogin = await request(app)
      .post('/api/auth/login')
      .send({ email: 'admin@userox.com', password: 'Admin@123' });
    adminToken = adminLogin.body.token;

    const staffLogin = await request(app)
      .post('/api/auth/login')
      .send({ email: 'staff@userox.com', password: 'Staff@123' });
    staffToken = staffLogin.body.token;
  });

  afterAll(async () => {
    await disconnectDatabase();
    await mongoServer.stop();
  });

  it('TEST 1: Admin creates two clients and configures monthly deliverables', async () => {
    const resA = await request(app)
      .post('/api/clients')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        businessName: 'Alpha Wellness',
        contactPerson: 'Alice',
        email: 'alice@alphawellness.com',
        phone: '9999990001',
        businessCategory: 'Wellness',
        monthlyPackageName: 'Pro',
        monthlyDeliverableTarget: 12,
        monthlyServiceAmount: 30000,
        invoiceDate: 5,
        serviceCycleStartDate: '2026-11-01',
        serviceCycleEndDate: '2026-11-30',
        assignedStaff: [staffId],
        portalPassword: 'ClientA@123',
      });
    expect(resA.status).toBe(201);
    expect(resA.body.client.clientCode).toMatch(/^CL-/);
    clientAId = resA.body.client._id;

    const resB = await request(app)
      .post('/api/clients')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        businessName: 'Beta Coffee',
        contactPerson: 'Bob',
        email: 'bob@betacoffee.com',
        phone: '9999990002',
        businessCategory: 'F&B',
        monthlyPackageName: 'Starter',
        monthlyDeliverableTarget: 8,
        monthlyServiceAmount: 15000,
        invoiceDate: 10,
        serviceCycleStartDate: '2026-11-01',
        serviceCycleEndDate: '2026-11-30',
        portalPassword: 'ClientB@123',
      });
    expect(resB.status).toBe(201);
    clientBId = resB.body.client._id;

    const loginA = await request(app)
      .post('/api/auth/login')
      .send({ email: 'alice@alphawellness.com', password: 'ClientA@123' });
    clientAToken = loginA.body.token;

    const loginB = await request(app)
      .post('/api/auth/login')
      .send({ email: 'bob@betacoffee.com', password: 'ClientB@123' });
    clientBToken = loginB.body.token;
  });

  it('TEST 2 & 3: Staff creates monthly content calendar and adds 4 content entries', async () => {
    const calRes = await request(app)
      .post('/api/calendars')
      .set('Authorization', `Bearer ${staffToken}`)
      .send({
        clientId: clientAId,
        month: 11,
        year: 2026,
        title: 'November 2026 Calendar',
        status: 'PUBLISHED',
      });
    expect(calRes.status).toBe(201);

    const types = ['REEL', 'REEL', 'CAROUSEL', 'STATIC'] as const;
    for (let i = 0; i < 4; i++) {
      const itemRes = await request(app)
        .post('/api/calendars/items')
        .set('Authorization', `Bearer ${staffToken}`)
        .send({
          clientId: clientAId,
          month: 11,
          year: 2026,
          title: `Content Post ${i + 1}`,
          contentType: types[i],
          publishingDate: `2026-11-0${i + 2}`,
          caption: `Caption for post ${i + 1}`,
          referenceImageUrl: '/api/files/creatives/ref.png',
        });
      expect(itemRes.status).toBe(201);
      contentItemIds.push(itemRes.body.item._id);
    }
  });

  it('TEST 4 & 5: Staff marks 3 items as POSTED; Client sees updated metrics (3/12 = 25%)', async () => {
    for (let i = 0; i < 3; i++) {
      const res = await request(app)
        .patch(`/api/calendars/items/${contentItemIds[i]}/status`)
        .set('Authorization', `Bearer ${staffToken}`)
        .send({
          publishingStatus: 'POSTED',
          publishedUrl: `https://instagram.com/p/post-${i + 1}`,
        });
      expect(res.status).toBe(200);
    }

    const metricsRes = await request(app)
      .get(`/api/clients/${clientAId}/metrics?month=11&year=2026`)
      .set('Authorization', `Bearer ${clientAToken}`);

    expect(metricsRes.status).toBe(200);
    expect(metricsRes.body.metrics.totalDeliverables).toBe(12);
    expect(metricsRes.body.metrics.postedCount).toBe(3);
    expect(metricsRes.body.metrics.pendingCount).toBe(9);
    expect(metricsRes.body.metrics.completionPercentage).toBe(25);
  });

  it('TEST 6: Client filters calendar by month and content type', async () => {
    const res = await request(app)
      .get(`/api/calendars/${clientAId}/2026/11?contentType=REEL`)
      .set('Authorization', `Bearer ${clientAToken}`);

    expect(res.status).toBe(200);
    expect(res.body.items.length).toBe(2);
    expect(res.body.items.every((i: any) => i.contentType === 'REEL')).toBe(true);
  });

  it('TEST 7 & 8: Staff creates performance report, Admin publishes it, Client downloads PDF', async () => {
    const createRes = await request(app)
      .post('/api/reports')
      .set('Authorization', `Bearer ${staffToken}`)
      .send({
        clientId: clientAId,
        month: 11,
        year: 2026,
        status: 'SUBMITTED',
        accountPerformance: {
          totalViews: 20000,
          totalReach: 14000,
          totalInteractions: 1500,
          totalFollowers: 5400,
          followersGained: 300,
          followersLost: 20,
          profileVisits: 800,
          websiteLinkTaps: 120,
        },
        engagement: { likes: 1100, comments: 100, shares: 150, saves: 150 },
        contentPerformance: { totalReels: 2, totalCarouselPosts: 1, totalStaticPosts: 1 },
        observations: { whatPerformedWell: 'Reels performed strongly.' },
      });
    expect(createRes.status).toBe(201);
    reportId = createRes.body.report._id;

    // Client cannot see unpublished report
    const preClientList = await request(app)
      .get('/api/reports')
      .set('Authorization', `Bearer ${clientAToken}`);
    expect(preClientList.body.reports.length).toBe(0);

    // Admin publishes
    const pubRes = await request(app)
      .patch(`/api/reports/${reportId}/status`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ status: 'PUBLISHED' });
    expect(pubRes.status).toBe(200);

    // Client downloads PDF
    const pdfRes = await request(app)
      .get(`/api/reports/${reportId}/pdf`)
      .set('Authorization', `Bearer ${clientAToken}`);
    expect(pdfRes.status).toBe(200);
    expect(pdfRes.headers['content-type']).toContain('application/pdf');
  });

  it('TEST 9: Client downloads monthly content calendar PDF', async () => {
    const pdfRes = await request(app)
      .get(`/api/calendars/${clientAId}/2026/11/pdf`)
      .set('Authorization', `Bearer ${clientAToken}`);
    expect(pdfRes.status).toBe(200);
    expect(pdfRes.headers['content-type']).toContain('application/pdf');
  });

  it('TEST 10–13: Client raises ticket, appears in Staff/Admin inbox, Staff replies & adds internal note, Client sees reply but NOT internal note', async () => {
    const createRes = await request(app)
      .post('/api/tickets')
      .set('Authorization', `Bearer ${clientAToken}`)
      .send({
        subject: 'Need logo larger on Carousel',
        category: 'DESIGN_CHANGES',
        description: 'Please increase logo size by 15%.',
        priority: 'HIGH',
      });
    expect(createRes.status).toBe(201);
    expect(createRes.body.ticket.ticketNumber).toMatch(/^ROX-/);
    ticketId = createRes.body.ticket._id;

    // Staff & Admin see it
    const staffInbox = await request(app)
      .get('/api/tickets')
      .set('Authorization', `Bearer ${staffToken}`);
    expect(staffInbox.body.tickets.some((t: any) => t._id === ticketId)).toBe(true);

    // Staff adds internal note + public reply + updates status
    await request(app)
      .post(`/api/tickets/${ticketId}/messages`)
      .set('Authorization', `Bearer ${staffToken}`)
      .send({ message: 'SECRET INTERNAL NOTE', isInternalNote: true });

    await request(app)
      .post(`/api/tickets/${ticketId}/messages`)
      .set('Authorization', `Bearer ${staffToken}`)
      .send({ message: 'Updated design is in progress!', isInternalNote: false });

    await request(app)
      .patch(`/api/tickets/${ticketId}`)
      .set('Authorization', `Bearer ${staffToken}`)
      .send({ status: 'IN_PROGRESS' });

    // Client fetches ticket details
    const clientView = await request(app)
      .get(`/api/tickets/${ticketId}`)
      .set('Authorization', `Bearer ${clientAToken}`);
    expect(clientView.status).toBe(200);
    expect(clientView.body.ticket.status).toBe('IN_PROGRESS');
    const messages = clientView.body.messages;
    expect(messages.some((m: any) => m.message === 'Updated design is in progress!')).toBe(true);
    expect(messages.some((m: any) => m.message === 'SECRET INTERNAL NOTE')).toBe(false);
  });

  it('TEST 14 & 15: Admin uploads invoice and Client can view it', async () => {
    const invRes = await request(app)
      .post('/api/invoices')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        clientId: clientAId,
        invoiceNumber: 'INV-2026-101',
        billingMonth: 11,
        billingYear: 2026,
        invoiceDate: '2026-11-05',
        dueDate: '2026-11-12',
        amount: 30000,
        paymentStatus: 'PENDING',
      });
    expect(invRes.status).toBe(201);
    invoiceId = invRes.body.invoice._id;

    const clientInv = await request(app)
      .get('/api/invoices')
      .set('Authorization', `Bearer ${clientAToken}`);
    expect(clientInv.status).toBe(200);
    expect(clientInv.body.invoices.some((i: any) => i._id === invoiceId)).toBe(true);
  });

  it('TEST 16: Admin can view all clients, staff, reports, and tickets', async () => {
    const overview = await request(app)
      .get('/api/clients/overview/summary?month=11&year=2026')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(overview.status).toBe(200);
    expect(overview.body.clients.length).toBe(2);
  });

  it('TEST 17: Client isolation — Client B cannot access Client A data', async () => {
    const metricsAttempt = await request(app)
      .get(`/api/clients/${clientAId}/metrics`)
      .set('Authorization', `Bearer ${clientBToken}`);
    expect(metricsAttempt.status).toBe(403);

    const calendarAttempt = await request(app)
      .get(`/api/calendars/${clientAId}/2026/11`)
      .set('Authorization', `Bearer ${clientBToken}`);
    expect(calendarAttempt.status).toBe(403);

    const invoiceAttempt = await request(app)
      .get(`/api/invoices/${invoiceId}`)
      .set('Authorization', `Bearer ${clientBToken}`);
    expect(invoiceAttempt.status).toBe(403);
  });

  it('TEST 18: Previous months records remain available when a new month starts', async () => {
    const decRes = await request(app)
      .get(`/api/clients/${clientAId}/metrics?month=12&year=2026`)
      .set('Authorization', `Bearer ${clientAToken}`);
    expect(decRes.status).toBe(200);
    expect(decRes.body.metrics.postedCount).toBe(0);

    const novRes = await request(app)
      .get(`/api/clients/${clientAId}/metrics?month=11&year=2026`)
      .set('Authorization', `Bearer ${clientAToken}`);
    expect(novRes.status).toBe(200);
    expect(novRes.body.metrics.postedCount).toBe(3);
  });

  it('GROWTH RECORDS: Monthly creation, automatic comparison, no overwrite, audit edit, and client isolation', async () => {
    // 1. Create Oct 2026 record
    const octRes = await request(app)
      .post('/api/growth-records')
      .set('Authorization', `Bearer ${staffToken}`)
      .send({
        clientId: clientAId,
        reportingMonth: 10,
        reportingYear: 2026,
        instagramUsername: 'alphawellness',
        followers: 10000,
        views: 50000,
        reach: 30000,
        profileVisits: 2000,
        staffObservations: 'SECRET STAFF OBSERVATION',
        recommendations: 'SECRET STAFF RECOMMENDATION',
      });
    expect(octRes.status).toBe(201);

    // 2. Create Nov 2026 record and verify automatic comparison
    const novRes = await request(app)
      .post('/api/growth-records')
      .set('Authorization', `Bearer ${staffToken}`)
      .send({
        clientId: clientAId,
        reportingMonth: 11,
        reportingYear: 2026,
        instagramUsername: 'alphawellness',
        followers: 11000,
        views: 60000,
        reach: 36000,
        profileVisits: 2500,
        staffObservations: 'INTERNAL NOV NOTE',
      });
    expect(novRes.status).toBe(201);
    expect(novRes.body.comparison.hasPrevious).toBe(true);
    expect(novRes.body.comparison.followers.delta).toBe(1000);
    expect(novRes.body.comparison.followers.percent).toBe(10);
    expect(novRes.body.comparison.views.delta).toBe(10000);

    // 3. Never overwrite existing month via POST
    const dupRes = await request(app)
      .post('/api/growth-records')
      .set('Authorization', `Bearer ${staffToken}`)
      .send({
        clientId: clientAId,
        reportingMonth: 11,
        reportingYear: 2026,
        instagramUsername: 'alphawellness',
        followers: 11500,
      });
    expect(dupRes.status).toBe(409);

    // 4. Authorized edit appends to editHistory
    const editRes = await request(app)
      .patch(`/api/growth-records/${novRes.body.record._id}`)
      .set('Authorization', `Bearer ${staffToken}`)
      .send({ profileVisits: 2600, editSummary: 'Corrected profile visits' });
    expect(editRes.status).toBe(200);
    expect(editRes.body.record.editHistory.length).toBe(1);

    // 5. Client is blocked by default from Growth Records
    const blockedDirect = await request(app)
      .get(`/api/growth-records?clientId=${clientAId}`)
      .set('Authorization', `Bearer ${clientAToken}`);
    expect(blockedDirect.status).toBe(403);

    const blockedSummary = await request(app)
      .get(`/api/growth-records/client-summary/${clientAId}`)
      .set('Authorization', `Bearer ${clientAToken}`);
    expect(blockedSummary.status).toBe(403);

    // 6. Admin enables client summary visibility -> client sees metrics WITHOUT internal observations
    await request(app)
      .patch(`/api/clients/${clientAId}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ showGrowthSummaryToClient: true });

    const allowedSummary = await request(app)
      .get(`/api/growth-records/client-summary/${clientAId}`)
      .set('Authorization', `Bearer ${clientAToken}`);
    expect(allowedSummary.status).toBe(200);
    expect(allowedSummary.body.latest.followers).toBe(11000);
    expect(allowedSummary.body.latest.staffObservations).toBeUndefined();
    expect(allowedSummary.body.latest.recommendations).toBeUndefined();

    // 7. Admin overview lists missing records for Dec 2026
    const adminOverview = await request(app)
      .get('/api/growth-records/admin/overview?month=12&year=2026')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(adminOverview.status).toBe(200);
    expect(adminOverview.body.missingRecords.length).toBeGreaterThanOrEqual(1);

    // 8. Missing growth metrics never produce misleading 0%
    const partialRes = await request(app)
      .post('/api/growth-records')
      .set('Authorization', `Bearer ${staffToken}`)
      .send({
        clientId: clientAId,
        reportingMonth: 12,
        reportingYear: 2026,
        instagramUsername: 'alphawellness',
        followers: 11200,
      });
    expect(partialRes.status).toBe(201);
    expect(partialRes.body.comparison.views.direction).toBe('unavailable');
    expect(partialRes.body.comparison.views.percent).toBeNull();
  });

  it('SECURITY & RBAC: Staff restrictions, invitation flow, assignments, lockout, session revocation & deactivation', async () => {
    // Staff cannot create users or clients
    const staffCreateUser = await request(app)
      .post('/api/users/staff')
      .set('Authorization', `Bearer ${staffToken}`)
      .send({ name: 'Rogue', email: 'rogue@userox.com', password: 'Password123' });
    expect(staffCreateUser.status).toBe(403);

    const staffCreateClient = await request(app)
      .post('/api/clients')
      .set('Authorization', `Bearer ${staffToken}`)
      .send({
        businessName: 'Unauthorized Client',
        contactPerson: 'Test',
        email: 'unauth@test.com',
        phone: '9999999999',
        businessCategory: 'Tech',
        monthlyPackageName: 'Starter',
        monthlyDeliverableTarget: 4,
        monthlyServiceAmount: 10000,
        invoiceDate: 1,
        serviceCycleStartDate: '2026-11-01',
        serviceCycleEndDate: '2026-11-30',
      });
    expect(staffCreateClient.status).toBe(403);

    // Staff cannot access unassigned Client B
    const unassignedAttempt = await request(app)
      .get(`/api/clients/${clientBId}`)
      .set('Authorization', `Bearer ${staffToken}`);
    expect(unassignedAttempt.status).toBe(403);

    // Admin creates Staff 2 via invitation (no explicit password)
    const inviteRes = await request(app)
      .post('/api/users/staff')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        name: 'Invited Staff',
        email: 'invited@userox.com',
        designation: 'Content Designer',
        department: 'Creative',
      });
    expect(inviteRes.status).toBe(201);
    expect(inviteRes.body.invitationUrl).toContain('token=');
    const rawInviteToken = new URL(inviteRes.body.invitationUrl).searchParams.get('token');

    // Accept invitation & set password
    const acceptRes = await request(app)
      .post('/api/auth/accept-invitation')
      .send({ token: rawInviteToken, password: 'MyNewPassword@1' });
    expect(acceptRes.status).toBe(200);

    // Login with newly activated account
    const login2 = await request(app)
      .post('/api/auth/login')
      .send({ email: 'invited@userox.com', password: 'MyNewPassword@1' });
    expect(login2.status).toBe(200);
    const staff2Token = login2.body.token;
    const staff2Id = login2.body.user.id;

    // Admin assigns Staff 2 to Client B -> immediate access granted
    const assignRes = await request(app)
      .put(`/api/clients/${clientBId}/assignments`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        assignments: [{ staffId: staff2Id, roleTitle: 'Primary Account Manager', isPrimary: true }],
      });
    expect(assignRes.status).toBe(200);

    const assignedAccess = await request(app)
      .get(`/api/clients/${clientBId}`)
      .set('Authorization', `Bearer ${staff2Token}`);
    expect(assignedAccess.status).toBe(200);

    // Admin removes assignment -> immediate 403
    await request(app)
      .put(`/api/clients/${clientBId}/assignments`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ assignments: [] });

    const revokedAccess = await request(app)
      .get(`/api/clients/${clientBId}`)
      .set('Authorization', `Bearer ${staff2Token}`);
    expect(revokedAccess.status).toBe(403);

    // Session revocation invalidates token
    await request(app)
      .post('/api/auth/revoke-sessions')
      .set('Authorization', `Bearer ${staff2Token}`);
    const afterRevoke = await request(app)
      .get('/api/auth/me')
      .set('Authorization', `Bearer ${staff2Token}`);
    expect(afterRevoke.status).toBe(401);

    // Deactivated user cannot log in or access protected routes
    await request(app)
      .patch(`/api/users/staff/${staff2Id}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ isActive: false });
    const deactivatedLogin = await request(app)
      .post('/api/auth/login')
      .send({ email: 'invited@userox.com', password: 'MyNewPassword@1' });
    expect(deactivatedLogin.status).toBe(401);

    // Account lockout after 5 failed attempts
    for (let i = 0; i < 5; i++) {
      await request(app)
        .post('/api/auth/login')
        .send({ email: 'staff@userox.com', password: 'WrongPassword!' });
    }
    const lockedRes = await request(app)
      .post('/api/auth/login')
      .send({ email: 'staff@userox.com', password: 'Staff@123' });
    expect(lockedRes.status).toBe(429);
  });

  it('DOCUMENT SHARING: WhatsApp Click-to-Chat, signed PDF download, Email failure logging & Admin settings RBAC', async () => {
    // Admin prepares WhatsApp Click-to-Chat for Client A's Nov 2026 Content Calendar
    const waRes = await request(app)
      .post('/api/sharing/whatsapp')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        clientId: clientAId,
        documentType: 'CONTENT_CALENDAR',
        month: 11,
        year: 2026,
      });
    expect(waRes.status).toBe(200);
    expect(waRes.body.method).toBe('WHATSAPP_CLICK_TO_CHAT');
    expect(waRes.body.waUrl).toContain('https://wa.me/');
    expect(waRes.body.log.deliveryStatus).toBe('PREPARED');

    // Signed download URL works and returns a real PDF
    const token = new URL(waRes.body.secureDownloadUrl).searchParams.get('token');
    const dlRes = await request(app).get(`/api/sharing/download?token=${token}`);
    expect(dlRes.status).toBe(200);
    expect(dlRes.headers['content-type']).toContain('application/pdf');

    // Tampered token is rejected
    const badDl = await request(app).get('/api/sharing/download?token=tampered-token');
    expect(badDl.status).toBe(401);

    // Email share without provider configured fails honestly & logs FAILED
    const emailRes = await request(app)
      .post('/api/sharing/email')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        clientId: clientAId,
        documentType: 'PERFORMANCE_REPORT',
        month: 11,
        year: 2026,
        reportId,
      });
    expect(emailRes.status).toBe(400);
    expect(emailRes.body.log.deliveryStatus).toBe('FAILED');

    // Sharing history contains both records
    const histRes = await request(app)
      .get('/api/sharing/history')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(histRes.status).toBe(200);
    expect(histRes.body.logs.length).toBe(2);

    // Client cannot call sharing or history endpoints
    const clientShareAttempt = await request(app)
      .post('/api/sharing/whatsapp')
      .set('Authorization', `Bearer ${clientAToken}`)
      .send({ clientId: clientAId, documentType: 'CONTENT_CALENDAR', month: 11, year: 2026 });
    expect(clientShareAttempt.status).toBe(403);

    // Admin can save integration settings; secrets are never returned in GET
    const putSettings = await request(app)
      .put('/api/sharing/settings')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        email: { provider: 'resend', resendApiKey: 're_test_secret_key', senderEmail: 'hello@userox.com' },
        whatsapp: { enabled: false, phoneNumberId: '123456789' },
      });
    expect(putSettings.status).toBe(200);

    const getSettings = await request(app)
      .get('/api/sharing/settings')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(getSettings.status).toBe(200);
    expect(getSettings.body.settings.email.hasResendApiKey).toBe(true);
    expect(getSettings.body.settings.email.resendApiKey).toBeUndefined();
  });

  it('STRICT CLIENT DATA PERMISSIONS: Staff DTO excludes commercial/financial fields and rejects edits with 403', async () => {
    // 1. Staff GET /api/clients excludes commercial & private contact fields
    const listRes = await request(app)
      .get('/api/clients')
      .set('Authorization', `Bearer ${staffToken}`);
    expect(listRes.status).toBe(200);
    const staffClient = listRes.body.clients.find((c: any) => c._id === clientAId);
    expect(staffClient.businessName).toBe('Alpha Wellness');
    expect(staffClient.monthlyDeliverableTarget).toBe(12);
    expect(staffClient.monthlyPackageName).toBeUndefined();
    expect(staffClient.monthlyServiceAmount).toBeUndefined();
    expect(staffClient.invoiceDate).toBeUndefined();
    expect(staffClient.serviceCycleStartDate).toBeUndefined();
    expect(staffClient.serviceCycleEndDate).toBeUndefined();
    expect(staffClient.email).toBeUndefined();
    expect(staffClient.phone).toBeUndefined();
    expect(staffClient.whatsappNumber).toBeUndefined();

    // 2. Staff GET /api/clients/:id excludes commercial & private contact fields
    const detailRes = await request(app)
      .get(`/api/clients/${clientAId}`)
      .set('Authorization', `Bearer ${staffToken}`);
    expect(detailRes.status).toBe(200);
    expect(detailRes.body.client.monthlyPackageName).toBeUndefined();
    expect(detailRes.body.client.monthlyServiceAmount).toBeUndefined();
    expect(detailRes.body.client.email).toBeUndefined();

    // 3. Staff GET /api/clients/:id/metrics excludes invoiceAmount, invoiceDate, invoicePaymentStatus
    const metricsRes = await request(app)
      .get(`/api/clients/${clientAId}/metrics?month=11&year=2026`)
      .set('Authorization', `Bearer ${staffToken}`);
    expect(metricsRes.status).toBe(200);
    expect(metricsRes.body.metrics.totalDeliverables).toBe(12);
    expect(metricsRes.body.metrics.invoiceAmount).toBeUndefined();
    expect(metricsRes.body.metrics.invoiceDate).toBeUndefined();
    expect(metricsRes.body.metrics.invoicePaymentStatus).toBeUndefined();

    // 4. Staff cannot edit client info, deliverable commitments, or service cycles (403)
    const patchRes = await request(app)
      .patch(`/api/clients/${clientAId}`)
      .set('Authorization', `Bearer ${staffToken}`)
      .send({ monthlyServiceAmount: 99999, monthlyDeliverableTarget: 20 });
    expect(patchRes.status).toBe(403);

    const cyclePutRes = await request(app)
      .put(`/api/clients/${clientAId}/cycles`)
      .set('Authorization', `Bearer ${staffToken}`)
      .send({
        month: 11,
        year: 2026,
        deliverableTarget: 20,
        serviceAmount: 99999,
        invoiceDate: '2026-11-05',
        cycleStartDate: '2026-11-01',
        cycleEndDate: '2026-11-30',
      });
    expect(cyclePutRes.status).toBe(403);

    const cycleGetRes = await request(app)
      .get(`/api/clients/${clientAId}/cycles`)
      .set('Authorization', `Bearer ${staffToken}`);
    expect(cycleGetRes.status).toBe(403);

    // 5. Staff cannot view or create invoices / pricing (403)
    const invGetRes = await request(app)
      .get('/api/invoices')
      .set('Authorization', `Bearer ${staffToken}`);
    expect(invGetRes.status).toBe(403);

    const invPostRes = await request(app)
      .post('/api/invoices')
      .set('Authorization', `Bearer ${staffToken}`)
      .send({
        clientId: clientAId,
        invoiceNumber: 'INV-UNAUTH',
        billingMonth: 11,
        billingYear: 2026,
        invoiceDate: '2026-11-05',
        dueDate: '2026-11-12',
        amount: 30000,
      });
    expect(invPostRes.status).toBe(403);
  });

  it('DATA CONSISTENCY: Updating client monthlyDeliverableTarget syncs ClientServiceCycle, Overview, Metrics, and Calendar', async () => {
    const now = new Date();
    const curMonth = now.getMonth() + 1;
    const curYear = now.getFullYear();

    // Update Client B target from 8 to 14
    const patchRes = await request(app)
      .patch(`/api/clients/${clientBId}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ monthlyDeliverableTarget: 14 });
    expect(patchRes.status).toBe(200);
    expect(patchRes.body.client.monthlyDeliverableTarget).toBe(14);

    // Overview, Metrics, and Calendar all report 14 consistently
    const [overviewRes, metricsRes, calRes] = await Promise.all([
      request(app)
        .get(`/api/clients/overview/summary?month=${curMonth}&year=${curYear}`)
        .set('Authorization', `Bearer ${adminToken}`),
      request(app)
        .get(`/api/clients/${clientBId}/metrics?month=${curMonth}&year=${curYear}`)
        .set('Authorization', `Bearer ${adminToken}`),
      request(app)
        .get(`/api/calendars/${clientBId}/${curYear}/${curMonth}`)
        .set('Authorization', `Bearer ${adminToken}`),
    ]);

    const rowB = overviewRes.body.clients.find((c: any) => c._id === clientBId);
    expect(rowB.monthlyTarget).toBe(14);
    expect(metricsRes.body.metrics.totalDeliverables).toBe(14);
    expect(calRes.body.metrics.totalDeliverables).toBe(14);

    // Creating content with publishingDate in Jan 2027 (even if month=12 is sent) derives month=1, year=2027
    const janItemRes = await request(app)
      .post('/api/calendars/items')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        clientId: clientBId,
        month: 12,
        year: 2026,
        title: 'New Year Reel',
        contentType: 'REEL',
        publishingDate: '2027-01-05',
      });
    expect(janItemRes.status).toBe(201);
    expect(janItemRes.body.item.month).toBe(1);
    expect(janItemRes.body.item.year).toBe(2027);

    // Moving that item to Feb 2027 moves it out of Jan 2027 and into Feb 2027
    const moveRes = await request(app)
      .patch(`/api/calendars/items/${janItemRes.body.item._id}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ publishingDate: '2027-02-10' });
    expect(moveRes.status).toBe(200);
    expect(moveRes.body.item.month).toBe(2);
    expect(moveRes.body.item.year).toBe(2027);

    const janCal = await request(app)
      .get(`/api/calendars/${clientBId}/2027/1`)
      .set('Authorization', `Bearer ${adminToken}`);
    const febCal = await request(app)
      .get(`/api/calendars/${clientBId}/2027/2`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(janCal.body.items.length).toBe(0);
    expect(febCal.body.items.length).toBe(1);
  });

  it('CALENDAR DUPLICATION, SPECIAL DAY UTC BOUNDARY & STAFF METRICS ISOLATION', async () => {
    const createRes = await request(app)
      .post('/api/calendars/items')
      .set('Authorization', `Bearer ${staffToken}`)
      .send({
        clientId: clientAId,
        month: 4,
        year: 2026,
        title: 'Spring Launch Carousel',
        contentType: 'CAROUSEL',
        publishingDate: '2026-04-10',
      });
    expect(createRes.status).toBe(201);
    const sourceId = createRes.body.item._id;

    // Duplicate item
    const dupRes = await request(app)
      .post(`/api/calendars/items/${sourceId}/duplicate`)
      .set('Authorization', `Bearer ${staffToken}`)
      .send({ publishingDate: '2026-04-18' });
    expect(dupRes.status).toBe(201);
    expect(dupRes.body.item.title).toBe('Spring Launch Carousel (Copy)');
    expect(dupRes.body.item.publishingStatus).toBe('NOT_POSTED');
    expect(dupRes.body.item.contentCode).not.toBe(createRes.body.item.contentCode);

    // Staff marking posted does NOT leak invoice financials
    const statusRes = await request(app)
      .patch(`/api/calendars/items/${dupRes.body.item._id}/status`)
      .set('Authorization', `Bearer ${staffToken}`)
      .send({ publishingStatus: 'POSTED', publishedUrl: 'https://instagram.com/p/test' });
    expect(statusRes.status).toBe(200);
    expect(statusRes.body.metrics.invoiceAmount).toBeUndefined();
    expect(statusRes.body.metrics.invoicePaymentStatus).toBeUndefined();

    // Special day UTC boundary (April 1st midnight UTC stays in month 4)
    const sdRes = await request(app)
      .post('/api/calendars/special-days')
      .set('Authorization', `Bearer ${staffToken}`)
      .send({
        clientId: clientAId,
        title: 'April Campaign Kickoff',
        date: '2026-04-01T00:00:00.000Z',
        category: 'CAMPAIGN',
      });
    expect(sdRes.status).toBe(201);
    expect(sdRes.body.specialDay.month).toBe(4);
    expect(sdRes.body.specialDay.year).toBe(2026);
  });

  it('INVOICE GST, PARTIAL PAYMENTS, DUPLICATE PREVENTION & BRANDED PDF', async () => {
    const createInv = await request(app)
      .post('/api/invoices')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        clientId: clientAId,
        invoiceNumber: 'INV-GST-2026-01',
        billingMonth: 12,
        billingYear: 2026,
        invoiceDate: '2026-12-01',
        dueDate: '2026-12-10',
        taxableAmount: 10000,
        gstRate: 18,
      });
    expect(createInv.status).toBe(201);
    const inv = createInv.body.invoice;
    expect(inv.taxableAmount).toBe(10000);
    expect(inv.gstAmount).toBe(1800);
    expect(inv.amount).toBe(11800);
    expect(inv.outstandingBalance).toBe(11800);
    expect(inv.paymentStatus).toBe('PENDING');

    // Partial payment
    const pay1 = await request(app)
      .post(`/api/invoices/${inv._id}/payments`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ amount: 5000, method: 'UPI', reference: 'UTR-1001' });
    expect(pay1.status).toBe(201);
    expect(pay1.body.invoice.paidAmount).toBe(5000);
    expect(pay1.body.invoice.outstandingBalance).toBe(6800);
    expect(pay1.body.invoice.paymentStatus).toBe('PARTIALLY_PAID');

    // Duplicate reference rejected
    const dupPay = await request(app)
      .post(`/api/invoices/${inv._id}/payments`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ amount: 1000, method: 'UPI', reference: 'UTR-1001' });
    expect(dupPay.status).toBe(409);

    // Overpayment rejected
    const overPay = await request(app)
      .post(`/api/invoices/${inv._id}/payments`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ amount: 7000, method: 'BANK_TRANSFER' });
    expect(overPay.status).toBe(400);

    // Final settlement
    const pay2 = await request(app)
      .post(`/api/invoices/${inv._id}/payments`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ amount: 6800, method: 'BANK_TRANSFER', reference: 'NEFT-2002' });
    expect(pay2.status).toBe(201);
    expect(pay2.body.invoice.paidAmount).toBe(11800);
    expect(pay2.body.invoice.outstandingBalance).toBe(0);
    expect(pay2.body.invoice.paymentStatus).toBe('PAID');

    // Client can download their own invoice PDF, Client B cannot
    const pdfA = await request(app)
      .get(`/api/invoices/${inv._id}/pdf`)
      .set('Authorization', `Bearer ${clientAToken}`);
    expect(pdfA.status).toBe(200);
    expect(pdfA.headers['content-type']).toContain('application/pdf');

    const pdfB = await request(app)
      .get(`/api/invoices/${inv._id}/pdf`)
      .set('Authorization', `Bearer ${clientBToken}`);
    expect(pdfB.status).toBe(403);
  });
});
