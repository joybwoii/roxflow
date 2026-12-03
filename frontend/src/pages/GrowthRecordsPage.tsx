import React, { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { toast } from 'sonner';
import {
  AlertTriangle,
  ArrowDownRight,
  ArrowUpRight,
  Copy,
  ExternalLink,
  History,
  Minus,
  Pencil,
  Plus,
  TrendingUp,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { api, uploadFile } from '../lib/api';
import { formatDate, getMonthName, MONTHS } from '../lib/utils';
import { Badge, Button, Card, Input, Label, Modal, Select, Textarea } from '../components/ui';
import { ClientGrowthRecord, ClientRecord, GrowthComparison, MetricDelta } from '../types';

function DeltaBadge({ metric }: { metric?: MetricDelta }) {
  if (!metric || metric.direction === 'unavailable' || metric.delta === null) {
    return <span className="text-xs font-medium text-zinc-400">No baseline</span>;
  }

  if (metric.direction === 'up') {
    return (
      <span className="inline-flex items-center gap-0.5 text-xs font-semibold text-emerald-600">
        <ArrowUpRight className="h-3.5 w-3.5" />+{metric.delta.toLocaleString()}
        {metric.percent !== null ? ` (${metric.percent > 0 ? '+' : ''}${metric.percent}%)` : ''}
      </span>
    );
  }

  if (metric.direction === 'down') {
    return (
      <span className="inline-flex items-center gap-0.5 text-xs font-semibold text-rose-600">
        <ArrowDownRight className="h-3.5 w-3.5" />
        {metric.delta.toLocaleString()}
        {metric.percent !== null ? ` (${metric.percent}%)` : ''}
      </span>
    );
  }

  return (
    <span className="inline-flex items-center gap-0.5 text-xs font-semibold text-zinc-500">
      <Minus className="h-3.5 w-3.5" /> 0 (0%)
    </span>
  );
}

const emptyForm = (clientId = '', month = new Date().getMonth() + 1, year = new Date().getFullYear()) => ({
  clientId,
  reportingMonth: month,
  reportingYear: year,
  recordDate: new Date().toISOString().slice(0, 10),
  instagramUsername: '',
  followers: '',
  followersGained: '',
  followersLost: '',
  netFollowerGrowth: '',
  postsPublished: '',
  reelsPublished: '',
  carouselsPublished: '',
  staticPostsPublished: '',
  storySetsPublished: '',
  views: '',
  reach: '',
  accountsEngaged: '',
  profileVisits: '',
  websiteClicks: '',
  likes: '',
  comments: '',
  shares: '',
  saves: '',
  engagementRate: '',
  bestTitle: '',
  bestFormat: 'REEL' as 'REEL' | 'CAROUSEL' | 'STATIC' | 'STORY' | 'OTHER',
  bestUrl: '',
  bestViews: '',
  bestReach: '',
  bestEngagement: '',
  bestLikes: '',
  bestComments: '',
  bestShares: '',
  bestSaves: '',
  bestThumbnailUrl: '',
  insightsScreenshots: [] as string[],
  staffObservations: '',
  performanceAnalysis: '',
  recommendations: '',
  editSummary: '',
});

export function GrowthRecordsPage() {
  const { user } = useAuth();
  const [searchParams] = useSearchParams();
  const queryClient = useQueryClient();
  const isAdmin = user?.role === 'ADMIN';
  const now = new Date();

  const [tab, setTab] = useState<'overview' | 'records' | 'top-content' | 'admin-overview'>('overview');
  const [clientId, setClientId] = useState(searchParams.get('clientId') || '');
  const [range, setRange] = useState<'3m' | '6m' | '12m' | 'custom'>('12m');
  const [startMonth, setStartMonth] = useState(1);
  const [startYear, setStartYear] = useState(now.getFullYear());
  const [endMonth, setEndMonth] = useState(now.getMonth() + 1);
  const [endYear, setEndYear] = useState(now.getFullYear());

  // Admin overview filters
  const [adminMonth, setAdminMonth] = useState(now.getMonth() + 1);
  const [adminYear, setAdminYear] = useState(now.getFullYear());
  const [adminFilterClient, setAdminFilterClient] = useState('');

  // Modal state
  const [modalOpen, setModalOpen] = useState(false);
  const [editingRecord, setEditingRecord] = useState<ClientGrowthRecord | null>(null);
  const [form, setForm] = useState(emptyForm());

  const { data: clients = [] } = useQuery({
    queryKey: ['clients-dropdown'],
    queryFn: async () => (await api.get('/clients')).data.clients as ClientRecord[],
  });

  useEffect(() => {
    if (!clientId && clients.length > 0) {
      setClientId(clients[0]._id);
    }
  }, [clients, clientId]);

  const { data: growthData, isLoading } = useQuery({
    queryKey: ['growth-records', clientId, range, startMonth, startYear, endMonth, endYear],
    enabled: Boolean(clientId),
    queryFn: async () => {
      const res = await api.get('/growth-records', {
        params: {
          clientId,
          range,
          startMonth: range === 'custom' ? startMonth : undefined,
          startYear: range === 'custom' ? startYear : undefined,
          endMonth: range === 'custom' ? endMonth : undefined,
          endYear: range === 'custom' ? endYear : undefined,
        },
      });
      return res.data as {
        records: ClientGrowthRecord[];
        latest: ClientGrowthRecord | null;
        previous: ClientGrowthRecord | null;
        comparison: GrowthComparison | null;
      };
    },
  });

  const { data: adminOverview } = useQuery({
    queryKey: ['growth-admin-overview', adminMonth, adminYear, adminFilterClient],
    enabled: isAdmin && tab === 'admin-overview',
    queryFn: async () =>
      (
        await api.get('/growth-records/admin/overview', {
          params: {
            month: adminMonth,
            year: adminYear,
            clientId: adminFilterClient || undefined,
          },
        })
      ).data,
  });

  const saveMutation = useMutation({
    mutationFn: async (status: 'DRAFT' | 'SAVED') => {
      const payload = {
        clientId: form.clientId || clientId,
        reportingMonth: Number(form.reportingMonth),
        reportingYear: Number(form.reportingYear),
        recordDate: form.recordDate,
        instagramUsername: form.instagramUsername,
        status,
        followers: form.followers,
        followersGained: form.followersGained,
        followersLost: form.followersLost,
        netFollowerGrowth: form.netFollowerGrowth,
        postsPublished: form.postsPublished,
        reelsPublished: form.reelsPublished,
        carouselsPublished: form.carouselsPublished,
        staticPostsPublished: form.staticPostsPublished,
        storySetsPublished: form.storySetsPublished,
        views: form.views,
        reach: form.reach,
        accountsEngaged: form.accountsEngaged,
        profileVisits: form.profileVisits,
        websiteClicks: form.websiteClicks,
        likes: form.likes,
        comments: form.comments,
        shares: form.shares,
        saves: form.saves,
        engagementRate: form.engagementRate,
        bestPerformingContent: form.bestTitle
          ? {
              title: form.bestTitle,
              format: form.bestFormat,
              url: form.bestUrl,
              views: form.bestViews,
              reach: form.bestReach,
              engagement: form.bestEngagement,
              likes: form.bestLikes,
              comments: form.bestComments,
              shares: form.bestShares,
              saves: form.bestSaves,
              thumbnailUrl: form.bestThumbnailUrl,
            }
          : undefined,
        insightsScreenshots: form.insightsScreenshots,
        staffObservations: form.staffObservations,
        performanceAnalysis: form.performanceAnalysis,
        recommendations: form.recommendations,
        editSummary: form.editSummary || 'Updated monthly metrics',
      };

      if (editingRecord) {
        return api.patch(`/growth-records/${editingRecord._id}`, payload);
      }
      return api.post('/growth-records', payload);
    },
    onSuccess: (_res, status) => {
      toast.success(
        editingRecord
          ? 'Monthly growth record updated'
          : status === 'DRAFT'
            ? 'Growth record saved as draft'
            : 'Monthly growth record saved'
      );
      queryClient.invalidateQueries({ queryKey: ['growth-records'] });
      queryClient.invalidateQueries({ queryKey: ['growth-admin-overview'] });
      setModalOpen(false);
    },
    onError: (err: any) => {
      toast.error(err?.response?.data?.message || 'Failed to save growth record');
    },
  });

  const toggleClientVisibility = useMutation({
    mutationFn: ({ targetClientId, show }: { targetClientId: string; show: boolean }) =>
      api.patch(`/clients/${targetClientId}`, { showGrowthSummaryToClient: show }),
    onSuccess: () => {
      toast.success('Client dashboard growth visibility updated');
      queryClient.invalidateQueries({ queryKey: ['growth-admin-overview'] });
    },
  });

  const loadPreviousTemplate = async () => {
    if (!clientId) return;
    try {
      const res = await api.get(`/growth-records/${clientId}/template`);
      const tpl = res.data.template;
      setForm((prev) => ({
        ...prev,
        instagramUsername: tpl.instagramUsername || prev.instagramUsername,
      }));
      toast.success(
        tpl.previousPeriod
          ? `Template metadata loaded from ${getMonthName(tpl.previousPeriod.month)} ${tpl.previousPeriod.year} (metrics left blank for fresh entry)`
          : 'Loaded client Instagram handle'
      );
    } catch {
      toast.error('Failed to load template');
    }
  };

  const openCreateModal = () => {
    setEditingRecord(null);
    const selectedClient = clients.find((c) => c._id === clientId);
    const handle = selectedClient?.instagramUrl
      ? selectedClient.instagramUrl.replace(/\/+$/, '').split('/').pop() || ''
      : '';
    const f = emptyForm(clientId, now.getMonth() + 1, now.getFullYear());
    f.instagramUsername = handle;
    setForm(f);
    setModalOpen(true);
  };

  const openEditModal = (r: ClientGrowthRecord) => {
    setEditingRecord(r);
    setForm({
      clientId: r.clientId,
      reportingMonth: r.reportingMonth,
      reportingYear: r.reportingYear,
      recordDate: r.recordDate ? r.recordDate.slice(0, 10) : new Date().toISOString().slice(0, 10),
      instagramUsername: r.instagramUsername,
      followers: r.followers !== undefined ? String(r.followers) : '',
      followersGained: r.followersGained !== undefined ? String(r.followersGained) : '',
      followersLost: r.followersLost !== undefined ? String(r.followersLost) : '',
      netFollowerGrowth: r.netFollowerGrowth !== undefined ? String(r.netFollowerGrowth) : '',
      postsPublished: r.postsPublished !== undefined ? String(r.postsPublished) : '',
      reelsPublished: r.reelsPublished !== undefined ? String(r.reelsPublished) : '',
      carouselsPublished: r.carouselsPublished !== undefined ? String(r.carouselsPublished) : '',
      staticPostsPublished:
        r.staticPostsPublished !== undefined ? String(r.staticPostsPublished) : '',
      storySetsPublished: r.storySetsPublished !== undefined ? String(r.storySetsPublished) : '',
      views: r.views !== undefined ? String(r.views) : '',
      reach: r.reach !== undefined ? String(r.reach) : '',
      accountsEngaged: r.accountsEngaged !== undefined ? String(r.accountsEngaged) : '',
      profileVisits: r.profileVisits !== undefined ? String(r.profileVisits) : '',
      websiteClicks: r.websiteClicks !== undefined ? String(r.websiteClicks) : '',
      likes: r.likes !== undefined ? String(r.likes) : '',
      comments: r.comments !== undefined ? String(r.comments) : '',
      shares: r.shares !== undefined ? String(r.shares) : '',
      saves: r.saves !== undefined ? String(r.saves) : '',
      engagementRate: r.engagementRate !== undefined ? String(r.engagementRate) : '',
      bestTitle: r.bestPerformingContent?.title || '',
      bestFormat: r.bestPerformingContent?.format || 'REEL',
      bestUrl: r.bestPerformingContent?.url || '',
      bestViews:
        r.bestPerformingContent?.views !== undefined ? String(r.bestPerformingContent.views) : '',
      bestReach:
        r.bestPerformingContent?.reach !== undefined ? String(r.bestPerformingContent.reach) : '',
      bestEngagement:
        r.bestPerformingContent?.engagement !== undefined
          ? String(r.bestPerformingContent.engagement)
          : '',
      bestLikes:
        r.bestPerformingContent?.likes !== undefined ? String(r.bestPerformingContent.likes) : '',
      bestComments:
        r.bestPerformingContent?.comments !== undefined
          ? String(r.bestPerformingContent.comments)
          : '',
      bestShares:
        r.bestPerformingContent?.shares !== undefined
          ? String(r.bestPerformingContent.shares)
          : '',
      bestSaves:
        r.bestPerformingContent?.saves !== undefined ? String(r.bestPerformingContent.saves) : '',
      bestThumbnailUrl: r.bestPerformingContent?.thumbnailUrl || '',
      insightsScreenshots: r.insightsScreenshots || [],
      staffObservations: r.staffObservations || '',
      performanceAnalysis: r.performanceAnalysis || '',
      recommendations: r.recommendations || '',
      editSummary: '',
    });
    setModalOpen(true);
  };

  const handleScreenshotUpload = async (file?: File) => {
    if (!file) return;
    try {
      const url = await uploadFile(file, 'growth-insights');
      setForm((prev) => ({
        ...prev,
        insightsScreenshots: [...prev.insightsScreenshots, url],
      }));
      toast.success('Insights screenshot uploaded');
    } catch {
      toast.error('Upload failed');
    }
  };

  const records = growthData?.records || [];
  const latest = growthData?.latest;
  const previous = growthData?.previous;
  const comparison = growthData?.comparison;

  const chartData = records
    .filter((r) => r.status === 'SAVED')
    .map((r) => ({
      period: `${getMonthName(r.reportingMonth).slice(0, 3)} ${r.reportingYear}`,
      followers: r.followers ?? null,
      views: r.views ?? null,
      reach: r.reach ?? null,
      profileVisits: r.profileVisits ?? null,
      accountsEngaged: r.accountsEngaged ?? null,
    }));

  return (
    <div className="space-y-6">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-zinc-900">
            Client Growth Records & Monthly Metrics
          </h1>
          <p className="text-sm text-zinc-500">
            Historical Instagram growth tracking, month-over-month comparisons, and top content
            history.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 w-full lg:w-auto">
          {tab !== 'admin-overview' && (
            <Select
              className="w-full sm:w-52"
              value={clientId}
              onChange={(e) => setClientId(e.target.value)}
            >
              {clients.map((c) => (
                <option key={c._id} value={c._id}>
                  {c.businessName}
                </option>
              ))}
            </Select>
          )}
          <Button variant="secondary" onClick={openCreateModal} disabled={!clientId}>
            <Plus className="h-4 w-4" /> New Monthly Record
          </Button>
        </div>
      </div>

      {/* Sub-navigation Tabs */}
      <div className="flex flex-wrap items-center gap-2">
        {[
          { id: 'overview', label: 'Growth Overview & Charts' },
          { id: 'records', label: 'Monthly Records History' },
          { id: 'top-content', label: 'Top-Performing Content' },
          ...(isAdmin ? [{ id: 'admin-overview', label: 'Admin All-Client Overview' }] : []),
        ].map((t) => (
          <button
            key={t.id}
            onClick={() => setTab(t.id as any)}
            className={`rounded-full px-4 py-2 text-xs font-semibold transition-colors cursor-pointer ${
              tab === t.id
                ? 'bg-zinc-900 text-white'
                : 'bg-white border border-zinc-200 text-zinc-700 hover:bg-zinc-50'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* TAB 1: GROWTH OVERVIEW & CHARTS */}
      {tab === 'overview' && (
        <div className="space-y-6">
          {/* Range Filters */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              {[
                { id: '3m', label: '3 Months' },
                { id: '6m', label: '6 Months' },
                { id: '12m', label: '12 Months' },
                { id: 'custom', label: 'Custom Range' },
              ].map((r) => (
                <button
                  key={r.id}
                  onClick={() => setRange(r.id as any)}
                  className={`rounded-full px-3.5 py-1.5 text-xs font-semibold cursor-pointer ${
                    range === r.id
                      ? 'bg-rose-600 text-white'
                      : 'bg-white border border-zinc-200 text-zinc-600 hover:bg-zinc-50'
                  }`}
                >
                  {r.label}
                </button>
              ))}
            </div>

            {range === 'custom' && (
              <div className="flex flex-wrap items-center gap-2 text-xs">
                <Select className="w-28" value={startMonth} onChange={(e) => setStartMonth(Number(e.target.value))}>
                  {MONTHS.map((m) => (
                    <option key={m.value} value={m.value}>{m.label}</option>
                  ))}
                </Select>
                <Select className="w-24" value={startYear} onChange={(e) => setStartYear(Number(e.target.value))}>
                  {[2024, 2025, 2026, 2027].map((y) => (
                    <option key={y} value={y}>{y}</option>
                  ))}
                </Select>
                <span className="text-zinc-400">to</span>
                <Select className="w-28" value={endMonth} onChange={(e) => setEndMonth(Number(e.target.value))}>
                  {MONTHS.map((m) => (
                    <option key={m.value} value={m.value}>{m.label}</option>
                  ))}
                </Select>
                <Select className="w-24" value={endYear} onChange={(e) => setEndYear(Number(e.target.value))}>
                  {[2024, 2025, 2026, 2027].map((y) => (
                    <option key={y} value={y}>{y}</option>
                  ))}
                </Select>
              </div>
            )}
          </div>

          {isLoading ? (
            <Card className="p-8 text-center text-sm text-zinc-500">Loading growth metrics...</Card>
          ) : !latest ? (
            <Card className="p-10 text-center space-y-3">
              <TrendingUp className="h-8 w-8 text-zinc-400 mx-auto" />
              <div className="text-base font-bold text-zinc-900">No saved growth records yet</div>
              <p className="text-xs text-zinc-500 max-w-md mx-auto">
                Start tracking monthly Instagram followers, views, reach, and top-performing content
                for this client.
              </p>
              <Button variant="secondary" onClick={openCreateModal}>
                <Plus className="h-4 w-4" /> Create First Record
              </Button>
            </Card>
          ) : (
            <>
              {/* Current vs Previous Comparison Header */}
              <div className="flex items-center justify-between text-xs text-zinc-500">
                <span>
                  Latest Saved Period:{' '}
                  <strong className="text-zinc-900">
                    {getMonthName(latest.reportingMonth)} {latest.reportingYear}
                  </strong>
                  {previous && (
                    <>
                      {' '}
                      vs Previous:{' '}
                      <strong className="text-zinc-700">
                        {getMonthName(previous.reportingMonth)} {previous.reportingYear}
                      </strong>
                    </>
                  )}
                </span>
                <span>@{latest.instagramUsername}</span>
              </div>

              {/* Comparison Cards */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <Card className="p-5">
                  <div className="text-xs font-medium text-zinc-500">Current Followers</div>
                  <div className="mt-1 text-2xl font-extrabold text-zinc-900">
                    {latest.followers !== undefined ? latest.followers.toLocaleString() : '—'}
                  </div>
                  <div className="mt-2 flex items-center justify-between text-xs">
                    <span className="text-zinc-400">
                      Prev: {previous?.followers !== undefined ? previous.followers.toLocaleString() : '—'}
                    </span>
                    <DeltaBadge metric={comparison?.followers} />
                  </div>
                </Card>

                <Card className="p-5">
                  <div className="text-xs font-medium text-zinc-500">Monthly Views</div>
                  <div className="mt-1 text-2xl font-extrabold text-zinc-900">
                    {latest.views !== undefined ? latest.views.toLocaleString() : '—'}
                  </div>
                  <div className="mt-2 flex items-center justify-between text-xs">
                    <span className="text-zinc-400">
                      Prev: {previous?.views !== undefined ? previous.views.toLocaleString() : '—'}
                    </span>
                    <DeltaBadge metric={comparison?.views} />
                  </div>
                </Card>

                <Card className="p-5">
                  <div className="text-xs font-medium text-zinc-500">Accounts Reached</div>
                  <div className="mt-1 text-2xl font-extrabold text-zinc-900">
                    {latest.reach !== undefined ? latest.reach.toLocaleString() : '—'}
                  </div>
                  <div className="mt-2 flex items-center justify-between text-xs">
                    <span className="text-zinc-400">
                      Prev: {previous?.reach !== undefined ? previous.reach.toLocaleString() : '—'}
                    </span>
                    <DeltaBadge metric={comparison?.reach} />
                  </div>
                </Card>

                <Card className="p-5">
                  <div className="text-xs font-medium text-zinc-500">Profile Visits</div>
                  <div className="mt-1 text-2xl font-extrabold text-zinc-900">
                    {latest.profileVisits !== undefined ? latest.profileVisits.toLocaleString() : '—'}
                  </div>
                  <div className="mt-2 flex items-center justify-between text-xs">
                    <span className="text-zinc-400">
                      Prev: {previous?.profileVisits !== undefined ? previous.profileVisits.toLocaleString() : '—'}
                    </span>
                    <DeltaBadge metric={comparison?.profileVisits} />
                  </div>
                </Card>

                <Card className="p-5">
                  <div className="text-xs font-medium text-zinc-500">Accounts Engaged</div>
                  <div className="mt-1 text-2xl font-extrabold text-zinc-900">
                    {latest.accountsEngaged !== undefined ? latest.accountsEngaged.toLocaleString() : '—'}
                  </div>
                  <div className="mt-2 flex items-center justify-between text-xs">
                    <span className="text-zinc-400">
                      Prev: {previous?.accountsEngaged !== undefined ? previous.accountsEngaged.toLocaleString() : '—'}
                    </span>
                    <DeltaBadge metric={comparison?.accountsEngaged} />
                  </div>
                </Card>

                <Card className="p-5">
                  <div className="text-xs font-medium text-zinc-500">Website Clicks</div>
                  <div className="mt-1 text-2xl font-extrabold text-zinc-900">
                    {latest.websiteClicks !== undefined ? latest.websiteClicks.toLocaleString() : '—'}
                  </div>
                  <div className="mt-2 flex items-center justify-between text-xs">
                    <span className="text-zinc-400">
                      Prev: {previous?.websiteClicks !== undefined ? previous.websiteClicks.toLocaleString() : '—'}
                    </span>
                    <DeltaBadge metric={comparison?.websiteClicks} />
                  </div>
                </Card>

                <Card className="p-5 sm:col-span-2">
                  <div className="text-xs font-medium text-zinc-500">Best-Performing Content</div>
                  <div className="mt-1 text-base font-bold text-zinc-900 truncate">
                    {latest.bestPerformingContent?.title || 'Not specified'}
                  </div>
                  <div className="mt-2 flex items-center gap-2 text-xs text-zinc-500">
                    {latest.bestPerformingContent?.format && (
                      <Badge variant="info">{latest.bestPerformingContent.format}</Badge>
                    )}
                    {latest.bestPerformingContent?.views !== undefined && (
                      <span>{latest.bestPerformingContent.views.toLocaleString()} views</span>
                    )}
                    {latest.bestPerformingContent?.url && (
                      <a
                        href={latest.bestPerformingContent.url}
                        target="_blank"
                        rel="noreferrer"
                        className="text-rose-600 hover:underline inline-flex items-center gap-1"
                      >
                        Open <ExternalLink className="h-3 w-3" />
                      </a>
                    )}
                  </div>
                </Card>
              </div>

              {/* Growth Line Charts */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                <Card className="p-5">
                  <h3 className="text-sm font-bold text-zinc-900 mb-4">Followers Over Time</h3>
                  <div className="h-60">
                    <ResponsiveContainer width="100%" height="100%">
                      <LineChart data={chartData}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#f1f1f4" />
                        <XAxis dataKey="period" fontSize={11} />
                        <YAxis fontSize={11} />
                        <Tooltip />
                        <Line
                          type="monotone"
                          dataKey="followers"
                          name="Followers"
                          stroke="#e11d48"
                          strokeWidth={2.5}
                          dot={{ r: 4 }}
                          connectNulls
                        />
                      </LineChart>
                    </ResponsiveContainer>
                  </div>
                </Card>

                <Card className="p-5">
                  <h3 className="text-sm font-bold text-zinc-900 mb-4">Monthly Views & Reach</h3>
                  <div className="h-60">
                    <ResponsiveContainer width="100%" height="100%">
                      <LineChart data={chartData}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#f1f1f4" />
                        <XAxis dataKey="period" fontSize={11} />
                        <YAxis fontSize={11} />
                        <Tooltip />
                        <Legend />
                        <Line
                          type="monotone"
                          dataKey="views"
                          name="Views"
                          stroke="#111111"
                          strokeWidth={2}
                          connectNulls
                        />
                        <Line
                          type="monotone"
                          dataKey="reach"
                          name="Reach"
                          stroke="#4f46e5"
                          strokeWidth={2}
                          connectNulls
                        />
                      </LineChart>
                    </ResponsiveContainer>
                  </div>
                </Card>

                <Card className="p-5 lg:col-span-2">
                  <h3 className="text-sm font-bold text-zinc-900 mb-4">
                    Profile Visits & Accounts Engaged
                  </h3>
                  <div className="h-60">
                    <ResponsiveContainer width="100%" height="100%">
                      <LineChart data={chartData}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#f1f1f4" />
                        <XAxis dataKey="period" fontSize={11} />
                        <YAxis fontSize={11} />
                        <Tooltip />
                        <Legend />
                        <Line
                          type="monotone"
                          dataKey="profileVisits"
                          name="Profile Visits"
                          stroke="#059669"
                          strokeWidth={2}
                          connectNulls
                        />
                        <Line
                          type="monotone"
                          dataKey="accountsEngaged"
                          name="Accounts Engaged"
                          stroke="#d97706"
                          strokeWidth={2}
                          connectNulls
                        />
                      </LineChart>
                    </ResponsiveContainer>
                  </div>
                </Card>
              </div>
            </>
          )}
        </div>
      )}

      {/* TAB 2: MONTHLY RECORDS HISTORY */}
      {tab === 'records' && (
        <Card className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-zinc-50 text-xs font-semibold text-zinc-600 border-b border-zinc-200">
                <tr>
                  <th className="px-6 py-3">Period</th>
                  <th className="px-6 py-3">Followers</th>
                  <th className="px-6 py-3">Views</th>
                  <th className="px-6 py-3">Reach</th>
                  <th className="px-6 py-3">Profile Visits</th>
                  <th className="px-6 py-3">Engaged</th>
                  <th className="px-6 py-3">Status</th>
                  <th className="px-6 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-100">
                {records.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="px-6 py-8 text-center text-zinc-500">
                      No monthly records found for this range.
                    </td>
                  </tr>
                ) : (
                  [...records].reverse().map((r) => (
                    <tr key={r._id} className="hover:bg-zinc-50">
                      <td className="px-6 py-4 font-bold text-zinc-900">
                        {getMonthName(r.reportingMonth)} {r.reportingYear}
                        <div className="text-[11px] font-normal text-zinc-400">
                          by {r.createdBy?.name || 'Staff'} • {formatDate(r.recordDate)}
                        </div>
                      </td>
                      <td className="px-6 py-4">{r.followers?.toLocaleString() ?? '—'}</td>
                      <td className="px-6 py-4">{r.views?.toLocaleString() ?? '—'}</td>
                      <td className="px-6 py-4">{r.reach?.toLocaleString() ?? '—'}</td>
                      <td className="px-6 py-4">{r.profileVisits?.toLocaleString() ?? '—'}</td>
                      <td className="px-6 py-4">{r.accountsEngaged?.toLocaleString() ?? '—'}</td>
                      <td className="px-6 py-4">
                        <Badge variant={r.status === 'SAVED' ? 'success' : 'warning'}>
                          {r.status}
                        </Badge>
                      </td>
                      <td className="px-6 py-4 text-right">
                        <Button variant="ghost" size="sm" onClick={() => openEditModal(r)}>
                          <Pencil className="h-3.5 w-3.5" /> Edit
                        </Button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      {/* TAB 3: TOP-PERFORMING CONTENT HISTORY */}
      {tab === 'top-content' && (
        <Card className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-zinc-50 text-xs font-semibold text-zinc-600 border-b border-zinc-200">
                <tr>
                  <th className="px-6 py-3">Month</th>
                  <th className="px-6 py-3">Content Title</th>
                  <th className="px-6 py-3">Format</th>
                  <th className="px-6 py-3">Views</th>
                  <th className="px-6 py-3">Reach</th>
                  <th className="px-6 py-3">Likes / Comments / Shares / Saves</th>
                  <th className="px-6 py-3 text-right">Link</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-100">
                {records.filter((r) => r.bestPerformingContent?.title).length === 0 ? (
                  <tr>
                    <td colSpan={7} className="px-6 py-8 text-center text-zinc-500">
                      No top-performing content entries recorded yet.
                    </td>
                  </tr>
                ) : (
                  [...records]
                    .reverse()
                    .filter((r) => r.bestPerformingContent?.title)
                    .map((r) => {
                      const b = r.bestPerformingContent!;
                      return (
                        <tr key={r._id} className="hover:bg-zinc-50">
                          <td className="px-6 py-4 font-semibold text-zinc-900">
                            {getMonthName(r.reportingMonth)} {r.reportingYear}
                          </td>
                          <td className="px-6 py-4 font-medium text-zinc-900">{b.title}</td>
                          <td className="px-6 py-4">
                            <Badge variant="info">{b.format || 'OTHER'}</Badge>
                          </td>
                          <td className="px-6 py-4">{b.views?.toLocaleString() ?? '—'}</td>
                          <td className="px-6 py-4">{b.reach?.toLocaleString() ?? '—'}</td>
                          <td className="px-6 py-4 text-xs text-zinc-600">
                            {b.likes ?? '—'} / {b.comments ?? '—'} / {b.shares ?? '—'} /{' '}
                            {b.saves ?? '—'}
                          </td>
                          <td className="px-6 py-4 text-right">
                            {b.url ? (
                              <a
                                href={b.url}
                                target="_blank"
                                rel="noreferrer"
                                className="text-xs font-semibold text-rose-600 hover:underline"
                              >
                                View ↗
                              </a>
                            ) : (
                              '—'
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
      )}

      {/* TAB 4: ADMIN ALL-CLIENT OVERVIEW */}
      {tab === 'admin-overview' && isAdmin && (
        <div className="space-y-6">
          <div className="flex flex-wrap items-center gap-2">
            <Select
              className="w-40"
              value={adminMonth}
              onChange={(e) => setAdminMonth(Number(e.target.value))}
            >
              {MONTHS.map((m) => (
                <option key={m.value} value={m.value}>
                  {m.label}
                </option>
              ))}
            </Select>
            <Select
              className="w-28"
              value={adminYear}
              onChange={(e) => setAdminYear(Number(e.target.value))}
            >
              {[2024, 2025, 2026, 2027].map((y) => (
                <option key={y} value={y}>
                  {y}
                </option>
              ))}
            </Select>
            <Select
              className="w-52"
              value={adminFilterClient}
              onChange={(e) => setAdminFilterClient(e.target.value)}
            >
              <option value="">All Active Clients</option>
              {clients.map((c) => (
                <option key={c._id} value={c._id}>
                  {c.businessName}
                </option>
              ))}
            </Select>
          </div>

          {adminOverview?.missingRecords?.length > 0 && (
            <Card className="p-4 border-amber-200 bg-amber-50/50">
              <div className="flex items-center gap-2 text-xs font-bold text-amber-800 mb-1">
                <AlertTriangle className="h-4 w-4" /> Missing Growth Records for{' '}
                {getMonthName(adminMonth)} {adminYear}
              </div>
              <div className="text-xs text-amber-700">
                {adminOverview.missingRecords.map((m: any) => m.businessName).join(', ')}
              </div>
            </Card>
          )}

          <Card className="overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="bg-zinc-50 text-xs font-semibold text-zinc-600 border-b border-zinc-200">
                  <tr>
                    <th className="px-6 py-3">Client</th>
                    <th className="px-6 py-3">Responsible Staff</th>
                    <th className="px-6 py-3">Followers</th>
                    <th className="px-6 py-3">Views</th>
                    <th className="px-6 py-3">Reach</th>
                    <th className="px-6 py-3">Status</th>
                    <th className="px-6 py-3 text-right">Client Dashboard</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-100">
                  {(adminOverview?.rows || []).map((row: any) => (
                    <tr key={row.clientId} className="hover:bg-zinc-50">
                      <td className="px-6 py-4 font-bold text-zinc-900">
                        {row.businessName}
                        <div className="text-[11px] font-normal text-zinc-400">
                          {row.clientCode}
                        </div>
                      </td>
                      <td className="px-6 py-4 text-xs text-zinc-600">
                        {(row.assignedStaff || []).map((s: any) => s.name).join(', ') || 'Unassigned'}
                      </td>
                      <td className="px-6 py-4">
                        {row.record?.followers?.toLocaleString() ?? '—'}
                        {row.comparison && (
                          <div className="mt-0.5">
                            <DeltaBadge metric={row.comparison.followers} />
                          </div>
                        )}
                      </td>
                      <td className="px-6 py-4">
                        {row.record?.views?.toLocaleString() ?? '—'}
                        {row.comparison && (
                          <div className="mt-0.5">
                            <DeltaBadge metric={row.comparison.views} />
                          </div>
                        )}
                      </td>
                      <td className="px-6 py-4">
                        {row.record?.reach?.toLocaleString() ?? '—'}
                        {row.comparison && (
                          <div className="mt-0.5">
                            <DeltaBadge metric={row.comparison.reach} />
                          </div>
                        )}
                      </td>
                      <td className="px-6 py-4">
                        {!row.record ? (
                          <Badge variant="warning">Missing</Badge>
                        ) : row.isDeclining ? (
                          <Badge variant="danger">Declining Metrics</Badge>
                        ) : (
                          <Badge variant="success">Recorded</Badge>
                        )}
                      </td>
                      <td className="px-6 py-4 text-right">
                        <Button
                          size="sm"
                          variant={row.showGrowthSummaryToClient ? 'secondary' : 'outline'}
                          onClick={() =>
                            toggleClientVisibility.mutate({
                              targetClientId: row.clientId,
                              show: !row.showGrowthSummaryToClient,
                            })
                          }
                        >
                          {row.showGrowthSummaryToClient ? 'Visible to Client' : 'Hidden'}
                        </Button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>
        </div>
      )}

      {/* CREATE / EDIT MONTHLY RECORD MODAL */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={
          editingRecord
            ? `Edit Growth Record — ${getMonthName(editingRecord.reportingMonth)} ${editingRecord.reportingYear}`
            : 'New Monthly Growth Record'
        }
        maxWidth="max-w-3xl"
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            saveMutation.mutate('SAVED');
          }}
          className="space-y-5"
        >
          {!editingRecord && (
            <div className="flex items-center justify-between rounded-2xl bg-zinc-50 border border-zinc-200 px-4 py-2.5">
              <span className="text-xs text-zinc-600">
                Starting a new month? Copy previous account metadata without reusing old metrics.
              </span>
              <Button type="button" size="sm" variant="outline" onClick={loadPreviousTemplate}>
                <Copy className="h-3.5 w-3.5" /> Copy Template
              </Button>
            </div>
          )}

          {/* Account Information */}
          <div>
            <div className="text-xs font-bold uppercase tracking-wider text-zinc-400 mb-2">
              Account Information
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
              <div>
                <Label>Instagram Username *</Label>
                <Input
                  required
                  value={form.instagramUsername}
                  onChange={(e) => setForm({ ...form, instagramUsername: e.target.value })}
                  placeholder="aurorabotanicals"
                />
              </div>
              <div>
                <Label>Reporting Month *</Label>
                <Select
                  disabled={Boolean(editingRecord)}
                  value={form.reportingMonth}
                  onChange={(e) => setForm({ ...form, reportingMonth: Number(e.target.value) })}
                >
                  {MONTHS.map((m) => (
                    <option key={m.value} value={m.value}>{m.label}</option>
                  ))}
                </Select>
              </div>
              <div>
                <Label>Reporting Year *</Label>
                <Select
                  disabled={Boolean(editingRecord)}
                  value={form.reportingYear}
                  onChange={(e) => setForm({ ...form, reportingYear: Number(e.target.value) })}
                >
                  {[2024, 2025, 2026, 2027].map((y) => (
                    <option key={y} value={y}>{y}</option>
                  ))}
                </Select>
              </div>
              <div>
                <Label>Record Date</Label>
                <Input
                  type="date"
                  value={form.recordDate}
                  onChange={(e) => setForm({ ...form, recordDate: e.target.value })}
                />
              </div>
            </div>
          </div>

          {/* Audience Metrics */}
          <div className="border-t border-zinc-100 pt-3">
            <div className="text-xs font-bold uppercase tracking-wider text-zinc-400 mb-2">
              Audience Metrics
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              {[
                ['followers', 'Current Followers'],
                ['followersGained', 'Followers Gained'],
                ['followersLost', 'Followers Lost'],
                ['netFollowerGrowth', 'Net Growth (Auto if blank)'],
              ].map(([k, l]) => (
                <div key={k}>
                  <Label>{l}</Label>
                  <Input
                    type="number"
                    value={(form as any)[k]}
                    onChange={(e) => setForm({ ...form, [k]: e.target.value })}
                  />
                </div>
              ))}
            </div>
          </div>

          {/* Content Metrics */}
          <div className="border-t border-zinc-100 pt-3">
            <div className="text-xs font-bold uppercase tracking-wider text-zinc-400 mb-2">
              Content Metrics
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
              {[
                ['postsPublished', 'Total Posts'],
                ['reelsPublished', 'Reels'],
                ['carouselsPublished', 'Carousels'],
                ['staticPostsPublished', 'Static Posts'],
                ['storySetsPublished', 'Story Sets'],
              ].map(([k, l]) => (
                <div key={k}>
                  <Label>{l}</Label>
                  <Input
                    type="number"
                    min={0}
                    value={(form as any)[k]}
                    onChange={(e) => setForm({ ...form, [k]: e.target.value })}
                  />
                </div>
              ))}
            </div>
          </div>

          {/* Performance Metrics */}
          <div className="border-t border-zinc-100 pt-3">
            <div className="text-xs font-bold uppercase tracking-wider text-zinc-400 mb-2">
              Performance Metrics
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
              {[
                ['views', 'Total Views'],
                ['reach', 'Accounts Reached'],
                ['accountsEngaged', 'Accounts Engaged'],
                ['profileVisits', 'Profile Visits'],
                ['websiteClicks', 'Website Clicks'],
                ['likes', 'Likes'],
                ['comments', 'Comments'],
                ['shares', 'Shares'],
                ['saves', 'Saves'],
                ['engagementRate', 'Eng. Rate (%)'],
              ].map(([k, l]) => (
                <div key={k}>
                  <Label>{l}</Label>
                  <Input
                    type="number"
                    step="0.01"
                    min={0}
                    value={(form as any)[k]}
                    onChange={(e) => setForm({ ...form, [k]: e.target.value })}
                  />
                </div>
              ))}
            </div>
          </div>

          {/* Top-Performing Content */}
          <div className="border-t border-zinc-100 pt-3">
            <div className="text-xs font-bold uppercase tracking-wider text-zinc-400 mb-2">
              Top-Performing Content
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 mb-3">
              <div>
                <Label>Content Title</Label>
                <Input
                  value={form.bestTitle}
                  onChange={(e) => setForm({ ...form, bestTitle: e.target.value })}
                />
              </div>
              <div>
                <Label>Format</Label>
                <Select
                  value={form.bestFormat}
                  onChange={(e) => setForm({ ...form, bestFormat: e.target.value as any })}
                >
                  <option value="REEL">Reel</option>
                  <option value="CAROUSEL">Carousel</option>
                  <option value="STATIC">Static Post</option>
                  <option value="STORY">Story</option>
                  <option value="OTHER">Other</option>
                </Select>
              </div>
              <div>
                <Label>Content URL</Label>
                <Input
                  value={form.bestUrl}
                  onChange={(e) => setForm({ ...form, bestUrl: e.target.value })}
                  placeholder="https://instagram.com/..."
                />
              </div>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              {[
                ['bestViews', 'Views'],
                ['bestReach', 'Reach'],
                ['bestLikes', 'Likes'],
                ['bestSaves', 'Saves'],
              ].map(([k, l]) => (
                <div key={k}>
                  <Label>{l}</Label>
                  <Input
                    type="number"
                    min={0}
                    value={(form as any)[k]}
                    onChange={(e) => setForm({ ...form, [k]: e.target.value })}
                  />
                </div>
              ))}
            </div>
          </div>

          {/* Observations & Screenshots */}
          <div className="border-t border-zinc-100 pt-3 space-y-3">
            <div className="text-xs font-bold uppercase tracking-wider text-zinc-400">
              Observations & Recommendations (Internal Staff/Admin Only)
            </div>
            <div>
              <Label>Staff Observations</Label>
              <Textarea
                rows={2}
                value={form.staffObservations}
                onChange={(e) => setForm({ ...form, staffObservations: e.target.value })}
              />
            </div>
            <div>
              <Label>Performance Analysis</Label>
              <Textarea
                rows={2}
                value={form.performanceAnalysis}
                onChange={(e) => setForm({ ...form, performanceAnalysis: e.target.value })}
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
              <Label>Upload Instagram Insights Screenshots</Label>
              <input
                type="file"
                accept="image/*"
                onChange={(e) => handleScreenshotUpload(e.target.files?.[0])}
                className="text-xs text-zinc-600"
              />
              {form.insightsScreenshots.length > 0 && (
                <div className="text-xs text-emerald-600 mt-1">
                  {form.insightsScreenshots.length} screenshot(s) attached
                </div>
              )}
            </div>
          </div>

          {editingRecord && (
            <div className="border-t border-zinc-100 pt-3 space-y-2">
              <Label>Reason for Edit (Audit Log)</Label>
              <Input
                value={form.editSummary}
                onChange={(e) => setForm({ ...form, editSummary: e.target.value })}
                placeholder="e.g. Corrected profile visits from updated Insights export"
              />
              {editingRecord.editHistory && editingRecord.editHistory.length > 0 && (
                <div className="rounded-xl bg-zinc-50 p-3 text-xs space-y-1">
                  <div className="font-semibold text-zinc-700 flex items-center gap-1">
                    <History className="h-3.5 w-3.5" /> Edit History
                  </div>
                  {editingRecord.editHistory.map((h, i) => (
                    <div key={i} className="text-zinc-500">
                      {formatDate(h.editedAt)} — {h.editedBy?.name || 'Staff'}: {h.summary}
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={() => setModalOpen(false)}>
              Cancel
            </Button>
            {!editingRecord && (
              <Button
                type="button"
                variant="outline"
                onClick={() => saveMutation.mutate('DRAFT')}
                disabled={saveMutation.isPending}
              >
                Save Draft
              </Button>
            )}
            <Button type="submit" variant="secondary" disabled={saveMutation.isPending}>
              {saveMutation.isPending
                ? 'Saving...'
                : editingRecord
                  ? 'Save Changes'
                  : 'Save Monthly Record'}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
