import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  Calendar,
  CheckCircle2,
  Clock,
  FileBarChart2,
  MessageSquarePlus,
  Percent,
  Receipt,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { api } from '../lib/api';
import { formatCurrency, formatDate, getMonthName, MONTHS } from '../lib/utils';
import { Badge, Button, Card, ProgressBar, Select, Skeleton } from '../components/ui';
import { ClientMonthlyMetrics, ContentItem } from '../types';

export function ClientDashboardPage() {
  const { user } = useAuth();
  const now = new Date();
  const [month, setMonth] = useState(now.getMonth() + 1);
  const [year, setYear] = useState(now.getFullYear());
  const [contentType, setContentType] = useState('');
  const [publishingStatus, setPublishingStatus] = useState('');

  const clientId = user?.clientId;

  const { data: metricsData, isLoading: metricsLoading } = useQuery({
    queryKey: ['client-metrics', clientId, month, year],
    enabled: Boolean(clientId),
    queryFn: async () => {
      const res = await api.get(`/clients/${clientId}/metrics`, { params: { month, year } });
      return res.data.metrics as ClientMonthlyMetrics;
    },
  });

  const { data: calData } = useQuery({
    queryKey: ['client-calendar-summary', clientId, month, year, contentType, publishingStatus],
    enabled: Boolean(clientId),
    queryFn: async () => {
      const res = await api.get(`/calendars/${clientId}/${year}/${month}`, {
        params: {
          contentType: contentType || undefined,
          publishingStatus: publishingStatus || undefined,
        },
      });
      return res.data as { items: ContentItem[] };
    },
  });

  const { data: growthSummary } = useQuery({
    queryKey: ['client-growth-summary', clientId],
    enabled: Boolean(clientId),
    retry: false,
    queryFn: async () => {
      try {
        const res = await api.get(`/growth-records/client-summary/${clientId}`);
        return res.data;
      } catch {
        return null;
      }
    },
  });

  if (!clientId) {
    return (
      <Card className="p-8 text-center text-slate-600">
        Your account is not linked to a client workspace yet. Please contact Userox Innovations.
      </Card>
    );
  }

  const items = calData?.items || [];

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">
            {metricsData?.clientName || 'Client Overview'}
          </h1>
          <p className="text-sm text-slate-500">
            Monthly deliverable progress for {getMonthName(month)} {year}
          </p>
        </div>

        <div className="grid grid-cols-2 sm:flex sm:flex-wrap items-center gap-2 w-full sm:w-auto">
          <Select className="w-full sm:w-36" value={month} onChange={(e) => setMonth(Number(e.target.value))}>
            {MONTHS.map((m) => (
              <option key={m.value} value={m.value}>
                {m.label}
              </option>
            ))}
          </Select>
          <Select className="w-full sm:w-24" value={year} onChange={(e) => setYear(Number(e.target.value))}>
            {[2024, 2025, 2026, 2027].map((y) => (
              <option key={y} value={y}>
                {y}
              </option>
            ))}
          </Select>
          <Link to="/client/tickets" className="col-span-2 sm:col-span-1">
            <Button variant="secondary" className="w-full sm:w-auto">
              <MessageSquarePlus className="h-4 w-4" /> Raise a Ticket
            </Button>
          </Link>
        </div>
      </div>

      {/* Top Monthly Metrics */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <Card className="p-5 hover:shadow-md">
          <div className="flex items-center justify-between text-xs font-medium text-zinc-500">
            <span>Total Deliverables</span>
            <Calendar className="h-4 w-4 text-zinc-400" />
          </div>
          <div className="mt-2 text-2xl font-bold text-zinc-900 tabular-nums">
            {metricsLoading ? <Skeleton className="h-7 w-14" /> : metricsData?.totalDeliverables ?? 0}
          </div>
        </Card>

        <Card className="p-5 hover:shadow-md">
          <div className="flex items-center justify-between text-xs font-medium text-zinc-500">
            <span>Posted Content</span>
            <CheckCircle2 className="h-4 w-4 text-emerald-500" />
          </div>
          <div className="mt-2 text-2xl font-bold text-emerald-600 tabular-nums">
            {metricsLoading ? <Skeleton className="h-7 w-14" /> : metricsData?.postedCount ?? 0}
          </div>
        </Card>

        <Card className="p-5 hover:shadow-md">
          <div className="flex items-center justify-between text-xs font-medium text-zinc-500">
            <span>Pending Content</span>
            <Clock className="h-4 w-4 text-amber-500" />
          </div>
          <div className="mt-2 text-2xl font-bold text-amber-600 tabular-nums">
            {metricsLoading ? <Skeleton className="h-7 w-14" /> : metricsData?.pendingCount ?? 0}
          </div>
        </Card>

        <Card className="p-5 hover:shadow-md">
          <div className="flex items-center justify-between text-xs font-medium text-zinc-500">
            <span>Monthly Completion</span>
            <Percent className="h-4 w-4 text-rose-500" />
          </div>
          <div className="mt-2 text-2xl font-bold text-rose-600 tabular-nums">
            {metricsLoading ? <Skeleton className="h-7 w-14" /> : `${metricsData?.completionPercentage ?? 0}%`}
          </div>
          <div className="mt-2.5">
            <ProgressBar value={metricsData?.completionPercentage ?? 0} />
          </div>
        </Card>
      </div>

      {/* Billing & Quick Actions */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <Card className="p-5 lg:col-span-2 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <div className="rounded-xl bg-slate-100 p-3">
              <Receipt className="h-5 w-5 text-slate-700" />
            </div>
            <div>
              <div className="text-xs font-medium text-slate-500">
                Billing Summary — {getMonthName(month)} {year}
              </div>
              <div className="mt-1 flex items-center gap-3">
                <span className="text-lg font-bold text-slate-900">
                  {formatCurrency(metricsData?.invoiceAmount ?? 0)}
                </span>
                <Badge
                  variant={
                    metricsData?.invoicePaymentStatus === 'PAID'
                      ? 'success'
                      : metricsData?.invoicePaymentStatus === 'OVERDUE'
                        ? 'danger'
                        : 'warning'
                  }
                >
                  {metricsData?.invoicePaymentStatus || 'PENDING'}
                </Badge>
              </div>
              <div className="text-xs text-slate-500 mt-1">
                Invoice Date: {formatDate(metricsData?.invoiceDate)}
              </div>
            </div>
          </div>
          <Link to="/client/invoices">
            <Button variant="outline" size="sm">
              View Invoices
            </Button>
          </Link>
        </Card>

        <Card className="p-5 flex items-center justify-between">
          <div>
            <div className="text-xs font-medium text-slate-500">Performance Reports</div>
            <div className="text-sm font-semibold text-slate-900 mt-1">
              Monthly Analytics & PDFs
            </div>
          </div>
          <Link to="/client/reports">
            <Button variant="outline" size="sm">
              <FileBarChart2 className="h-4 w-4" /> View
            </Button>
          </Link>
        </Card>
      </div>

      {/* Optional Admin-Enabled Growth Summary (Never exposes internal staff notes) */}
      {growthSummary?.latest && (
        <Card className="p-5">
          <div className="flex items-center justify-between mb-3">
            <div className="text-sm font-semibold text-slate-900">
              Published Instagram Growth Summary —{' '}
              {getMonthName(growthSummary.latest.reportingMonth)}{' '}
              {growthSummary.latest.reportingYear}
            </div>
            <Badge variant="success">@{growthSummary.latest.instagramUsername}</Badge>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-sm">
            <div className="rounded-xl bg-slate-50 p-3">
              <div className="text-xs text-slate-500">Followers</div>
              <div className="font-bold text-slate-900">
                {growthSummary.latest.followers?.toLocaleString() ?? '—'}
              </div>
            </div>
            <div className="rounded-xl bg-slate-50 p-3">
              <div className="text-xs text-slate-500">Monthly Views</div>
              <div className="font-bold text-slate-900">
                {growthSummary.latest.views?.toLocaleString() ?? '—'}
              </div>
            </div>
            <div className="rounded-xl bg-slate-50 p-3">
              <div className="text-xs text-slate-500">Accounts Reached</div>
              <div className="font-bold text-slate-900">
                {growthSummary.latest.reach?.toLocaleString() ?? '—'}
              </div>
            </div>
            <div className="rounded-xl bg-slate-50 p-3">
              <div className="text-xs text-slate-500">Profile Visits</div>
              <div className="font-bold text-slate-900">
                {growthSummary.latest.profileVisits?.toLocaleString() ?? '—'}
              </div>
            </div>
          </div>
        </Card>
      )}

      {/* Filtered Content Records for Selected Month */}
      <Card className="overflow-hidden">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 px-6 py-4">
          <h2 className="text-base font-semibold text-slate-900">
            Content Records ({getMonthName(month)} {year})
          </h2>
          <div className="flex flex-wrap items-center gap-2">
            <Select
              className="w-36"
              value={contentType}
              onChange={(e) => setContentType(e.target.value)}
            >
              <option value="">All Types</option>
              <option value="REEL">Reel</option>
              <option value="CAROUSEL">Carousel</option>
              <option value="STATIC">Static Post</option>
              <option value="STORY">Story</option>
              <option value="OTHER">Other</option>
            </Select>
            <Select
              className="w-36"
              value={publishingStatus}
              onChange={(e) => setPublishingStatus(e.target.value)}
            >
              <option value="">All Statuses</option>
              <option value="POSTED">Posted</option>
              <option value="NOT_POSTED">Not Posted</option>
            </Select>
          </div>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 text-xs font-semibold text-slate-600 border-b border-slate-200">
              <tr>
                <th className="px-6 py-3">Date</th>
                <th className="px-6 py-3">Title</th>
                <th className="px-6 py-3">Type</th>
                <th className="px-6 py-3">Status</th>
                <th className="px-6 py-3">Published Link</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {items.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-6 py-8 text-center text-slate-500">
                    No content records match your filter for {getMonthName(month)} {year}.
                  </td>
                </tr>
              ) : (
                items.map((item) => (
                  <tr key={item._id} className="hover:bg-slate-50">
                    <td className="px-6 py-3.5 text-slate-600">
                      {formatDate(item.publishingDate)}
                    </td>
                    <td className="px-6 py-3.5 font-medium text-slate-900">{item.title}</td>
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
                          className="text-xs font-medium text-blue-600 hover:underline"
                        >
                          View Post ↗
                        </a>
                      ) : (
                        <span className="text-xs text-slate-400">—</span>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}
