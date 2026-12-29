import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  CheckCircle2,
  Clock,
  FileBarChart2,
  Receipt,
  Ticket,
  UserCheck,
  Users,
} from 'lucide-react';
import { api } from '../lib/api';
import { formatDate, MONTHS } from '../lib/utils';
import { Badge, Card, ProgressBar, Select, Skeleton } from '../components/ui';

export function AdminDashboardPage() {
  const now = new Date();
  const [month, setMonth] = useState(now.getMonth() + 1);
  const [year, setYear] = useState(now.getFullYear());
  const [staffId, setStaffId] = useState('');
  const [clientId, setClientId] = useState('');

  const { data: staffData } = useQuery({
    queryKey: ['staff-list'],
    queryFn: async () => (await api.get('/users/staff')).data.staff,
  });

  const { data, isLoading } = useQuery({
    queryKey: ['admin-overview', month, year, staffId, clientId],
    queryFn: async () => {
      const res = await api.get('/clients/overview/summary', {
        params: { month, year, staffId: staffId || undefined, clientId: clientId || undefined },
      });
      return res.data;
    },
  });

  const summary = data?.summary;
  const clients = data?.clients || [];
  const recentActivity = data?.recentActivity || [];

  const kpis = [
    { label: 'Active Clients', value: summary?.totalActiveClients ?? 0, icon: Users, color: 'text-rose-600', bg: 'bg-rose-50 border-rose-100' },
    { label: 'Total Staff', value: summary?.totalStaff ?? 0, icon: UserCheck, color: 'text-zinc-800', bg: 'bg-zinc-100 border-zinc-200' },
    { label: 'Monthly Deliverables', value: summary?.totalMonthlyDeliverables ?? 0, icon: CheckCircle2, color: 'text-zinc-900', bg: 'bg-zinc-100 border-zinc-200' },
    { label: 'Posted Content', value: summary?.totalPostedContent ?? 0, icon: CheckCircle2, color: 'text-emerald-600', bg: 'bg-emerald-50 border-emerald-100' },
    { label: 'Pending Content', value: summary?.totalPendingContent ?? 0, icon: Clock, color: 'text-amber-600', bg: 'bg-amber-50 border-amber-100' },
    { label: 'Completion Rate', value: `${summary?.monthlyCompletionPercentage ?? 0}%`, icon: CheckCircle2, color: 'text-rose-600', bg: 'bg-rose-50 border-rose-100' },
    { label: 'Open / Unresolved Tickets', value: `${summary?.openTickets ?? 0} / ${summary?.unresolvedTickets ?? 0}`, icon: Ticket, color: 'text-red-600', bg: 'bg-red-50 border-red-100' },
    { label: 'Reports (Review / Published)', value: `${summary?.reportsAwaitingReview ?? 0} / ${summary?.reportsPublished ?? 0}`, icon: FileBarChart2, color: 'text-zinc-800', bg: 'bg-zinc-100 border-zinc-200' },
    { label: 'Pending Invoices', value: summary?.pendingInvoices ?? 0, icon: Receipt, color: 'text-amber-600', bg: 'bg-amber-50 border-amber-100' },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-zinc-900">Admin Overview</h1>
          <p className="text-sm text-zinc-500">
            Complete visibility across all Userox Innovations clients, deliverables, reports, and tickets.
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
          <Select className="col-span-2 w-full sm:w-44" value={staffId} onChange={(e) => setStaffId(e.target.value)}>
            <option value="">All Staff</option>
            {(staffData || []).map((s: { _id: string; name: string }) => (
              <option key={s._id} value={s._id}>
                {s.name}
              </option>
            ))}
          </Select>
        </div>
      </div>

      {/* KPI Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {kpis.map((kpi) => {
          const Icon = kpi.icon;
          return (
            <Card key={kpi.label} className="p-5 flex items-center justify-between hover:shadow-md">
              <div>
                <div className="text-xs font-medium text-zinc-500">{kpi.label}</div>
                <div className="mt-1.5 text-2xl font-bold text-zinc-900 tabular-nums">
                  {isLoading ? <Skeleton className="h-7 w-20 mt-1" /> : kpi.value}
                </div>
              </div>
              <div className={`rounded-xl p-3 border ${kpi.bg}`}>
                <Icon className={`h-5 w-5 ${kpi.color}`} />
              </div>
            </Card>
          );
        })}
      </div>

      {/* Client Overview Table */}
      <Card className="overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-zinc-100 px-4 sm:px-6 py-4">
          <h2 className="text-base font-semibold text-zinc-900">Client Monthly Progress</h2>
          <Link to="/admin/clients" className="text-xs font-semibold text-rose-600 hover:text-rose-700 hover:underline">
            Manage Clients →
          </Link>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-zinc-50 text-xs font-semibold text-zinc-600 border-b border-zinc-200">
              <tr>
                <th className="px-6 py-3">Client Name</th>
                <th className="px-6 py-3">Assigned Staff</th>
                <th className="px-6 py-3">Target</th>
                <th className="px-6 py-3">Posted</th>
                <th className="px-6 py-3">Pending</th>
                <th className="px-6 py-3">Completion</th>
                <th className="px-6 py-3">Invoice Date</th>
                <th className="px-6 py-3">Invoice Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-100">
              {isLoading ? (
                <tr>
                  <td colSpan={8} className="px-6 py-8">
                    <div className="space-y-2">
                      <Skeleton className="h-8 w-full" />
                      <Skeleton className="h-8 w-full" />
                    </div>
                  </td>
                </tr>
              ) : clients.length === 0 ? (
                <tr>
                  <td colSpan={8} className="px-6 py-8 text-center text-zinc-500">
                    No client records found for the selected filters.
                  </td>
                </tr>
              ) : (
                clients.map((c: any) => (
                  <tr key={c._id} className="hover:bg-zinc-50/80 transition-colors">
                    <td className="px-6 py-3.5 font-medium">
                      <Link
                        to={`/admin/clients/${c._id}`}
                        className="text-zinc-900 hover:text-rose-600 hover:underline"
                      >
                        {c.businessName}
                      </Link>
                      <div className="text-[11px] text-zinc-400">{c.clientCode}</div>
                    </td>
                    <td className="px-6 py-3.5 text-zinc-600">
                      {(c.assignedStaff || []).map((s: any) => s.name).join(', ') || 'Unassigned'}
                    </td>
                    <td className="px-6 py-3.5 font-medium tabular-nums">{c.monthlyTarget}</td>
                    <td className="px-6 py-3.5 text-emerald-700 font-semibold tabular-nums">{c.posted}</td>
                    <td className="px-6 py-3.5 text-amber-700 font-semibold tabular-nums">{c.pending}</td>
                    <td className="px-6 py-3.5">
                      <div className="flex items-center gap-2.5">
                        <div className="w-20">
                          <ProgressBar value={c.completion} />
                        </div>
                        <span className="text-xs font-semibold text-zinc-700 tabular-nums">{c.completion}%</span>
                      </div>
                    </td>
                    <td className="px-6 py-3.5 text-zinc-600">{formatDate(c.invoiceDate)}</td>
                    <td className="px-6 py-3.5">
                      <Badge
                        variant={
                          c.invoiceStatus === 'PAID'
                            ? 'success'
                            : c.invoiceStatus === 'OVERDUE'
                              ? 'danger'
                              : 'warning'
                        }
                      >
                        {String(c.invoiceStatus || 'PENDING').replace(/_/g, ' ')}
                      </Badge>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </Card>

      {/* Recent Activity */}
      <Card className="p-6">
        <h2 className="text-base font-semibold text-zinc-900 mb-4">Recent Agency Activity</h2>
        {recentActivity.length === 0 ? (
          <p className="text-sm text-zinc-500">No activity recorded yet.</p>
        ) : (
          <div className="space-y-3">
            {recentActivity.slice(0, 8).map((log: any) => (
              <div
                key={log._id}
                className="flex items-center justify-between text-xs border-b border-zinc-100 pb-2.5 last:border-0"
              >
                <div>
                  <span className="font-semibold text-zinc-900">
                    {log.actorId?.name || 'System'}
                  </span>{' '}
                  <span className="text-zinc-600">
                    performed <span className="font-medium text-zinc-800">{log.action}</span> on{' '}
                    {log.entityType}
                  </span>
                </div>
                <span className="text-zinc-400">{formatDate(log.createdAt)}</span>
              </div>
            ))}
          </div>
        )}
      </Card>
    </div>
  );
}
