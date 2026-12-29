import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { toast } from 'sonner';
import { CheckCircle, Pencil, Plus, Send } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { api, uploadFile } from '../lib/api';
import { calculateEngagementRate } from '../lib/calculations';
import { getMonthName, MONTHS } from '../lib/utils';
import { DocumentShareActions } from '../components/DocumentShareActions';
import { Badge, Button, Card, Input, Label, Modal, Select, Textarea } from '../components/ui';
import { ClientRecord, PerformanceReport } from '../types';

export function PerformanceReportsPage() {
  const { user } = useAuth();
  const [searchParams] = useSearchParams();
  const queryClient = useQueryClient();
  const now = new Date();

  const isClient = user?.role === 'CLIENT';
  const canEdit = user?.role === 'ADMIN' || user?.role === 'STAFF';

  const [filterClientId, setFilterClientId] = useState(searchParams.get('clientId') || '');
  const [filterYear, setFilterYear] = useState<string>('');
  const [selectedReport, setSelectedReport] = useState<PerformanceReport | null>(null);
  const [builderOpen, setBuilderOpen] = useState(false);

  const [form, setForm] = useState({
    clientId: '',
    month: now.getMonth() + 1,
    year: now.getFullYear(),
    dataSource: 'MANUAL' as 'MANUAL' | 'IMPORTED',
    totalViews: 0,
    totalReach: 0,
    totalInteractions: 0,
    totalFollowers: 0,
    followersGained: 0,
    followersLost: 0,
    profileVisits: 0,
    websiteLinkTaps: 0,
    likes: 0,
    comments: 0,
    shares: 0,
    saves: 0,
    engagementRate: 0,
    totalReels: 0,
    totalCarouselPosts: 0,
    totalStaticPosts: 0,
    topPerformingContent: '',
    bestPerformingReel: '',
    bestPerformingPost: '',
    whatPerformedWell: '',
    whatNeedsImprovement: '',
    audienceObservations: '',
    contentInsights: '',
    recommendations: '',
    screenshots: [] as string[],
  });

  const { data: clients = [] } = useQuery({
    queryKey: ['clients-dropdown'],
    enabled: !isClient,
    queryFn: async () => (await api.get('/clients')).data.clients as ClientRecord[],
  });

  useEffect(() => {
    if (!isClient && !form.clientId && clients.length > 0) {
      setForm((prev) => ({ ...prev, clientId: filterClientId || clients[0]._id }));
    }
  }, [clients, isClient, filterClientId, form.clientId]);

  const { data: reports = [], isLoading } = useQuery({
    queryKey: ['reports', filterClientId, filterYear],
    queryFn: async () => {
      const res = await api.get('/reports', {
        params: {
          clientId: filterClientId || undefined,
          year: filterYear || undefined,
        },
      });
      return res.data.reports as PerformanceReport[];
    },
  });

  const saveReportMutation = useMutation({
    mutationFn: (status: 'DRAFT' | 'SUBMITTED' | 'PUBLISHED') =>
      api.post('/reports', {
        clientId: form.clientId,
        month: form.month,
        year: form.year,
        dataSource: form.dataSource,
        status,
        accountPerformance: {
          totalViews: form.totalViews,
          totalReach: form.totalReach,
          totalInteractions: form.totalInteractions,
          totalFollowers: form.totalFollowers,
          followersGained: form.followersGained,
          followersLost: form.followersLost,
          profileVisits: form.profileVisits,
          websiteLinkTaps: form.websiteLinkTaps,
        },
        engagement: {
          likes: form.likes,
          comments: form.comments,
          shares: form.shares,
          saves: form.saves,
          engagementRate: form.engagementRate,
        },
        contentPerformance: {
          totalReels: form.totalReels,
          totalCarouselPosts: form.totalCarouselPosts,
          totalStaticPosts: form.totalStaticPosts,
          topPerformingContent: form.topPerformingContent,
          bestPerformingReel: form.bestPerformingReel,
          bestPerformingPost: form.bestPerformingPost,
        },
        observations: {
          whatPerformedWell: form.whatPerformedWell,
          whatNeedsImprovement: form.whatNeedsImprovement,
          audienceObservations: form.audienceObservations,
          contentInsights: form.contentInsights,
          recommendations: form.recommendations,
        },
        screenshots: form.screenshots,
      }),
    onSuccess: (_res, status) => {
      toast.success(`Report saved as ${status}`);
      queryClient.invalidateQueries({ queryKey: ['reports'] });
      queryClient.invalidateQueries({ queryKey: ['admin-overview'] });
      queryClient.invalidateQueries({ queryKey: ['staff-overview'] });
      setBuilderOpen(false);
    },
    onError: (err: any) => {
      toast.error(err?.response?.data?.message || 'Failed to save report');
    },
  });

  const statusMutation = useMutation({
    mutationFn: ({ id, status }: { id: string; status: 'APPROVED' | 'PUBLISHED' }) =>
      api.patch(`/reports/${id}/status`, { status }),
    onSuccess: () => {
      toast.success('Report status updated');
      queryClient.invalidateQueries({ queryKey: ['reports'] });
      queryClient.invalidateQueries({ queryKey: ['admin-overview'] });
      queryClient.invalidateQueries({ queryKey: ['staff-overview'] });
    },
  });

  const handleScreenshotUpload = async (file?: File) => {
    if (!file) return;
    try {
      const url = await uploadFile(file, 'report-screenshots');
      setForm((prev) => ({ ...prev, screenshots: [...prev.screenshots, url] }));
      toast.success('Screenshot uploaded');
    } catch {
      toast.error('Upload failed');
    }
  };

  const openEditReport = (r: PerformanceReport) => {
    const cid = typeof r.clientId === 'object' ? r.clientId._id : r.clientId;
    setForm({
      clientId: cid,
      month: r.month,
      year: r.year,
      dataSource: r.dataSource,
      totalViews: r.accountPerformance.totalViews,
      totalReach: r.accountPerformance.totalReach,
      totalInteractions: r.accountPerformance.totalInteractions,
      totalFollowers: r.accountPerformance.totalFollowers,
      followersGained: r.accountPerformance.followersGained,
      followersLost: r.accountPerformance.followersLost,
      profileVisits: r.accountPerformance.profileVisits,
      websiteLinkTaps: r.accountPerformance.websiteLinkTaps,
      likes: r.engagement.likes,
      comments: r.engagement.comments,
      shares: r.engagement.shares,
      saves: r.engagement.saves,
      engagementRate:
        r.engagement.engagementRate ??
        calculateEngagementRate({
          likes: r.engagement.likes,
          comments: r.engagement.comments,
          shares: r.engagement.shares,
          saves: r.engagement.saves,
          reach: r.accountPerformance.totalReach,
        }) ??
        0,
      totalReels: r.contentPerformance.totalReels,
      totalCarouselPosts: r.contentPerformance.totalCarouselPosts,
      totalStaticPosts: r.contentPerformance.totalStaticPosts,
      topPerformingContent: r.contentPerformance.topPerformingContent || '',
      bestPerformingReel: r.contentPerformance.bestPerformingReel || '',
      bestPerformingPost: r.contentPerformance.bestPerformingPost || '',
      whatPerformedWell: r.observations.whatPerformedWell || '',
      whatNeedsImprovement: r.observations.whatNeedsImprovement || '',
      audienceObservations: r.observations.audienceObservations || '',
      contentInsights: r.observations.contentInsights || '',
      recommendations: r.observations.recommendations || '',
      screenshots: r.screenshots || [],
    });
    setBuilderOpen(true);
  };

  const chartData = selectedReport
    ? [
        { name: 'Likes', value: selectedReport.engagement.likes },
        { name: 'Comments', value: selectedReport.engagement.comments },
        { name: 'Shares', value: selectedReport.engagement.shares },
        { name: 'Saves', value: selectedReport.engagement.saves },
      ]
    : [];

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Performance Reports</h1>
          <p className="text-sm text-slate-500">
            Monthly Instagram analytics, insights, and branded PDF reports.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
          {!isClient && (
            <Select
              className="w-full sm:w-44"
              value={filterClientId}
              onChange={(e) => setFilterClientId(e.target.value)}
            >
              <option value="">All Clients</option>
              {clients.map((c) => (
                <option key={c._id} value={c._id}>
                  {c.businessName}
                </option>
              ))}
            </Select>
          )}
          <Select
            className="w-28"
            value={filterYear}
            onChange={(e) => setFilterYear(e.target.value)}
          >
            <option value="">All Years</option>
            {[2024, 2025, 2026, 2027].map((y) => (
              <option key={y} value={y}>
                {y}
              </option>
            ))}
          </Select>
          {canEdit && (
            <Button onClick={() => setBuilderOpen(true)}>
              <Plus className="h-4 w-4" /> Create Report
            </Button>
          )}
        </div>
      </div>

      {/* Reports List */}
      <Card className="overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 text-xs font-semibold text-slate-600 border-b border-slate-200">
              <tr>
                <th className="px-6 py-3">Period</th>
                {!isClient && <th className="px-6 py-3">Client</th>}
                <th className="px-6 py-3">Reach / Views</th>
                <th className="px-6 py-3">Followers</th>
                <th className="px-6 py-3">Status</th>
                <th className="px-6 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {isLoading ? (
                <tr>
                  <td colSpan={6} className="px-6 py-8 text-center text-slate-500">
                    Loading reports...
                  </td>
                </tr>
              ) : reports.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-6 py-8 text-center text-slate-500">
                    No performance reports available.
                  </td>
                </tr>
              ) : (
                reports.map((r) => {
                  const clientName =
                    typeof r.clientId === 'object' ? r.clientId.businessName : 'Client';
                  return (
                    <tr key={r._id} className="hover:bg-slate-50">
                      <td className="px-6 py-4 font-semibold text-slate-900">
                        {getMonthName(r.month)} {r.year}
                      </td>
                      {!isClient && <td className="px-6 py-4 text-slate-700">{clientName}</td>}
                      <td className="px-6 py-4 text-slate-600">
                        {r.accountPerformance.totalReach.toLocaleString()} reach /{' '}
                        {r.accountPerformance.totalViews.toLocaleString()} views
                      </td>
                      <td className="px-6 py-4 text-slate-600">
                        {r.accountPerformance.totalFollowers.toLocaleString()} (
                        <span className="text-emerald-600">
                          +{r.accountPerformance.followersGained}
                        </span>
                        )
                      </td>
                      <td className="px-6 py-4">
                        <Badge
                          variant={
                            r.status === 'PUBLISHED'
                              ? 'success'
                              : r.status === 'SUBMITTED'
                                ? 'info'
                                : 'warning'
                          }
                        >
                          {r.status}
                        </Badge>
                      </td>
                      <td className="px-6 py-4 text-right space-x-2">
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => setSelectedReport(r)}
                        >
                          View
                        </Button>
                        {canEdit && r.status !== 'PUBLISHED' && (
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => openEditReport(r)}
                          >
                            <Pencil className="h-3.5 w-3.5" /> Edit
                          </Button>
                        )}
                        <DocumentShareActions
                          clientId={typeof r.clientId === 'object' ? r.clientId._id : r.clientId}
                          documentType="PERFORMANCE_REPORT"
                          month={r.month}
                          year={r.year}
                          reportId={r._id}
                          downloadPath={`/reports/${r._id}/pdf`}
                          downloadFilename={`ROXFLOW-Report-${r.year}-${String(r.month).padStart(2, '0')}.pdf`}
                          canShare={canEdit}
                          compact
                        />
                        {user?.role === 'ADMIN' && r.status !== 'PUBLISHED' && (
                          <Button
                            size="sm"
                            variant="secondary"
                            onClick={() =>
                              statusMutation.mutate({ id: r._id, status: 'PUBLISHED' })
                            }
                          >
                            <CheckCircle className="h-3.5 w-3.5" /> Publish
                          </Button>
                        )}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </Card>

      {/* Report Detail Preview Modal */}
      <Modal
        open={Boolean(selectedReport)}
        onClose={() => setSelectedReport(null)}
        title={
          selectedReport
            ? `Performance Report — ${getMonthName(selectedReport.month)} ${selectedReport.year}`
            : ''
        }
        maxWidth="max-w-3xl"
      >
        {selectedReport && (
          <div className="space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <Badge variant="info">
                Source: {selectedReport.dataSource === 'MANUAL' ? 'Manually Entered' : 'Imported'}
              </Badge>
              <DocumentShareActions
                clientId={
                  typeof selectedReport.clientId === 'object'
                    ? selectedReport.clientId._id
                    : selectedReport.clientId
                }
                documentType="PERFORMANCE_REPORT"
                month={selectedReport.month}
                year={selectedReport.year}
                reportId={selectedReport._id}
                downloadPath={`/reports/${selectedReport._id}/pdf`}
                downloadFilename={`ROXFLOW-Report-${selectedReport.year}-${String(selectedReport.month).padStart(2, '0')}.pdf`}
                canShare={canEdit}
                compact
              />
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <Card className="p-3">
                <div className="text-[11px] text-slate-500">Total Views</div>
                <div className="text-lg font-bold">
                  {selectedReport.accountPerformance.totalViews.toLocaleString()}
                </div>
              </Card>
              <Card className="p-3">
                <div className="text-[11px] text-slate-500">Total Reach</div>
                <div className="text-lg font-bold">
                  {selectedReport.accountPerformance.totalReach.toLocaleString()}
                </div>
              </Card>
              <Card className="p-3">
                <div className="text-[11px] text-slate-500">Followers Gained</div>
                <div className="text-lg font-bold text-emerald-600">
                  +{selectedReport.accountPerformance.followersGained.toLocaleString()}
                </div>
              </Card>
              <Card className="p-3">
                <div className="text-[11px] text-slate-500">Website Taps</div>
                <div className="text-lg font-bold">
                  {selectedReport.accountPerformance.websiteLinkTaps.toLocaleString()}
                </div>
              </Card>
            </div>

            <div className="h-52 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={chartData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis dataKey="name" fontSize={12} />
                  <YAxis fontSize={12} />
                  <Tooltip />
                  <Bar dataKey="value" fill="#2563eb" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>

            {selectedReport.observations.whatPerformedWell && (
              <div>
                <div className="text-xs font-semibold text-slate-900">What Performed Well</div>
                <p className="text-sm text-slate-600 mt-1">
                  {selectedReport.observations.whatPerformedWell}
                </p>
              </div>
            )}
            {selectedReport.observations.recommendations && (
              <div>
                <div className="text-xs font-semibold text-slate-900">
                  Recommendations for Next Month
                </div>
                <p className="text-sm text-slate-600 mt-1">
                  {selectedReport.observations.recommendations}
                </p>
              </div>
            )}
          </div>
        )}
      </Modal>

      {/* Create / Edit Report Modal */}
      <Modal
        open={builderOpen}
        onClose={() => setBuilderOpen(false)}
        title="Create Monthly Performance Report"
        maxWidth="max-w-3xl"
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            saveReportMutation.mutate('SUBMITTED');
          }}
          className="space-y-5"
        >
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <Label>Client *</Label>
              <Select
                value={form.clientId}
                onChange={(e) => setForm({ ...form, clientId: e.target.value })}
              >
                {clients.map((c) => (
                  <option key={c._id} value={c._id}>
                    {c.businessName}
                  </option>
                ))}
              </Select>
            </div>
            <div>
              <Label>Month *</Label>
              <Select
                value={form.month}
                onChange={(e) => setForm({ ...form, month: Number(e.target.value) })}
              >
                {MONTHS.map((m) => (
                  <option key={m.value} value={m.value}>
                    {m.label}
                  </option>
                ))}
              </Select>
            </div>
            <div>
              <Label>Year *</Label>
              <Select
                value={form.year}
                onChange={(e) => setForm({ ...form, year: Number(e.target.value) })}
              >
                {[2024, 2025, 2026, 2027].map((y) => (
                  <option key={y} value={y}>
                    {y}
                  </option>
                ))}
              </Select>
            </div>
          </div>

          <div className="border-t border-slate-100 pt-3">
            <div className="text-xs font-semibold text-slate-900 mb-2">Account Performance</div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              {[
                ['totalViews', 'Total Views'],
                ['totalReach', 'Total Reach'],
                ['totalInteractions', 'Interactions'],
                ['totalFollowers', 'Total Followers'],
                ['followersGained', 'Followers Gained'],
                ['followersLost', 'Followers Lost'],
                ['profileVisits', 'Profile Visits'],
                ['websiteLinkTaps', 'Website Taps'],
              ].map(([key, label]) => (
                <div key={key}>
                  <Label>{label}</Label>
                  <Input
                    type="number"
                    min={0}
                    value={(form as any)[key]}
                    onChange={(e) => setForm({ ...form, [key]: Number(e.target.value) })}
                  />
                </div>
              ))}
            </div>
          </div>

          <div className="border-t border-slate-100 pt-3">
            <div className="text-xs font-semibold text-slate-900 mb-2">Engagement</div>
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
              {[
                ['likes', 'Likes'],
                ['comments', 'Comments'],
                ['shares', 'Shares'],
                ['saves', 'Saves'],
                ['engagementRate', 'Eng. Rate (%)'],
              ].map(([key, label]) => (
                <div key={key}>
                  <Label>{label}</Label>
                  <Input
                    type="number"
                    step="0.01"
                    min={0}
                    value={(form as any)[key]}
                    onChange={(e) => setForm({ ...form, [key]: Number(e.target.value) })}
                  />
                </div>
              ))}
            </div>
          </div>

          <div className="border-t border-slate-100 pt-3 space-y-3">
            <div className="text-xs font-semibold text-slate-900">Observations & Insights</div>
            <div>
              <Label>What Performed Well</Label>
              <Textarea
                rows={2}
                value={form.whatPerformedWell}
                onChange={(e) => setForm({ ...form, whatPerformedWell: e.target.value })}
              />
            </div>
            <div>
              <Label>What Needs Improvement</Label>
              <Textarea
                rows={2}
                value={form.whatNeedsImprovement}
                onChange={(e) => setForm({ ...form, whatNeedsImprovement: e.target.value })}
              />
            </div>
            <div>
              <Label>Recommendations for Next Month</Label>
              <Textarea
                rows={2}
                value={form.recommendations}
                onChange={(e) => setForm({ ...form, recommendations: e.target.value })}
              />
            </div>
            <div>
              <Label>Upload Analytics Screenshots</Label>
              <input
                type="file"
                accept="image/*"
                onChange={(e) => handleScreenshotUpload(e.target.files?.[0])}
                className="text-xs text-slate-600"
              />
              {form.screenshots.length > 0 && (
                <div className="text-xs text-emerald-600 mt-1">
                  {form.screenshots.length} screenshot(s) attached
                </div>
              )}
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => saveReportMutation.mutate('DRAFT')}
              disabled={saveReportMutation.isPending}
            >
              Save Draft
            </Button>
            {user?.role === 'ADMIN' && (
              <Button
                type="button"
                variant="secondary"
                onClick={() => saveReportMutation.mutate('PUBLISHED')}
                disabled={saveReportMutation.isPending}
              >
                Save & Publish
              </Button>
            )}
            <Button type="submit" disabled={saveReportMutation.isPending}>
              <Send className="h-3.5 w-3.5" /> Submit for Review
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
