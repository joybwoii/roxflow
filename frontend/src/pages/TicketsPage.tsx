import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { Lock, MessageSquarePlus, Send } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { api, uploadFile } from '../lib/api';
import { formatDate } from '../lib/utils';
import { Badge, Button, Card, Input, Label, Modal, Select, Textarea } from '../components/ui';
import { ClientRecord, StaffMember, TicketMessageRecord, TicketRecord } from '../types';

export function TicketsPage() {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const isClient = user?.role === 'CLIENT';
  const isStaffOrAdmin = user?.role === 'ADMIN' || user?.role === 'STAFF';

  const [statusFilter, setStatusFilter] = useState('');
  const [raiseOpen, setRaiseOpen] = useState(false);
  const [activeTicketId, setActiveTicketId] = useState<string | null>(null);
  const [replyText, setReplyText] = useState('');
  const [replyAttachmentUrl, setReplyAttachmentUrl] = useState('');
  const [isInternalNote, setIsInternalNote] = useState(false);

  const [newTicket, setNewTicket] = useState({
    clientId: '',
    subject: '',
    category: 'CONTENT_CORRECTION',
    description: '',
    priority: 'MEDIUM',
    attachmentUrl: '',
  });

  const { data: tickets = [], isLoading } = useQuery({
    queryKey: ['tickets', statusFilter],
    queryFn: async () =>
      (await api.get('/tickets', { params: { status: statusFilter || undefined } })).data
        .tickets as TicketRecord[],
  });

  const { data: staffList = [] } = useQuery({
    queryKey: ['staff-list'],
    enabled: isStaffOrAdmin,
    queryFn: async () => (await api.get('/users/staff')).data.staff as StaffMember[],
  });

  const { data: clients = [] } = useQuery({
    queryKey: ['clients-dropdown'],
    enabled: isStaffOrAdmin,
    queryFn: async () => (await api.get('/clients')).data.clients as ClientRecord[],
  });

  const { data: ticketDetail } = useQuery({
    queryKey: ['ticket-detail', activeTicketId],
    enabled: Boolean(activeTicketId),
    queryFn: async () => {
      const data = (await api.get(`/tickets/${activeTicketId}`)).data as {
        ticket: TicketRecord;
        messages: TicketMessageRecord[];
      };
      queryClient.invalidateQueries({ queryKey: ['tickets'] });
      queryClient.invalidateQueries({ queryKey: ['tickets-unread-count'] });
      return data;
    },
  });

  const createTicketMutation = useMutation({
    mutationFn: () => api.post('/tickets', newTicket),
    onSuccess: (res) => {
      toast.success(`Ticket ${res.data.ticket.ticketNumber} created`);
      queryClient.invalidateQueries({ queryKey: ['tickets'] });
      queryClient.invalidateQueries({ queryKey: ['tickets-unread-count'] });
      queryClient.invalidateQueries({ queryKey: ['admin-overview'] });
      queryClient.invalidateQueries({ queryKey: ['staff-overview'] });
      setRaiseOpen(false);
      setNewTicket({
        clientId: '',
        subject: '',
        category: 'CONTENT_CORRECTION',
        description: '',
        priority: 'MEDIUM',
        attachmentUrl: '',
      });
    },
    onError: (err: any) => {
      toast.error(err?.response?.data?.message || 'Failed to create ticket');
    },
  });

  const replyMutation = useMutation({
    mutationFn: () =>
      api.post(`/tickets/${activeTicketId}/messages`, {
        message: replyText,
        isInternalNote: isStaffOrAdmin ? isInternalNote : false,
        attachmentUrl: replyAttachmentUrl || undefined,
      }),
    onSuccess: () => {
      toast.success(isInternalNote ? 'Internal note added' : 'Reply sent');
      setReplyText('');
      setReplyAttachmentUrl('');
      setIsInternalNote(false);
      queryClient.invalidateQueries({ queryKey: ['ticket-detail', activeTicketId] });
      queryClient.invalidateQueries({ queryKey: ['tickets'] });
      queryClient.invalidateQueries({ queryKey: ['tickets-unread-count'] });
    },
  });

  const updateTicketMutation = useMutation({
    mutationFn: (payload: { status?: string; assignedStaff?: string | null }) =>
      api.patch(`/tickets/${activeTicketId}`, payload),
    onSuccess: () => {
      toast.success('Ticket updated');
      queryClient.invalidateQueries({ queryKey: ['tickets'] });
      queryClient.invalidateQueries({ queryKey: ['tickets-unread-count'] });
      queryClient.invalidateQueries({ queryKey: ['admin-overview'] });
      queryClient.invalidateQueries({ queryKey: ['staff-overview'] });
      queryClient.invalidateQueries({ queryKey: ['ticket-detail', activeTicketId] });
      queryClient.invalidateQueries({ queryKey: ['tickets'] });
      queryClient.invalidateQueries({ queryKey: ['tickets-unread-count'] });
    },
  });

  const handleAttachmentUpload = async (file?: File) => {
    if (!file) return;
    try {
      const url = await uploadFile(file, 'ticket-attachments');
      setNewTicket((prev) => ({ ...prev, attachmentUrl: url }));
      toast.success('Attachment uploaded');
    } catch {
      toast.error('Upload failed');
    }
  };

  const statusVariant = (s: string) => {
    if (s === 'RESOLVED' || s === 'CLOSED') return 'success';
    if (s === 'IN_PROGRESS' || s === 'WAITING_FOR_CLIENT') return 'info';
    return 'warning';
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">
            {isClient ? 'Support Tickets' : 'Ticket Inbox'}
          </h1>
          <p className="text-sm text-slate-500">
            {isClient
              ? 'Raise content requests, design changes, or billing queries.'
              : 'Manage incoming client tickets, assign staff, and track resolutions.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
          <Select
            className="w-full sm:w-44"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
          >
            <option value="">All Statuses</option>
            <option value="OPEN">Open</option>
            <option value="IN_PROGRESS">In Progress</option>
            <option value="WAITING_FOR_CLIENT">Waiting for Client</option>
            <option value="RESOLVED">Resolved</option>
            <option value="CLOSED">Closed</option>
          </Select>

          <Button variant="secondary" onClick={() => setRaiseOpen(true)}>
            <MessageSquarePlus className="h-4 w-4" /> RAISE A TICKET
          </Button>
        </div>
      </div>

      <Card className="overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 text-xs font-semibold text-slate-600 border-b border-slate-200">
              <tr>
                <th className="px-6 py-3">Ticket ID</th>
                {!isClient && <th className="px-6 py-3">Client</th>}
                <th className="px-6 py-3">Subject & Category</th>
                <th className="px-6 py-3">Priority</th>
                <th className="px-6 py-3">Assigned Staff</th>
                <th className="px-6 py-3">Status</th>
                <th className="px-6 py-3">Created</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {isLoading ? (
                <tr>
                  <td colSpan={7} className="px-6 py-8 text-center text-slate-500">
                    Loading tickets...
                  </td>
                </tr>
              ) : tickets.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-6 py-8 text-center text-slate-500">
                    No tickets found.
                  </td>
                </tr>
              ) : (
                tickets.map((t) => (
                  <tr
                    key={t._id}
                    onClick={() => setActiveTicketId(t._id)}
                    className={`hover:bg-slate-50 cursor-pointer ${t.isUnread ? 'bg-rose-50/40' : ''}`}
                  >
                    <td className="px-6 py-4 font-semibold text-rose-600">
                      <span className="inline-flex items-center gap-2">
                        {t.isUnread && (
                          <span
                            className="h-2 w-2 rounded-full bg-rose-600 shrink-0"
                            title="Unread ticket"
                            aria-label="Unread"
                          />
                        )}
                        {t.ticketNumber}
                      </span>
                    </td>
                    {!isClient && (
                      <td className="px-6 py-4 text-slate-900 font-medium">
                        {t.clientId?.businessName}
                      </td>
                    )}
                    <td className="px-6 py-4">
                      <div className={t.isUnread ? 'font-semibold text-slate-900' : 'font-medium text-slate-900'}>
                        {t.subject}
                      </div>
                      <div className="text-xs text-slate-500">{t.category.replace(/_/g, ' ')}</div>
                    </td>
                    <td className="px-6 py-4">
                      <Badge variant={t.priority === 'URGENT' || t.priority === 'HIGH' ? 'danger' : 'neutral'}>
                        {t.priority}
                      </Badge>
                    </td>
                    <td className="px-6 py-4 text-xs text-slate-600">
                      {t.assignedStaff?.name || 'Unassigned'}
                    </td>
                    <td className="px-6 py-4">
                      <Badge variant={statusVariant(t.status)}>
                        {t.status.replace(/_/g, ' ')}
                      </Badge>
                    </td>
                    <td className="px-6 py-4 text-xs text-slate-500">{formatDate(t.createdAt)}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </Card>

      {/* Raise a Ticket Modal */}
      <Modal open={raiseOpen} onClose={() => setRaiseOpen(false)} title="Raise a Support Ticket">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            createTicketMutation.mutate();
          }}
          className="space-y-4"
        >
          {isStaffOrAdmin && (
            <div>
              <Label>Client *</Label>
              <Select
                required
                value={newTicket.clientId}
                onChange={(e) => setNewTicket({ ...newTicket, clientId: e.target.value })}
              >
                <option value="">Select client...</option>
                {clients.map((c) => (
                  <option key={c._id} value={c._id}>
                    {c.businessName}
                  </option>
                ))}
              </Select>
            </div>
          )}
          <div>
            <Label>Subject *</Label>
            <Input
              required
              value={newTicket.subject}
              onChange={(e) => setNewTicket({ ...newTicket, subject: e.target.value })}
              placeholder="Brief summary of your request"
            />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <Label>Category *</Label>
              <Select
                value={newTicket.category}
                onChange={(e) => setNewTicket({ ...newTicket, category: e.target.value })}
              >
                <option value="CONTENT_CORRECTION">Content Correction</option>
                <option value="NEW_CONTENT_REQUEST">New Content Request</option>
                <option value="DESIGN_CHANGES">Design Changes</option>
                <option value="CAMPAIGN_ENQUIRY">Campaign Enquiry</option>
                <option value="BILLING_QUERY">Billing Query</option>
                <option value="GENERAL_SUPPORT">General Support</option>
              </Select>
            </div>
            <div>
              <Label>Priority</Label>
              <Select
                value={newTicket.priority}
                onChange={(e) => setNewTicket({ ...newTicket, priority: e.target.value })}
              >
                <option value="LOW">Low</option>
                <option value="MEDIUM">Medium</option>
                <option value="HIGH">High</option>
                <option value="URGENT">Urgent</option>
              </Select>
            </div>
          </div>
          <div>
            <Label>Description *</Label>
            <Textarea
              rows={4}
              required
              value={newTicket.description}
              onChange={(e) => setNewTicket({ ...newTicket, description: e.target.value })}
              placeholder="Describe the changes or support you need..."
            />
          </div>
          <div>
            <Label>Optional Attachment</Label>
            <input
              type="file"
              onChange={(e) => handleAttachmentUpload(e.target.files?.[0])}
              className="text-xs text-slate-600"
            />
          </div>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => setRaiseOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" variant="secondary" disabled={createTicketMutation.isPending}>
              {createTicketMutation.isPending ? 'Submitting...' : 'Submit Ticket'}
            </Button>
          </div>
        </form>
      </Modal>

      {/* Ticket Detail & Conversation Modal */}
      <Modal
        open={Boolean(activeTicketId && ticketDetail)}
        onClose={() => setActiveTicketId(null)}
        title={
          ticketDetail
            ? `${ticketDetail.ticket.ticketNumber} — ${ticketDetail.ticket.subject}`
            : 'Ticket Details'
        }
        maxWidth="max-w-2xl"
      >
        {ticketDetail && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-100">
              <div className="flex items-center gap-2 text-xs">
                <Badge variant={statusVariant(ticketDetail.ticket.status)}>
                  {ticketDetail.ticket.status.replace(/_/g, ' ')}
                </Badge>
                <span className="text-slate-500">
                  {ticketDetail.ticket.category.replace(/_/g, ' ')}
                </span>
              </div>

              {isStaffOrAdmin && (
                <div className="flex items-center gap-2">
                  <Select
                    className="w-40 text-xs py-1"
                    value={ticketDetail.ticket.status}
                    onChange={(e) => updateTicketMutation.mutate({ status: e.target.value })}
                  >
                    <option value="OPEN">OPEN</option>
                    <option value="IN_PROGRESS">IN PROGRESS</option>
                    <option value="WAITING_FOR_CLIENT">WAITING FOR CLIENT</option>
                    <option value="RESOLVED">RESOLVED</option>
                    <option value="CLOSED">CLOSED</option>
                  </Select>
                  <Select
                    className="w-40 text-xs py-1"
                    value={ticketDetail.ticket.assignedStaff?._id || ''}
                    onChange={(e) =>
                      updateTicketMutation.mutate({
                        assignedStaff: e.target.value || null,
                      })
                    }
                  >
                    <option value="">Unassigned</option>
                    {staffList.map((s) => (
                      <option key={s._id} value={s._id}>
                        {s.name}
                      </option>
                    ))}
                  </Select>
                </div>
              )}
            </div>

            {/* Messages Thread */}
            <div className="space-y-3 max-h-72 overflow-y-auto pr-1">
              {ticketDetail.messages.map((m) => (
                <div
                  key={m._id}
                  className={`rounded-xl p-3.5 text-sm border ${
                    m.isInternalNote
                      ? 'bg-amber-50 border-amber-200'
                      : m.senderId?.role === 'CLIENT'
                        ? 'bg-zinc-50 border-zinc-200'
                        : 'bg-rose-50/50 border-rose-100'
                  }`}
                >
                  <div className="flex items-center justify-between text-xs mb-1">
                    <span className="font-semibold text-slate-900 flex items-center gap-1.5">
                      {m.senderId?.name} ({m.senderId?.role})
                      {m.isInternalNote && (
                        <Badge variant="warning" className="text-[10px]">
                          <Lock className="h-2.5 w-2.5 mr-1" /> Internal Note
                        </Badge>
                      )}
                    </span>
                    <span className="text-slate-400">{formatDate(m.createdAt)}</span>
                  </div>
                  <p className="text-slate-700 whitespace-pre-wrap">{m.message}</p>
                </div>
              ))}
            </div>

            {/* Reply Form */}
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (replyText.trim()) replyMutation.mutate();
              }}
              className="space-y-3 pt-2 border-t border-slate-100"
            >
              <Textarea
                rows={3}
                value={replyText}
                onChange={(e) => setReplyText(e.target.value)}
                placeholder={
                  isInternalNote
                    ? 'Write an internal staff note (never visible to client)...'
                    : 'Write your reply...'
                }
              />
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-3">
                  {isStaffOrAdmin && (
                    <label className="flex items-center gap-2 text-xs text-zinc-600 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={isInternalNote}
                        onChange={(e) => setIsInternalNote(e.target.checked)}
                      />
                      Internal staff note (hidden from client)
                    </label>
                  )}
                  <input
                    type="file"
                    onChange={async (e) => {
                      const f = e.target.files?.[0];
                      if (!f) return;
                      try {
                        const url = await uploadFile(f, 'ticket-attachments');
                        setReplyAttachmentUrl(url);
                        toast.success('Attachment added');
                      } catch {
                        toast.error('Upload failed');
                      }
                    }}
                    className="text-xs text-zinc-500"
                  />
                </div>
                <Button type="submit" size="sm" variant="secondary" disabled={replyMutation.isPending}>
                  <Send className="h-3.5 w-3.5" /> {isInternalNote ? 'Add Note' : 'Send Reply'}
                </Button>
              </div>
            </form>
          </div>
        )}
      </Modal>
    </div>
  );
}
