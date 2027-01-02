import React, { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  Bell,
  Calendar,
  CheckSquare,
  ChevronLeft,
  ChevronRight,
  FileBarChart2,
  FileText,
  Grid3X3,
  LayoutDashboard,
  LogOut,
  Megaphone,
  Menu,
  MessageSquarePlus,
  Receipt,
  Send,
  Settings,
  Ticket,
  TrendingUp,
  UserCheck,
  Users,
  X,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { api } from '../../lib/api';
import { cn, formatDate } from '../../lib/utils';
import { NotificationRecord } from '../../types';

interface NavItem {
  label: string;
  to: string;
  icon: React.ComponentType<{ className?: string }>;
}

export function PortalLayout({ children }: { children: React.ReactNode }) {
  const { user, logout } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);

  const { data: notifData } = useQuery({
    queryKey: ['notifications'],
    queryFn: async () => {
      const res = await api.get('/notifications');
      return res.data as { notifications: NotificationRecord[]; unreadCount: number };
    },
    refetchInterval: 30000,
  });

  const { data: ticketUnreadData } = useQuery({
    queryKey: ['tickets-unread-count'],
    queryFn: async () => {
      const res = await api.get('/tickets/unread-count');
      return res.data as { unreadCount: number };
    },
    refetchInterval: 30000,
  });

  const markAllRead = useMutation({
    mutationFn: () => api.post('/notifications/read-all'),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['notifications'] }),
  });

  if (!user) return null;

  const adminNav: NavItem[] = [
    { label: 'Overview', to: '/admin', icon: LayoutDashboard },
    { label: 'Clients', to: '/admin/clients', icon: Users },
    { label: 'Assignments', to: '/admin/assignments', icon: UserCheck },
    { label: 'Staff', to: '/admin/staff', icon: UserCheck },
    { label: 'Content Calendar', to: '/admin/calendar', icon: Calendar },
    { label: 'Content Tracker', to: '/admin/tracker', icon: CheckSquare },
    { label: 'Feed Planner', to: '/admin/feed-planner', icon: Grid3X3 },
    { label: 'Performance Reports', to: '/admin/reports', icon: FileBarChart2 },
    { label: 'Growth Records', to: '/admin/growth-records', icon: TrendingUp },
    { label: 'Sharing History', to: '/admin/sharing', icon: Send },
    { label: 'Broadcast Mail', to: '/admin/broadcast', icon: Megaphone },
    { label: 'Tickets', to: '/admin/tickets', icon: Ticket },
    { label: 'Invoices', to: '/admin/invoices', icon: Receipt },
    { label: 'Settings', to: '/admin/settings', icon: Settings },
  ];

  const staffNav: NavItem[] = [
    { label: 'Dashboard', to: '/staff', icon: LayoutDashboard },
    { label: 'My Clients', to: '/staff/clients', icon: Users },
    { label: 'Content Calendar', to: '/staff/calendar', icon: Calendar },
    { label: 'Content Tracker', to: '/staff/tracker', icon: CheckSquare },
    { label: 'Feed Planner', to: '/staff/feed-planner', icon: Grid3X3 },
    { label: 'Performance Reports', to: '/staff/reports', icon: FileBarChart2 },
    { label: 'Growth Records', to: '/staff/growth-records', icon: TrendingUp },
    { label: 'Sharing History', to: '/staff/sharing', icon: Send },
    { label: 'Ticket Inbox', to: '/staff/tickets', icon: Ticket },
    { label: 'Profile', to: '/staff/profile', icon: Settings },
  ];

  const clientNav: NavItem[] = [
    { label: 'Overview', to: '/client', icon: LayoutDashboard },
    { label: 'Content Calendar', to: '/client/calendar', icon: Calendar },
    { label: 'Feed Preview', to: '/client/feed-preview', icon: Grid3X3 },
    { label: 'Performance Reports', to: '/client/reports', icon: FileBarChart2 },
    { label: 'Invoices', to: '/client/invoices', icon: FileText },
    { label: 'Raise a Ticket', to: '/client/tickets', icon: MessageSquarePlus },
  ];

  const navItems =
    user.role === 'ADMIN' ? adminNav : user.role === 'STAFF' ? staffNav : clientNav;

  const handleLogout = async () => {
    const role = user.role;
    await logout();
    navigate(role === 'ADMIN' ? '/admin/login' : role === 'STAFF' ? '/staff/login' : '/client/login');
  };

  const unreadCount = notifData?.unreadCount || 0;
  const unreadTicketCount = ticketUnreadData?.unreadCount || 0;

  return (
    <div className="min-h-screen flex bg-[#F9F9FB]">
      {/* Mobile overlay */}
      {mobileOpen && (
        <div
          className="fixed inset-0 z-40 bg-zinc-950/30 backdrop-blur-xs lg:hidden"
          onClick={() => setMobileOpen(false)}
        />
      )}

      {/* Editorial Light Sidebar */}
      <aside
        className={cn(
          'fixed inset-y-0 left-0 z-50 flex flex-col border-r border-zinc-200/80 bg-white transition-all duration-200 lg:static',
          collapsed ? 'w-[76px]' : 'w-64',
          mobileOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'
        )}
      >
        <div className="flex h-16 items-center justify-between px-4 border-b border-zinc-100">
          {!collapsed ? (
            <div className="flex items-center gap-2">
              <img src="/logo.png" alt="Userox flow" className="h-9 w-auto object-contain" />
            </div>
          ) : (
            <img src="/icon-192.png" alt="Userox flow" className="mx-auto h-8 w-8 rounded-lg object-contain" />
          )}

          <button
            onClick={() => setCollapsed(!collapsed)}
            className="hidden lg:inline-flex rounded-full p-1.5 text-zinc-400 hover:bg-zinc-100 hover:text-zinc-900 cursor-pointer transition-colors"
            title="Toggle sidebar"
          >
            {collapsed ? <ChevronRight className="h-4 w-4" /> : <ChevronLeft className="h-4 w-4" />}
          </button>
          <button
            onClick={() => setMobileOpen(false)}
            className="lg:hidden rounded-full p-1.5 text-zinc-500 hover:bg-zinc-100"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-3 py-5 space-y-1.5">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active =
              location.pathname === item.to ||
              (item.to !== '/admin' &&
                item.to !== '/staff' &&
                item.to !== '/client' &&
                location.pathname.startsWith(item.to));

            const isTicketNav =
              item.to === '/admin/tickets' ||
              item.to === '/staff/tickets' ||
              item.to === '/client/tickets';
            const showTicketDot = isTicketNav && unreadTicketCount > 0;

            return (
              <Link
                key={item.to}
                to={item.to}
                onClick={() => setMobileOpen(false)}
                className={cn(
                  'relative flex items-center gap-3 rounded-full px-3.5 py-2.5 text-sm font-medium transition-all duration-150',
                  active
                    ? 'bg-zinc-900 text-white shadow-sm'
                    : 'text-zinc-600 hover:bg-zinc-100 hover:text-zinc-900'
                )}
              >
                <div className="relative shrink-0">
                  <Icon className={cn('h-4 w-4 shrink-0', active ? 'text-white' : 'text-zinc-500')} />
                  {collapsed && showTicketDot && (
                    <span
                      className="absolute -right-1 -top-1 h-2 w-2 rounded-full bg-rose-600 ring-2 ring-white"
                      aria-label="Unread tickets"
                    />
                  )}
                </div>
                {!collapsed && <span className="truncate flex-1">{item.label}</span>}
                {!collapsed && showTicketDot && (
                  <span
                    className="h-2 w-2 rounded-full bg-rose-600 shrink-0"
                    aria-label="Unread tickets"
                  />
                )}
              </Link>
            );
          })}
        </div>

        <div className="border-t border-zinc-100 p-3">
          <button
            onClick={handleLogout}
            className="flex w-full items-center gap-3 rounded-full px-3.5 py-2.5 text-sm font-medium text-zinc-600 hover:bg-rose-50 hover:text-rose-700 cursor-pointer transition-colors"
          >
            <LogOut className="h-4 w-4 shrink-0" />
            {!collapsed && <span>Sign Out</span>}
          </button>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex flex-1 flex-col min-w-0">
        <header className="sticky top-0 z-30 flex min-h-16 items-center justify-between border-b border-zinc-200/70 bg-white/85 backdrop-blur-md px-4 lg:px-8 pt-[env(safe-area-inset-top)]">
          <div className="flex items-center gap-3">
            <button
              onClick={() => setMobileOpen(true)}
              className="lg:hidden rounded-full p-2 text-zinc-600 hover:bg-zinc-100"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="hidden sm:flex items-center gap-2.5 text-xs font-medium text-zinc-500">
              <span className="rounded-full bg-zinc-100 px-3 py-1 text-zinc-800 font-semibold">
                {user.role} PORTAL
              </span>
              <span className="text-zinc-300">•</span>
              <span>Organise. Track. Report. Grow.</span>
            </div>
          </div>

          <div className="flex items-center gap-3">
            {/* Notifications */}
            <div className="relative">
              <button
                onClick={() => setNotifOpen(!notifOpen)}
                className="relative rounded-full p-2 text-zinc-600 hover:bg-zinc-100 cursor-pointer transition-colors"
                aria-label="Notifications"
              >
                <Bell className="h-5 w-5" />
                {unreadCount > 0 && (
                  <span className="absolute right-1 top-1 flex h-4 w-4 items-center justify-center rounded-full bg-rose-600 text-[10px] font-bold text-white">
                    {unreadCount > 9 ? '9+' : unreadCount}
                  </span>
                )}
              </button>

              {notifOpen && (
                <div className="absolute right-0 mt-2 w-[min(20rem,calc(100vw-2rem))] rounded-2xl border border-zinc-200 bg-white shadow-xl z-50 overflow-hidden">
                  <div className="flex items-center justify-between border-b border-zinc-100 px-4 py-3">
                    <span className="text-sm font-bold text-zinc-900">Notifications</span>
                    {unreadCount > 0 && (
                      <button
                        onClick={() => markAllRead.mutate()}
                        className="text-xs font-semibold text-rose-600 hover:underline cursor-pointer"
                      >
                        Mark all read
                      </button>
                    )}
                  </div>
                  <div className="max-h-72 overflow-y-auto divide-y divide-zinc-100">
                    {(notifData?.notifications || []).length === 0 ? (
                      <div className="p-5 text-center text-xs text-zinc-500">
                        No notifications yet.
                      </div>
                    ) : (
                      (notifData?.notifications || []).slice(0, 8).map((n) => (
                        <div
                          key={n._id}
                          className={cn('px-4 py-3 text-xs', !n.isRead && 'bg-rose-50/40')}
                        >
                          <div className="font-semibold text-zinc-900">{n.title}</div>
                          <div className="text-zinc-600 mt-0.5">{n.message}</div>
                          <div className="text-[10px] text-zinc-400 mt-1">
                            {formatDate(n.createdAt)}
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              )}
            </div>

            {/* User Pill */}
            <div className="flex items-center gap-2.5 rounded-full border border-zinc-200/80 bg-zinc-50/80 py-1 pl-1.5 pr-3.5">
              <div className="flex h-7 w-7 items-center justify-center rounded-full bg-zinc-900 text-[11px] font-bold text-white">
                {user.name.slice(0, 2).toUpperCase()}
              </div>
              <div className="hidden md:block text-left">
                <div className="text-xs font-semibold text-zinc-900 leading-tight">{user.name}</div>
                <div className="text-[10px] text-zinc-500 leading-tight">{user.email}</div>
              </div>
            </div>
          </div>
        </header>

        <main className="flex-1 p-3.5 sm:p-5 lg:p-8 pb-[max(1.25rem,env(safe-area-inset-bottom))] max-w-7xl w-full mx-auto">{children}</main>
      </div>
    </div>
  );
}
