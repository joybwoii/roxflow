import { useEffect, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { CheckCircle2, RotateCcw } from 'lucide-react';
import { api } from '../lib/api';
import { formatDate, MONTHS } from '../lib/utils';
import { Badge, Button, Card, Input, Label, Modal, Select } from '../components/ui';
import { ClientRecord, ContentItem } from '../types';

export function ContentTrackerPage() {
  const queryClient = useQueryClient();
  const now = new Date();
  const [clientId, setClientId] = useState('');
  const [month, setMonth] = useState(now.getMonth() + 1);
  const [year, setYear] = useState(now.getFullYear());
  const [markModalItem, setMarkModalItem] = useState<ContentItem | null>(null);
  const [publishedUrl, setPublishedUrl] = useState('');
  const [actualPublishedAt, setActualPublishedAt] = useState(
    new Date().toISOString().slice(0, 10)
  );

  const { data: clients = [] } = useQuery({
    queryKey: ['clients-dropdown'],
    queryFn: async () => (await api.get('/clients')).data.clients as ClientRecord[],
  });

  useEffect(() => {
    if (!clientId && clients.length > 0) {
      setClientId(clients[0]._id);
    }
  }, [clients, clientId]);

  const { data } = useQuery({
    queryKey: ['tracker', clientId, year, month],
    enabled: Boolean(clientId),
    queryFn: async () => (await api.get(`/calendars/${clientId}/${year}/${month}`)).data,
  });

  const statusMutation = useMutation({
    mutationFn: (payload: {
      itemId: string;
      publishingStatus: 'POSTED' | 'NOT_POSTED';
      publishedUrl?: string;
      actualPublishedAt?: string;
    }) =>
      api.patch(`/calendars/items/${payload.itemId}/status`, {
        publishingStatus: payload.publishingStatus,
        publishedUrl: payload.publishedUrl,
        actualPublishedAt: payload.actualPublishedAt,
      }),
    onSuccess: () => {
      toast.success('Publishing status updated and metrics recalculated');
      queryClient.invalidateQueries({ queryKey: ['tracker', clientId, year, month] });
      queryClient.invalidateQueries({ queryKey: ['calendar'] });
      queryClient.invalidateQueries({ queryKey: ['admin-overview'] });
      queryClient.invalidateQueries({ queryKey: ['staff-overview'] });
      queryClient.invalidateQueries({ queryKey: ['client-metrics'] });
      queryClient.invalidateQueries({ queryKey: ['client-detail-metrics'] });
      queryClient.invalidateQueries({ queryKey: ['client-calendar-summary'] });
      setMarkModalItem(null);
    },
    onError: (err: any) => {
      toast.error(err?.response?.data?.message || 'Failed to update status');
    },
  });

  const items = (data?.items || []) as ContentItem[];
  const metrics = data?.metrics;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Content Posting Tracker</h1>
          <p className="text-sm text-slate-500">
            Mark deliverables as POSTED with live URLs to automatically update client dashboards.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
          <Select className="w-full sm:w-48" value={clientId} onChange={(e) => setClientId(e.target.value)}>
            {clients.map((c) => (
              <option key={c._id} value={c._id}>
                {c.businessName}
              </option>
            ))}
          </Select>
          <Select className="flex-1 sm:flex-none sm:w-32" value={month} onChange={(e) => setMonth(Number(e.target.value))}>
            {MONTHS.map((m) => (
              <option key={m.value} value={m.value}>
                {m.label}
              </option>
            ))}
          </Select>
          <Select className="w-24" value={year} onChange={(e) => setYear(Number(e.target.value))}>
            {[2024, 2025, 2026, 2027].map((y) => (
              <option key={y} value={y}>
                {y}
              </option>
            ))}
          </Select>
        </div>
      </div>

      {metrics && (
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
          <Card className="p-4">
            <div className="text-xs text-slate-500">Target Deliverables</div>
            <div className="text-xl font-bold mt-1">{metrics.totalDeliverables}</div>
          </Card>
          <Card className="p-4">
            <div className="text-xs text-slate-500">Posted</div>
            <div className="text-xl font-bold text-emerald-600 mt-1">{metrics.postedCount}</div>
          </Card>
          <Card className="p-4">
            <div className="text-xs text-slate-500">Pending</div>
            <div className="text-xl font-bold text-amber-600 mt-1">{metrics.pendingCount}</div>
          </Card>
          <Card className="p-4">
            <div className="text-xs text-zinc-500">Completion</div>
            <div className="text-xl font-bold text-rose-600 mt-1 tabular-nums">
              {metrics.completionPercentage}%
            </div>
          </Card>
        </div>
      )}

      <Card className="overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 text-xs font-semibold text-slate-600 border-b border-slate-200">
              <tr>
                <th className="px-6 py-3">Scheduled Date</th>
                <th className="px-6 py-3">Title</th>
                <th className="px-6 py-3">Type</th>
                <th className="px-6 py-3">Status</th>
                <th className="px-6 py-3">Published URL</th>
                <th className="px-6 py-3 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {items.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-6 py-8 text-center text-slate-500">
                    No content items scheduled for this month.
                  </td>
                </tr>
              ) : (
                items.map((item) => (
                  <tr key={item._id} className="hover:bg-slate-50">
                    <td className="px-6 py-3.5 text-slate-600">
                      {formatDate(item.publishingDate)}
                    </td>
                    <td className="px-6 py-3.5 font-medium text-slate-900">
                      {item.title}
                      <div className="text-[11px] text-slate-400">{item.contentCode}</div>
                    </td>
                    <td className="px-6 py-3.5">
                      <Badge variant="info">{item.contentType}</Badge>
                    </td>
                    <td className="px-6 py-3.5">
                      <Badge variant={item.publishingStatus === 'POSTED' ? 'success' : 'warning'}>
                        {item.publishingStatus === 'POSTED' ? 'POSTED' : 'NOT POSTED'}
                      </Badge>
                    </td>
                    <td className="px-6 py-3.5">
                      {item.publishedUrl ? (
                        <a
                          href={item.publishedUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="text-xs font-medium text-rose-600 hover:underline"
                        >
                          View Link ↗
                        </a>
                      ) : (
                        <span className="text-xs text-slate-400">—</span>
                      )}
                    </td>
                    <td className="px-6 py-3.5 text-right">
                      {item.publishingStatus === 'NOT_POSTED' ? (
                        <Button
                          size="sm"
                          variant="secondary"
                          onClick={() => {
                            setMarkModalItem(item);
                            setPublishedUrl('');
                            setActualPublishedAt(new Date().toISOString().slice(0, 10));
                          }}
                        >
                          <CheckCircle2 className="h-3.5 w-3.5" /> Mark Posted
                        </Button>
                      ) : (
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() =>
                            statusMutation.mutate({
                              itemId: item._id,
                              publishingStatus: 'NOT_POSTED',
                            })
                          }
                        >
                          <RotateCcw className="h-3.5 w-3.5" /> Revert
                        </Button>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </Card>

      <Modal
        open={Boolean(markModalItem)}
        onClose={() => setMarkModalItem(null)}
        title={`Mark "${markModalItem?.title}" as Posted`}
        maxWidth="max-w-md"
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (!markModalItem) return;
            statusMutation.mutate({
              itemId: markModalItem._id,
              publishingStatus: 'POSTED',
              publishedUrl,
              actualPublishedAt,
            });
          }}
          className="space-y-4"
        >
          <div>
            <Label>Actual Publishing Date *</Label>
            <Input
              type="date"
              required
              value={actualPublishedAt}
              onChange={(e) => setActualPublishedAt(e.target.value)}
            />
          </div>
          <div>
            <Label>Published Instagram / Social URL</Label>
            <Input
              type="url"
              value={publishedUrl}
              onChange={(e) => setPublishedUrl(e.target.value)}
              placeholder="https://instagram.com/p/..."
            />
          </div>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => setMarkModalItem(null)}>
              Cancel
            </Button>
            <Button type="submit" variant="secondary" disabled={statusMutation.isPending}>
              Confirm Posted
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
