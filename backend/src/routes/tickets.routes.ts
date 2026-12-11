import { Router } from 'express';
import mongoose from 'mongoose';
import { z } from 'zod';
import { assertClientAccess, authenticate, requireRole } from '../middleware/auth';
import { Client } from '../models/Client';
import { Ticket } from '../models/Ticket';
import { TicketMessage } from '../models/TicketMessage';
import { User } from '../models/User';
import { logActivity } from '../services/activityLog.service';
import { createNotifications } from '../services/notification.service';

const router = Router();
router.use(authenticate);

async function generateTicketNumber(): Promise<string> {
  const year = new Date().getFullYear();
  const count = await Ticket.countDocuments();
  const candidate = `ROX-${year}-${String(count + 1).padStart(4, '0')}`;
  const exists = await Ticket.findOne({ ticketNumber: candidate });
  if (exists) {
    return `ROX-${year}-${Date.now().toString().slice(-4)}`;
  }
  return candidate;
}

async function buildTicketScopeQuery(user: {
  id: string;
  role: string;
  clientId?: string;
}): Promise<{ empty: boolean; query: Record<string, unknown> }> {
  const query: Record<string, unknown> = {};
  if (user.role === 'CLIENT') {
    if (!user.clientId) {
      return { empty: true, query };
    }
    query.clientId = new mongoose.Types.ObjectId(user.clientId);
  } else if (user.role === 'STAFF') {
    const assignedClients = await Client.find({ assignedStaff: user.id }).select('_id');
    query.$or = [
      { clientId: { $in: assignedClients.map((c) => c._id) } },
      { assignedStaff: new mongoose.Types.ObjectId(user.id) },
    ];
  }
  return { empty: false, query };
}

// Get unread ticket count for current user
router.get('/unread-count', async (req, res, next) => {
  try {
    const scope = await buildTicketScopeQuery(req.user!);
    if (scope.empty) {
      res.json({ unreadCount: 0 });
      return;
    }

    const unreadCount = await Ticket.countDocuments({
      ...scope.query,
      readBy: { $ne: new mongoose.Types.ObjectId(req.user!.id) },
    });

    res.json({ unreadCount });
  } catch (err) {
    next(err);
  }
});

// List tickets (Admin: all, Staff: assigned clients, Client: own)
router.get('/', async (req, res, next) => {
  try {
    const scope = await buildTicketScopeQuery(req.user!);
    if (scope.empty) {
      res.json({ tickets: [], unreadCount: 0 });
      return;
    }

    const query: Record<string, unknown> = { ...scope.query };

    if (req.query.status) query.status = req.query.status;
    if (req.query.clientId && req.user!.role !== 'CLIENT') {
      query.clientId = new mongoose.Types.ObjectId(String(req.query.clientId));
    }

    const tickets = await Ticket.find(query)
      .populate('clientId', 'businessName clientCode')
      .populate('assignedStaff', 'name email')
      .populate('createdBy', 'name email role')
      .sort({ createdAt: -1 });

    const userId = req.user!.id;
    const serialized = tickets.map((t) => {
      const obj = t.toObject();
      const isUnread = !(t.readBy || []).some((id) => id.toString() === userId);
      return { ...obj, isUnread };
    });

    const unreadCount = serialized.filter((t) => t.isUnread).length;

    res.json({ tickets: serialized, unreadCount });
  } catch (err) {
    next(err);
  }
});

// Raise a new ticket
const createTicketSchema = z.object({
  clientId: z.string().optional(),
  subject: z.string().min(3),
  category: z.enum([
    'CONTENT_CORRECTION',
    'NEW_CONTENT_REQUEST',
    'DESIGN_CHANGES',
    'CAMPAIGN_ENQUIRY',
    'BILLING_QUERY',
    'GENERAL_SUPPORT',
  ]),
  description: z.string().min(5),
  priority: z.enum(['LOW', 'MEDIUM', 'HIGH', 'URGENT']).default('MEDIUM'),
  attachmentUrl: z.string().optional(),
});

