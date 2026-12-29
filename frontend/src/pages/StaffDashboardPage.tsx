import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { Calendar, CheckCircle2, Clock, Ticket, Users } from 'lucide-react';
import { api } from '../lib/api';
import { MONTHS } from '../lib/utils';
import { Card, ProgressBar, Select, Skeleton } from '../components/ui';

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
          <h1 className="text-2xl font-bold text-zinc-900">Staff Workspace</h1>
          <p className="text-sm text-zinc-500">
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
        <Card className="p-5 flex items-center justify-between hover:shadow-md">
          <div>
            <div className="text-xs font-medium text-zinc-500">Assigned Clients</div>
            <div className="mt-1.5 text-2xl font-bold text-zinc-900 tabular-nums">
              {isLoading ? <Skeleton className="h-7 w-14 mt-1" /> : summary?.totalActiveClients ?? 0}
            </div>
          </div>
          <div className="rounded-xl bg-rose-50 border border-rose-100 p-3">
            <Users className="h-5 w-5 text-rose-600" />
          </div>
        </Card>
        <Card className="p-5 flex items-center justify-between hover:shadow-md">
          <div>
            <div className="text-xs font-medium text-zinc-500">Posted Deliverables</div>
            <div className="mt-1.5 text-2xl font-bold text-emerald-600 tabular-nums">
              {isLoading ? <Skeleton className="h-7 w-14 mt-1" /> : summary?.totalPostedContent ?? 0}
            </div>
          </div>
          <div className="rounded-xl bg-emerald-50 border border-emerald-100 p-3">
            <CheckCircle2 className="h-5 w-5 text-emerald-600" />
          </div>
        </Card>
        <Card className="p-5 flex items-center justify-between hover:shadow-md">
          <div>
            <div className="text-xs font-medium text-zinc-500">Pending Deliverables</div>
            <div className="mt-1.5 text-2xl font-bold text-amber-600 tabular-nums">
              {isLoading ? <Skeleton className="h-7 w-14 mt-1" /> : summary?.totalPendingContent ?? 0}
            </div>
          </div>
          <div className="rounded-xl bg-amber-50 border border-amber-100 p-3">
            <Clock className="h-5 w-5 text-amber-600" />
          </div>
        </Card>
        <Card className="p-5 flex items-center justify-between hover:shadow-md">
          <div>
            <div className="text-xs font-medium text-zinc-500">Unresolved Tickets</div>
            <div className="mt-1.5 text-2xl font-bold text-red-600 tabular-nums">
              {isLoading ? <Skeleton className="h-7 w-14 mt-1" /> : summary?.unresolvedTickets ?? 0}
            </div>
          </div>
          <div className="rounded-xl bg-red-50 border border-red-100 p-3">
            <Ticket className="h-5 w-5 text-red-600" />
          </div>
        </Card>
      </div>

      <Card className="overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-zinc-100 px-4 sm:px-6 py-4">
          <h2 className="text-base font-semibold text-zinc-900">My Assigned Clients</h2>
          <Link to="/staff/calendar" className="text-xs font-semibold text-rose-600 hover:underline flex items-center gap-1">
            <Calendar className="h-3.5 w-3.5" /> Open Calendar Builder
          </Link>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-zinc-50 text-xs font-semibold text-zinc-600 border-b border-zinc-200">
              <tr>
                <th className="px-6 py-3">Client</th>
                <th className="px-6 py-3">Target</th>
                <th className="px-6 py-3">Posted</th>
                <th className="px-6 py-3">Pending</th>
                <th className="px-6 py-3">Completion</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-100">
              {clients.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-6 py-8 text-center text-zinc-500">
                    No clients assigned to you yet.
                  </td>
                </tr>
              ) : (
                clients.map((c: any) => (
                  <tr key={c._id} className="hover:bg-zinc-50/80 transition-colors">
                    <td className="px-6 py-3.5 font-medium">
                      <Link to={`/staff/clients/${c._id}`} className="text-zinc-900 hover:text-rose-600 hover:underline">
                        {c.businessName}
                      </Link>
                    </td>
                    <td className="px-6 py-3.5 tabular-nums">{c.monthlyTarget}</td>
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
