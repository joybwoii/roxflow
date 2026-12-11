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
import { formatCurrency, formatDate, MONTHS } from '../lib/utils';
import { Badge, Card, Select } from '../components/ui';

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
    { label: 'Active Clients', value: summary?.totalActiveClients ?? 0, icon: Users, color: 'text-blue-600' },
    { label: 'Total Staff', value: summary?.totalStaff ?? 0, icon: UserCheck, color: 'text-slate-700' },
    { label: 'Monthly Deliverables', value: summary?.totalMonthlyDeliverables ?? 0, icon: CheckCircle2, color: 'text-slate-900' },
    { label: 'Posted Content', value: summary?.totalPostedContent ?? 0, icon: CheckCircle2, color: 'text-emerald-600' },
    { label: 'Pending Content', value: summary?.totalPendingContent ?? 0, icon: Clock, color: 'text-amber-600' },
    { label: 'Completion Rate', value: `${summary?.monthlyCompletionPercentage ?? 0}%`, icon: CheckCircle2, color: 'text-blue-600' },
    { label: 'Open / Unresolved Tickets', value: `${summary?.openTickets ?? 0} / ${summary?.unresolvedTickets ?? 0}`, icon: Ticket, color: 'text-red-600' },
    { label: 'Reports (Review / Published)', value: `${summary?.reportsAwaitingReview ?? 0} / ${summary?.reportsPublished ?? 0}`, icon: FileBarChart2, color: 'text-indigo-600' },
    { label: 'Pending Invoices', value: summary?.pendingInvoices ?? 0, icon: Receipt, color: 'text-amber-600' },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Admin Overview</h1>
          <p className="text-sm text-slate-500">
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
            <Card key={kpi.label} className="p-5 flex items-center justify-between">
              <div>
                <div className="text-xs font-medium text-slate-500">{kpi.label}</div>
                <div className="mt-1 text-2xl font-bold text-slate-900">
                  {isLoading ? '—' : kpi.value}
                </div>
              </div>
              <div className="rounded-xl bg-slate-50 p-3 border border-slate-100">
                <Icon className={`h-5 w-5 ${kpi.color}`} />
              </div>
            </Card>
          );
        })}
      </div>

      {/* Client Overview Table */}
      <Card className="overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 px-4 sm:px-6 py-4">
          <h2 className="text-base font-semibold text-slate-900">Client Monthly Progress</h2>
          <Link to="/admin/clients" className="text-xs font-medium text-blue-600 hover:underline">
            Manage Clients →
          </Link>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 text-xs font-semibold text-slate-600 border-b border-slate-200">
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
            <tbody className="divide-y divide-slate-100">
              {clients.length === 0 ? (
                <tr>
                  <td colSpan={8} className="px-6 py-8 text-center text-slate-500">
                    No client records found for the selected filters.
                  </td>
                </tr>
              ) : (
                clients.map((c: any) => (
                  <tr key={c._id} className="hover:bg-slate-50/80 transition-colors">
                    <td className="px-6 py-3.5 font-medium">
                      <Link
                        to={`/admin/clients/${c._id}`}
                        className="text-slate-900 hover:text-blue-600 hover:underline"
                      >
                        {c.businessName}
                      </Link>
                      <div className="text-[11px] text-slate-400">{c.clientCode}</div>
                    </td>
                    <td className="px-6 py-3.5 text-slate-600">
                      {(c.assignedStaff || []).map((s: any) => s.name).join(', ') || 'Unassigned'}
                    </td>
                    <td className="px-6 py-3.5 font-medium">{c.monthlyTarget}</td>
                    <td className="px-6 py-3.5 text-emerald-700 font-semibold">{c.posted}</td>
                    <td className="px-6 py-3.5 text-amber-700 font-semibold">{c.pending}</td>
                    <td className="px-6 py-3.5">
                      <div className="flex items-center gap-2">
                        <div className="h-2 w-20 rounded-full bg-slate-100 overflow-hidden">
                          <div
                            className="h-full bg-blue-600 rounded-full"
                            style={{ width: `${Math.min(100, c.completion)}%` }}
                          />
                        </div>
                        <span className="text-xs font-medium text-slate-700">{c.completion}%</span>
                      </div>
                    </td>
                    <td className="px-6 py-3.5 text-slate-600">{formatDate(c.invoiceDate)}</td>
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
                        {c.invoiceStatus}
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
        <h2 className="text-base font-semibold text-slate-900 mb-4">Recent Agency Activity</h2>
        {recentActivity.length === 0 ? (
          <p className="text-sm text-slate-500">No activity recorded yet.</p>
        ) : (
          <div className="space-y-3">
            {recentActivity.slice(0, 8).map((log: any) => (
              <div
                key={log._id}
                className="flex items-center justify-between text-xs border-b border-slate-100 pb-2.5 last:border-0"
              >
                <div>
                  <span className="font-semibold text-slate-900">
                    {log.actorId?.name || 'System'}
                  </span>{' '}
                  <span className="text-slate-600">
                    performed <span className="font-medium text-slate-800">{log.action}</span> on{' '}
                    {log.entityType}
                  </span>
                </div>
                <span className="text-slate-400">{formatDate(log.createdAt)}</span>
              </div>
            ))}
          </div>
        )}
      </Card>
    </div>
  );
}