router.post('/', async (req, res, next) => {
  try {
    const data = createTicketSchema.parse(req.body);
    const targetClientId =
      req.user!.role === 'CLIENT' ? req.user!.clientId : data.clientId;

    if (!targetClientId) {
      res.status(400).json({ message: 'Client ID is required' });
      return;
    }

    const access = await assertClientAccess(req.user!, targetClientId);
    if (!access.allowed) {
      res.status(access.status || 403).json({ message: access.message });
      return;
    }

    const client = await Client.findById(targetClientId);
    if (!client) {
      res.status(404).json({ message: 'Client not found' });
      return;
    }

    const ticketNumber = await generateTicketNumber();
    const defaultAssigned = client.assignedStaff[0];

    const ticket = await Ticket.create({
      ticketNumber,
      clientId: client._id,
      createdBy: new mongoose.Types.ObjectId(req.user!.id),
      assignedStaff: defaultAssigned,
      subject: data.subject,
      category: data.category,
      description: data.description,
      priority: data.priority,
      status: 'OPEN',
      attachmentUrl: data.attachmentUrl,
      readBy: [new mongoose.Types.ObjectId(req.user!.id)],
    });

    await TicketMessage.create({
      ticketId: ticket._id,
      clientId: client._id,
      senderId: new mongoose.Types.ObjectId(req.user!.id),
      message: data.description,
      isInternalNote: false,
      attachmentUrl: data.attachmentUrl,
    });

    // Notify Admins & assigned staff
    const admins = await User.find({ role: 'ADMIN', isActive: true }).select('_id');
    const notifyUserIds = [
      ...admins.map((a) => a._id.toString()),
      ...client.assignedStaff.map((s) => s.toString()),
    ];

    await createNotifications({
      userIds: notifyUserIds,
      clientId: client._id.toString(),
      type: 'TICKET_CREATED',
      title: `New Ticket ${ticketNumber}`,
      message: `${client.businessName}: ${data.subject}`,
      link: `/tickets/${ticket._id}`,
      sendEmail: true,
    });

    await logActivity({
      actorId: req.user!.id,
      actorRole: req.user!.role,
      clientId: client._id.toString(),
      action: 'CREATE_TICKET',
      entityType: 'Ticket',
      entityId: ticket._id.toString(),
      details: { ticketNumber, subject: data.subject },
    });

    const populated = await Ticket.findById(ticket._id)
      .populate('clientId', 'businessName clientCode')
      .populate('assignedStaff', 'name email');

    res.status(201).json({ ticket: populated });
  } catch (err) {
    next(err);
  }
});

// Get ticket details + message history (hides internal notes from CLIENT)
router.get('/:id', async (req, res, next) => {
  try {
    const ticket = await Ticket.findById(req.params.id)
      .populate('clientId', 'businessName clientCode')
      .populate('assignedStaff', 'name email designation')
      .populate('createdBy', 'name email role');

    if (!ticket) {
      res.status(404).json({ message: 'Ticket not found' });
      return;
    }

    const access = await assertClientAccess(req.user!, ticket.clientId._id.toString());
    if (!access.allowed) {
      res.status(access.status || 403).json({ message: access.message });
      return;
    }

    const msgQuery: Record<string, unknown> = { ticketId: ticket._id };
    if (req.user!.role === 'CLIENT') {
      msgQuery.isInternalNote = false;
    }

    const messages = await TicketMessage.find(msgQuery)
      .populate('senderId', 'name email role')
      .sort({ createdAt: 1 });

    // Mark ticket as read for the viewing user
    await Ticket.updateOne(
      { _id: ticket._id },
      { $addToSet: { readBy: new mongoose.Types.ObjectId(req.user!.id) } }
    );

    res.json({ ticket, messages });
  } catch (err) {
    next(err);
  }
});

// Reply or add internal note to ticket
const replySchema = z.object({
  message: z.string().min(1),
  isInternalNote: z.boolean().default(false),
  attachmentUrl: z.string().optional(),
});

