import { useMemo, useState } from 'react';
import { useMutation, useQuery } from '@tanstack/react-query';
import { toast } from 'sonner';
import { CheckCircle2, Mail, Megaphone, Search, Send, XCircle } from 'lucide-react';
import { api } from '../lib/api';
import {
  Badge,
  Button,
  Card,
  ConfirmDialog,
  Input,
  Label,
  Textarea,
} from '../components/ui';
import { ClientRecord } from '../types';

interface BroadcastResult {
  clientId: string;
  businessName: string;
  email: string;
  status: 'SENT' | 'FAILED';
  error?: string;
}

const SUBJECT_PRESETS = [
  'Monthly Update from Userox Innovations',
  'Important Content & Schedule Notice',
  'Upcoming Festival Campaign Planning',
  'Service & Support Update — Userox flow',
];

export function BroadcastMailPage() {
  const [audienceMode, setAudienceMode] = useState<'ALL_ACTIVE' | 'SELECTED'>('ALL_ACTIVE');
  const [includeInactive, setIncludeInactive] = useState(false);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [clientSearch, setClientSearch] = useState('');
  const [subject, setSubject] = useState('');
  const [message, setMessage] = useState('');
  const [createInAppNotification, setCreateInAppNotification] = useState(true);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [deliveryResults, setDeliveryResults] = useState<{
    totalTargets: number;
    sentCount: number;
    failedCount: number;
    results: BroadcastResult[];
  } | null>(null);

  const { data: clients = [] } = useQuery({
    queryKey: ['clients-broadcast'],
    queryFn: async () => (await api.get('/clients')).data.clients as ClientRecord[],
  });

  const filteredClients = useMemo(() => {
    const q = clientSearch.trim().toLowerCase();
    return clients.filter((c) => {
      if (!includeInactive && c.accountStatus !== 'ACTIVE') return false;
      if (!q) return true;
      return (
        c.businessName.toLowerCase().includes(q) ||
        c.contactPerson.toLowerCase().includes(q) ||
        (c.email || '').toLowerCase().includes(q)
      );
    });
  }, [clients, clientSearch, includeInactive]);

  const targetClients = useMemo(() => {
    if (audienceMode === 'ALL_ACTIVE') {
      return clients.filter(
        (c) => (includeInactive || c.accountStatus === 'ACTIVE') && Boolean(c.email?.trim())
      );
    }
    const set = new Set(selectedIds);
    return clients.filter((c) => set.has(c._id) && Boolean(c.email?.trim()));
  }, [clients, audienceMode, includeInactive, selectedIds]);

  const broadcastMutation = useMutation({
    mutationFn: async () => {
      const res = await api.post(
        '/sharing/broadcast',
        {
          subject: subject.trim(),
          message: message.trim(),
          sendToAllActive: audienceMode === 'ALL_ACTIVE',
          includeInactive,
          clientIds: audienceMode === 'SELECTED' ? selectedIds : undefined,
          createInAppNotification,
        },
        { timeout: 60000 }
      );
      return res.data as {
        message: string;
        totalTargets: number;
        sentCount: number;
        failedCount: number;
        results: BroadcastResult[];
      };
    },
    onSuccess: (data) => {
      setConfirmOpen(false);
      setDeliveryResults(data);
      toast.success(data.message);
    },
    onError: (err: any) => {
      setConfirmOpen(false);
      toast.error(err?.response?.data?.message || 'Broadcast failed');
    },
  });

  const toggleClient = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const selectAllFiltered = () => {
    const ids = filteredClients.filter((c) => Boolean(c.email?.trim())).map((c) => c._id);
    setSelectedIds(Array.from(new Set([...selectedIds, ...ids])));
  };

  const clearSelected = () => setSelectedIds([]);

  const canSubmit =
    subject.trim().length >= 2 && message.trim().length >= 5 && targetClients.length > 0;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-zinc-900 flex items-center gap-2">
          <Megaphone className="h-6 w-6 text-rose-600" />
          Client Broadcast Mail
        </h1>
        <p className="text-sm text-zinc-500">
          Send personalized email updates to all active clients or a selected group of clients.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left: Composer */}
        <Card className="p-6 lg:col-span-2 space-y-5">
          <div className="space-y-2">
            <Label>Quick Subject Presets</Label>
            <div className="flex flex-wrap gap-1.5">
              {SUBJECT_PRESETS.map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => setSubject(preset)}
                  className="rounded-full border border-zinc-200 bg-zinc-50 px-3 py-1 text-xs text-zinc-700 hover:bg-zinc-100 cursor-pointer"
                >
                  {preset}
                </button>
              ))}
            </div>
          </div>

          <div>
            <Label>Email Subject *</Label>
            <Input
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              placeholder="e.g. Monthly Service & Festival Schedule Update"
            />
          </div>

          <div>
            <Label>Update Message *</Label>
            <Textarea
              rows={7}
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              placeholder="Write your update for clients. Each email will automatically include a personalized greeting (Dear Contact Person) and a support/reply footer."
            />
          </div>

          <label className="flex items-center gap-2 text-xs text-zinc-700 cursor-pointer">
            <input
              type="checkbox"
              checked={createInAppNotification}
              onChange={(e) => setCreateInAppNotification(e.target.checked)}
              className="rounded border-zinc-300"
            />
            Also send an in-app portal notification to clients with portal access
          </label>

          {/* Live Preview */}
          <div className="rounded-xl border border-zinc-200 bg-zinc-50 p-4 space-y-2">
            <div className="text-[11px] font-semibold uppercase tracking-wider text-zinc-500">
              Email Preview (Per-Client Personalized)
            </div>
            <div className="rounded-lg bg-white border border-zinc-200/80 p-4 text-xs text-zinc-700 space-y-2">
              <div className="font-semibold text-zinc-900">
                Subject: {subject.trim() || '(No subject yet)'}
              </div>
              <hr className="border-zinc-100" />
              <p>
                Dear <strong>[Client Contact Person]</strong>,
              </p>
              <p>
                Warm greetings from Userox Innovations! Here is an important update for{' '}
                <strong>[Client Business Name]</strong>:
              </p>
              <div className="rounded-md bg-zinc-50 border border-zinc-200 p-3 whitespace-pre-wrap text-zinc-800">
                {message.trim() || 'Your broadcast message will appear here...'}
              </div>
              <p>
                Kindly go through this update and let us know if you have any questions or require
                any support from our team. Simply reply to this email or raise a ticket in your
                Userox flow portal.
              </p>
              <p className="text-zinc-500">
                Warm regards,
                <br />
                <strong>Team Userox Innovations</strong>
              </p>
            </div>
          </div>

          <div className="flex items-center justify-between pt-2">
            <div className="text-xs text-zinc-600">
              Recipients ready: <strong>{targetClients.length}</strong> client
              {targetClients.length === 1 ? '' : 's'}
            </div>
            <Button
              type="button"
              onClick={() => setConfirmOpen(true)}
              disabled={!canSubmit || broadcastMutation.isPending}
            >
              <Send className="h-4 w-4" />
              {broadcastMutation.isPending
                ? 'Sending Broadcast...'
                : `Send Broadcast (${targetClients.length})`}
            </Button>
          </div>
        </Card>

        {/* Right: Audience Selector */}
        <Card className="p-5 space-y-4">
          <div>
            <h2 className="text-sm font-semibold text-zinc-900">Select Recipients</h2>
            <p className="text-xs text-zinc-500">Choose who receives this broadcast email.</p>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => setAudienceMode('ALL_ACTIVE')}
              className={`rounded-lg border px-3 py-2 text-xs font-medium cursor-pointer transition-colors ${
                audienceMode === 'ALL_ACTIVE'
                  ? 'bg-zinc-900 text-white border-zinc-900'
                  : 'bg-white text-zinc-700 border-zinc-200 hover:bg-zinc-50'
              }`}
            >
              All Active Clients
            </button>
            <button
              type="button"
              onClick={() => setAudienceMode('SELECTED')}
              className={`rounded-lg border px-3 py-2 text-xs font-medium cursor-pointer transition-colors ${
                audienceMode === 'SELECTED'
                  ? 'bg-zinc-900 text-white border-zinc-900'
                  : 'bg-white text-zinc-700 border-zinc-200 hover:bg-zinc-50'
              }`}
            >
              Select Specific
            </button>
          </div>

          <label className="flex items-center gap-2 text-xs text-zinc-600 cursor-pointer">
            <input
              type="checkbox"
              checked={includeInactive}
              onChange={(e) => setIncludeInactive(e.target.checked)}
              className="rounded border-zinc-300"
            />
            Include inactive clients
          </label>

          {audienceMode === 'SELECTED' && (
            <div className="space-y-3">
              <div className="relative">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-zinc-400" />
                <Input
                  className="pl-8 text-xs"
                  placeholder="Search clients..."
                  value={clientSearch}
                  onChange={(e) => setClientSearch(e.target.value)}
                />
              </div>

              <div className="flex items-center justify-between text-xs">
                <button
                  type="button"
                  onClick={selectAllFiltered}
                  className="text-rose-600 hover:underline font-medium cursor-pointer"
                >
                  Select all shown
                </button>
                <button
                  type="button"
                  onClick={clearSelected}
                  className="text-zinc-500 hover:underline cursor-pointer"
                >
                  Clear ({selectedIds.length})
                </button>
              </div>

              <div className="max-h-80 overflow-y-auto divide-y divide-zinc-100 border border-zinc-200 rounded-lg">
                {filteredClients.map((c) => {
                  const hasEmail = Boolean(c.email?.trim());
                  const checked = selectedIds.includes(c._id);
                  return (
                    <label
                      key={c._id}
                      className={`flex items-start gap-2.5 p-2.5 text-xs cursor-pointer hover:bg-zinc-50 ${
                        !hasEmail ? 'opacity-50 cursor-not-allowed' : ''
                      }`}
                    >
                      <input
                        type="checkbox"
                        disabled={!hasEmail}
                        checked={checked}
                        onChange={() => toggleClient(c._id)}
                        className="mt-0.5 rounded border-zinc-300"
                      />
                      <div className="min-w-0 flex-1">
                        <div className="font-medium text-zinc-900 truncate">{c.businessName}</div>
                        <div className="text-[11px] text-zinc-500 truncate">
                          {c.email || 'No email registered'}
                        </div>
                      </div>
                    </label>
                  );
                })}
              </div>
            </div>
          )}

          {audienceMode === 'ALL_ACTIVE' && (
            <div className="rounded-lg bg-zinc-50 border border-zinc-200 p-3 text-xs text-zinc-600 space-y-1">
              <div className="flex items-center gap-1.5 font-medium text-zinc-900">
                <Mail className="h-3.5 w-3.5 text-rose-600" />
                {targetClients.length} client{targetClients.length === 1 ? '' : 's'} will receive
                this email
              </div>
              <p className="text-[11px] text-zinc-500">
                Each client receives an individual personalized email with their own contact name.
              </p>
            </div>
          )}
        </Card>
      </div>

      {/* Delivery Report */}
      {deliveryResults && (
        <Card className="overflow-hidden">
          <div className="px-6 py-4 border-b border-zinc-200 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-semibold text-zinc-900">Last Broadcast Delivery Report</h2>
              <p className="text-xs text-zinc-500">
                Sent: {deliveryResults.sentCount} / {deliveryResults.totalTargets} • Failed:{' '}
                {deliveryResults.failedCount}
              </p>
            </div>
            <Badge variant={deliveryResults.failedCount === 0 ? 'success' : 'warning'}>
              {deliveryResults.failedCount === 0 ? 'All Delivered' : 'Partial Delivery'}
            </Badge>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-zinc-50 text-xs font-semibold text-zinc-600 border-b border-zinc-200">
                <tr>
                  <th className="px-6 py-2.5">Client</th>
                  <th className="px-6 py-2.5">Email</th>
                  <th className="px-6 py-2.5">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-100">
                {deliveryResults.results.map((r) => (
                  <tr key={r.clientId}>
                    <td className="px-6 py-3 font-medium text-zinc-900">{r.businessName}</td>
                    <td className="px-6 py-3 text-xs text-zinc-600">{r.email}</td>
                    <td className="px-6 py-3">
                      {r.status === 'SENT' ? (
                        <span className="inline-flex items-center gap-1 text-xs font-medium text-emerald-700">
                          <CheckCircle2 className="h-3.5 w-3.5" /> Sent
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-xs font-medium text-rose-700">
                          <XCircle className="h-3.5 w-3.5" /> Failed ({r.error || 'Error'})
                        </span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      <ConfirmDialog
        open={confirmOpen}
        onClose={() => setConfirmOpen(false)}
        onConfirm={() => broadcastMutation.mutate()}
        title="Send Client Broadcast Email"
        description={`Send "${subject.trim()}" to ${targetClients.length} client${
          targetClients.length === 1 ? '' : 's'
        }? Each client will receive an individual personalized email.`}
        confirmLabel="Send Broadcast"
        loading={broadcastMutation.isPending}
      />
    </div>
  );
}
