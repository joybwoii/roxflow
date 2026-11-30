import bcrypt from 'bcryptjs';
import { connectDatabase, disconnectDatabase } from '../config/db';
import { ActivityLog } from '../models/ActivityLog';
import { Client } from '../models/Client';
import { ClientGrowthRecord } from '../models/ClientGrowthRecord';
import { ClientServiceCycle } from '../models/ClientServiceCycle';
import { ContentCalendar } from '../models/ContentCalendar';
import { ContentItem } from '../models/ContentItem';
import { FeedPlan } from '../models/FeedPlan';
import { Invoice } from '../models/Invoice';
import { Notification } from '../models/Notification';
import { PerformanceReport } from '../models/PerformanceReport';
import { SpecialDay } from '../models/SpecialDay';
import { Ticket } from '../models/Ticket';
import { TicketMessage } from '../models/TicketMessage';
import { User } from '../models/User';

async function resetFresh() {
  await connectDatabase();
  console.log('[ROXFLOW Reset] Connected to MongoDB Atlas');

  await Promise.all([
    User.deleteMany({}),
    Client.deleteMany({}),
    ClientServiceCycle.deleteMany({}),
    ContentCalendar.deleteMany({}),
    ContentItem.deleteMany({}),
    SpecialDay.deleteMany({}),
    FeedPlan.deleteMany({}),
    PerformanceReport.deleteMany({}),
    ClientGrowthRecord.deleteMany({}),
    Ticket.deleteMany({}),
    TicketMessage.deleteMany({}),
    Invoice.deleteMany({}),
    Notification.deleteMany({}),
    ActivityLog.deleteMany({}),
  ]);

  const adminPass = await bcrypt.hash('Admin@123', 10);
  await User.create({
    name: 'Userox Admin',
    email: 'admin@userox.com',
    passwordHash: adminPass,
    role: 'ADMIN',
    designation: 'Administrator',
    isActive: true,
  });

  console.log('[ROXFLOW Reset] All collections cleared. Fresh Admin account created:');
  console.log('  Admin: admin@userox.com / Admin@123');

  await disconnectDatabase();
}

resetFresh().catch((err) => {
  console.error('[ROXFLOW Reset] Error:', err);
  process.exit(1);
});
