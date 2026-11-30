import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { Calendar, CheckCircle2, Clock, Ticket, Users } from 'lucide-react';
import { api } from '../lib/api';
import { MONTHS } from '../lib/utils';
import { Badge, Card, Select } from '../components/ui';

export function StaffDashboardPage() {
  const now = new Date();
  const [month, setMonth] = useState(now.getMonth() + 1);
  const [year, setYear] = useState(now.getFullYear());

  const { data, isLoading } = useQuery({
    queryKey: ['staff-overview', month, year],
    queryFn: async () => {
      const res = await api.get('/clients/overview/summary', { params: { month, year } });
      return res.data;
    },
  });

  const summary = data?.summary;
  const clients = data?.clients || [];

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Staff Workspace</h1>
          <p className="text-sm text-slate-500">
            Track assigned client deliverables, schedules, and open support tickets.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Select className="w-36" value={month} onChange={(e) => setMonth(Number(e.target.value))}>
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

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <Card className="p-5 flex items-center justify-between">
          <div>
            <div className="text-xs font-medium text-slate-500">Assigned Clients</div>
            <div className="mt-1 text-2xl font-bold text-slate-900">
              {isLoading ? '—' : summary?.totalActiveClients ?? 0}
            </div>
          </div>
          <Users className="h-5 w-5 text-blue-600" />
        </Card>
        <Card className="p-5 flex items-center justify-between">
          <div>
            <div className="text-xs font-medium text-slate-500">Posted Deliverables</div>
            <div className="mt-1 text-2xl font-bold text-emerald-600">
              {isLoading ? '—' : summary?.totalPostedContent ?? 0}
            </div>
          </div>
          <CheckCircle2 className="h-5 w-5 text-emerald-600" />
        </Card>
        <Card className="p-5 flex items-center justify-between">
          <div>
            <div className="text-xs font-medium text-slate-500">Pending Deliverables</div>
            <div className="mt-1 text-2xl font-bold text-amber-600">
              {isLoading ? '—' : summary?.totalPendingContent ?? 0}
            </div>
          </div>
          <Clock className="h-5 w-5 text-amber-600" />
        </Card>
        <Card className="p-5 flex items-center justify-between">
          <div>
            <div className="text-xs font-medium text-slate-500">Unresolved Tickets</div>
            <div className="mt-1 text-2xl font-bold text-red-600">
              {isLoading ? '—' : summary?.unresolvedTickets ?? 0}
            </div>
          </div>
          <Ticket className="h-5 w-5 text-red-600" />
        </Card>
      </div>

      <Card className="overflow-hidden">
        <div className="flex items-center justify-between border-b border-slate-100 px-6 py-4">
          <h2 className="text-base font-semibold text-slate-900">My Assigned Clients</h2>
          <Link to="/staff/calendar" className="text-xs font-medium text-blue-600 hover:underline flex items-center gap-1">
            <Calendar className="h-3.5 w-3.5" /> Open Calendar Builder
          </Link>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 text-xs font-semibold text-slate-600 border-b border-slate-200">
              <tr>
                <th className="px-6 py-3">Client</th>
                <th className="px-6 py-3">Target</th>
                <th className="px-6 py-3">Posted</th>
                <th className="px-6 py-3">Pending</th>
                <th className="px-6 py-3">Completion</th>
                <th className="px-6 py-3">Invoice</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {clients.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-6 py-8 text-center text-slate-500">
                    No clients assigned to you yet.
                  </td>
                </tr>
              ) : (
                clients.map((c: any) => (
                  <tr key={c._id} className="hover:bg-slate-50">
                    <td className="px-6 py-3.5 font-medium">
                      <Link to={`/staff/clients/${c._id}`} className="text-slate-900 hover:text-blue-600 hover:underline">
                        {c.businessName}
                      </Link>
                    </td>
                    <td className="px-6 py-3.5">{c.monthlyTarget}</td>
                    <td className="px-6 py-3.5 text-emerald-700 font-semibold">{c.posted}</td>
                    <td className="px-6 py-3.5 text-amber-700 font-semibold">{c.pending}</td>
                    <td className="px-6 py-3.5">{c.completion}%</td>
                    <td className="px-6 py-3.5">
                      <Badge variant={c.invoiceStatus === 'PAID' ? 'success' : 'warning'}>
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
    </div>
  );
}
