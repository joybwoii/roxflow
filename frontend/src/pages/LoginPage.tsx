import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { toast } from 'sonner';
import { Calendar, CheckCircle2, Grid3X3, ShieldCheck, TrendingUp, UserCheck, Users } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { Button, Card, Input, Label } from '../components/ui';
import { UserRole } from '../types';

export function LoginPage({ portalRole }: { portalRole?: UserRole }) {
  const { login } = useAuth();
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);

  const portalLabel =
    portalRole === 'ADMIN'
      ? 'Admin Portal'
      : portalRole === 'STAFF'
        ? 'Staff Portal'
        : portalRole === 'CLIENT'
          ? 'Client Portal'
          : 'ROXFLOW Workspace';

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      const user = await login(email, password, portalRole);
      toast.success(`Welcome back, ${user.name}`);
      if (user.role === 'ADMIN') navigate('/admin');
      else if (user.role === 'STAFF') navigate('/staff');
      else navigate('/client');
    } catch (err: unknown) {
      const msg =
        (err as { response?: { data?: { message?: string } } })?.response?.data?.message ||
        'Sign in failed';
      toast.error(msg);
    } finally {
      setLoading(false);
    }
  };

  const fillDemo = (demoEmail: string, demoPassword: string) => {
    setEmail(demoEmail);
    setPassword(demoPassword);
  };

  return (
    <div className="min-h-screen bg-[#F9F9FB] flex items-center justify-center p-4 sm:p-8">
      <div className="w-full max-w-5xl grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
        {/* Left Editorial Moodboard Showcase */}
        <div className="hidden lg:flex lg:col-span-6 flex-col space-y-6 pr-4">
          <div className="inline-flex items-center gap-2 self-start rounded-full bg-white border border-zinc-200 px-3.5 py-1.5 text-xs font-semibold text-zinc-800 shadow-xs">
            <span className="h-2 w-2 rounded-full bg-rose-600" />
            Userox Innovations
          </div>

          <div>
            <h1 className="text-4xl font-extrabold tracking-tight text-zinc-900 leading-tight">
              Organise. Track. <br />
              <span className="text-rose-600">Report. Grow.</span>
            </h1>
            <p className="mt-3 text-sm text-zinc-600 max-w-md leading-relaxed">
              ROXFLOW brings monthly content calendars, visual feed planning, deliverable tracking,
              performance reports, and client support into one calm, visual workspace.
            </p>
          </div>

          {/* Pinterest-style Bento Preview Cards */}
          <div className="grid grid-cols-2 gap-3.5 pt-2">
            <Card className="p-4 bg-white hover:shadow-md transition-shadow">
              <div className="flex h-8 w-8 items-center justify-center rounded-full bg-rose-50 text-rose-600 mb-3">
                <Calendar className="h-4 w-4" />
              </div>
              <div className="text-sm font-bold text-zinc-900">Content Calendars</div>
              <div className="text-xs text-zinc-500 mt-1">
                Monthly schedules, special days & branded PDF exports.
              </div>
            </Card>
            <Card className="p-4 bg-white hover:shadow-md transition-shadow mt-4">
              <div className="flex h-8 w-8 items-center justify-center rounded-full bg-emerald-50 text-emerald-600 mb-3">
                <CheckCircle2 className="h-4 w-4" />
              </div>
              <div className="text-sm font-bold text-zinc-900">Live Tracking</div>
              <div className="text-xs text-zinc-500 mt-1">
                Real-time posted vs pending deliverable metrics.
              </div>
            </Card>
            <Card className="p-4 bg-white hover:shadow-md transition-shadow -mt-2">
              <div className="flex h-8 w-8 items-center justify-center rounded-full bg-indigo-50 text-indigo-600 mb-3">
                <Grid3X3 className="h-4 w-4" />
              </div>
              <div className="text-sm font-bold text-zinc-900">Visual Feed Grid</div>
              <div className="text-xs text-zinc-500 mt-1">
                Drag-and-drop 3-column Instagram layout planner.
              </div>
            </Card>
            <Card className="p-4 bg-white hover:shadow-md transition-shadow mt-2">
              <div className="flex h-8 w-8 items-center justify-center rounded-full bg-amber-50 text-amber-600 mb-3">
                <TrendingUp className="h-4 w-4" />
              </div>
              <div className="text-sm font-bold text-zinc-900">Monthly Reports</div>
              <div className="text-xs text-zinc-500 mt-1">
                Verified analytics & downloadable client PDFs.
              </div>
            </Card>
          </div>
        </div>

        {/* Right Sign-In Card */}
        <div className="lg:col-span-6 w-full max-w-md mx-auto">
          <div className="lg:hidden text-center mb-6">
            <div className="inline-flex h-11 w-11 items-center justify-center rounded-full bg-rose-600 text-lg font-extrabold text-white shadow-sm mb-2">
              R
            </div>
            <h1 className="text-2xl font-extrabold text-zinc-900">ROXFLOW</h1>
            <p className="text-xs text-zinc-500">Organise. Track. Report. Grow.</p>
          </div>

          <Card className="p-8 rounded-3xl shadow-[0_12px_40px_-12px_rgba(17,17,17,0.08)]">
            <div className="mb-6">
              <h2 className="text-xl font-bold text-zinc-900">{portalLabel}</h2>
              <p className="text-xs text-zinc-500 mt-1">
                Sign in with your Userox Innovations or Client credentials.
              </p>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <Label htmlFor="email">Email Address</Label>
                <Input
                  id="email"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@company.com"
                />
              </div>

              <div>
                <Label htmlFor="password">Password</Label>
                <Input
                  id="password"
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                />
              </div>

              <Button type="submit" variant="secondary" size="lg" className="w-full" disabled={loading}>
                {loading ? 'Signing in...' : 'Sign In to ROXFLOW'}
              </Button>
            </form>

            {/* Portal switcher */}
            <div className="mt-6 pt-5 border-t border-zinc-100">
              <div className="text-[11px] font-semibold text-zinc-400 uppercase tracking-wider mb-2.5 text-center">
                Switch Portal
              </div>
              <div className="grid grid-cols-3 gap-2 text-xs">
                <Link
                  to="/admin/login"
                  className="flex items-center justify-center gap-1.5 rounded-full border border-zinc-200 py-2 font-medium text-zinc-700 hover:bg-zinc-50 transition-colors"
                >
                  <ShieldCheck className="h-3.5 w-3.5" /> Admin
                </Link>
                <Link
                  to="/staff/login"
                  className="flex items-center justify-center gap-1.5 rounded-full border border-zinc-200 py-2 font-medium text-zinc-700 hover:bg-zinc-50 transition-colors"
                >
                  <UserCheck className="h-3.5 w-3.5" /> Staff
                </Link>
                <Link
                  to="/client/login"
                  className="flex items-center justify-center gap-1.5 rounded-full border border-zinc-200 py-2 font-medium text-zinc-700 hover:bg-zinc-50 transition-colors"
                >
                  <Users className="h-3.5 w-3.5" /> Client
                </Link>
              </div>
            </div>

            {/* Development Demo Credentials */}
            <div className="mt-5 rounded-2xl bg-zinc-50 border border-zinc-200/70 p-3.5">
              <div className="text-[11px] font-semibold text-zinc-600 mb-2">
                Quick-Fill Demo Accounts
              </div>
              <div className="grid grid-cols-3 gap-1.5">
                <button
                  type="button"
                  onClick={() => fillDemo('adminxflow@gmail.com', 'xflow202799#')}
                  className="rounded-full bg-white border border-zinc-200 px-2 py-1.5 text-[11px] font-semibold text-zinc-700 hover:border-zinc-900 cursor-pointer transition-colors"
                >
                  Admin
                </button>
                <button
                  type="button"
                  onClick={() => fillDemo('staff@userox.com', 'Staff@123')}
                  className="rounded-full bg-white border border-zinc-200 px-2 py-1.5 text-[11px] font-semibold text-zinc-700 hover:border-zinc-900 cursor-pointer transition-colors"
                >
                  Staff
                </button>
                <button
                  type="button"
                  onClick={() => fillDemo('client@aurorabotanicals.com', 'Client@123')}
                  className="rounded-full bg-white border border-zinc-200 px-2 py-1.5 text-[11px] font-semibold text-zinc-700 hover:border-zinc-900 cursor-pointer transition-colors"
                >
                  Client
                </button>
              </div>
            </div>
          </Card>
        </div>
      </div>
    </div>
  );
}