router.post('/:id/messages', async (req, res, next) => {
  try {
    const data = replySchema.parse(req.body);
    const ticket = await Ticket.findById(req.params.id);
    if (!ticket) {
      res.status(404).json({ message: 'Ticket not found' });
      return;
    }

    const access = await assertClientAccess(req.user!, ticket.clientId.toString());
    if (!access.allowed) {
      res.status(access.status || 403).json({ message: access.message });
      return;
    }

    // Clients can never post internal notes
    const isInternalNote = req.user!.role === 'CLIENT' ? false : data.isInternalNote;

    const msg = await TicketMessage.create({
      ticketId: ticket._id,
      clientId: ticket.clientId,
      senderId: new mongoose.Types.ObjectId(req.user!.id),
      message: data.message,
      isInternalNote,
      attachmentUrl: data.attachmentUrl,
    });

    if (isInternalNote) {
      // Preserve client's read state so internal notes don't trigger unread dot for client
      const clientForRead = await Client.findById(ticket.clientId).select('userId');
      const clientUserId = clientForRead?.userId?.toString();
      const preservedClientRead =
        clientUserId && (ticket.readBy || []).some((id) => id.toString() === clientUserId)
          ? [new mongoose.Types.ObjectId(clientUserId)]
          : [];
      ticket.readBy = [new mongoose.Types.ObjectId(req.user!.id), ...preservedClientRead];
    } else {
      ticket.readBy = [new mongoose.Types.ObjectId(req.user!.id)];
    }
    await ticket.save();

    if (!isInternalNote) {
      const client = await Client.findById(ticket.clientId);
      if (req.user!.role === 'CLIENT') {
        const admins = await User.find({ role: 'ADMIN', isActive: true }).select('_id');
        await createNotifications({
          userIds: [
            ...admins.map((a) => a._id.toString()),
            ...(client?.assignedStaff.map((s) => s.toString()) || []),
          ],
          clientId: ticket.clientId.toString(),
          type: 'TICKET_REPLIED',
          title: `Client Reply on ${ticket.ticketNumber}`,
          message: data.message.slice(0, 120),
          link: `/tickets/${ticket._id}`,
        });
      } else if (client?.userId) {
        await createNotifications({
          userIds: [client.userId.toString()],
          clientId: ticket.clientId.toString(),
          type: 'TICKET_REPLIED',
          title: `Update on Ticket ${ticket.ticketNumber}`,
          message: data.message.slice(0, 120),
          link: `/client/tickets/${ticket._id}`,
        });
      }
    }

    const populated = await TicketMessage.findById(msg._id).populate(
      'senderId',
      'name email role'
    );
    res.status(201).json({ message: populated });
  } catch (err) {
    next(err);
  }
});

// Update ticket status or assign staff
const updateTicketSchema = z.object({
  status: z.enum(['OPEN', 'IN_PROGRESS', 'WAITING_FOR_CLIENT', 'RESOLVED', 'CLOSED']).optional(),
  priority: z.enum(['LOW', 'MEDIUM', 'HIGH', 'URGENT']).optional(),
  assignedStaff: z.string().nullable().optional(),
});

router.patch('/:id', requireRole('ADMIN', 'STAFF'), async (req, res, next) => {
  try {
    const ticket = await Ticket.findById(req.params.id);
    if (!ticket) {
      res.status(404).json({ message: 'Ticket not found' });
      return;
    }

    const access = await assertClientAccess(req.user!, ticket.clientId.toString());
    if (!access.allowed) {
      res.status(access.status || 403).json({ message: access.message });
      return;
    }

    const data = updateTicketSchema.parse(req.body);
    const prevStatus = ticket.status;
    const prevAssignee = ticket.assignedStaff?.toString();

    if (data.status) {
      ticket.status = data.status;
      if (data.status === 'RESOLVED' || data.status === 'CLOSED') {
        ticket.resolvedAt = new Date();
      }
    }
    if (data.priority) ticket.priority = data.priority;
    if (data.assignedStaff !== undefined) {
      ticket.assignedStaff = data.assignedStaff
        ? new mongoose.Types.ObjectId(data.assignedStaff)
        : undefined;
    }

    await ticket.save();

    if (data.assignedStaff && data.assignedStaff !== prevAssignee) {
      await createNotifications({
        userIds: [data.assignedStaff],
        clientId: ticket.clientId.toString(),
        type: 'TICKET_ASSIGNED',
        title: `Ticket Assigned: ${ticket.ticketNumber}`,
        message: `You have been assigned to "${ticket.subject}".`,
        link: `/tickets/${ticket._id}`,
      });
    }

    if (data.status === 'RESOLVED' && prevStatus !== 'RESOLVED') {
      const client = await Client.findById(ticket.clientId);
      if (client?.userId) {
        await createNotifications({
          userIds: [client.userId.toString()],
          clientId: ticket.clientId.toString(),
          type: 'TICKET_RESOLVED',
          title: `Ticket Resolved: ${ticket.ticketNumber}`,
          message: `Your ticket "${ticket.subject}" has been marked as resolved.`,
          link: `/client/tickets/${ticket._id}`,
        });
      }
    }

    const populated = await Ticket.findById(ticket._id)
      .populate('clientId', 'businessName clientCode')
      .populate('assignedStaff', 'name email');

    res.json({ ticket: populated });
  } catch (err) {
    next(err);
  }
});

export default router;
