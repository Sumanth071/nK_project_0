import React, { useEffect, useState } from 'react';
import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom';
import {
  ShieldCheck,
  LayoutDashboard,
  ScanText,
  ImagePlus,
  History,
  UserCheck,
  BarChart3,
  Users,
  Sliders,
  Settings,
  LogOut,
  Menu,
  X,
  ShieldAlert,
  MessageSquare,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { RoleBadge } from '../components/StatusBadge';
import { systemApi } from '../services/api';

export default function DashboardLayout() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [health, setHealth] = useState(null);

  useEffect(() => {
    systemApi
      .health()
      .then((res) => setHealth(res.data))
      .catch(() => {});
  }, []);

  const handleLogout = async () => {
    await logout();
    navigate('/login');
  };

  const navSections = [
    {
      label: 'Workspace',
      items: [
        { to: '/dashboard', label: 'Home Overview', icon: LayoutDashboard },
        { to: '/analyze', label: 'Moderation Studio', icon: ScanText },
        { to: '/client-demo', label: 'Client Live Demo', icon: MessageSquare },
        { to: '/history', label: 'Submission History', icon: History },
      ],
    },
  ];

  if (user?.role === 'moderator' || user?.role === 'admin') {
    navSections.push({
      label: 'Human Review',
      items: [{ to: '/moderator', label: 'Review Queue', icon: UserCheck }],
    });
  }

  if (user?.role === 'admin') {
    navSections.push({
      label: 'Governance',
      items: [
        { to: '/admin', label: 'Control Plane & AI', icon: ShieldAlert },
        { to: '/admin/users', label: 'Team & Roles', icon: Users },
        { to: '/admin/policies', label: 'Policy Rules', icon: Sliders },
        { to: '/admin/analytics', label: 'Analytics & Audit', icon: BarChart3 },
      ],
    });
  }

  navSections.push({
    label: 'Account',
    items: [{ to: '/settings', label: 'Preferences', icon: Settings }],
  });

  const initials = (user?.full_name || user?.email || 'U')
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0].toUpperCase())
    .join('');

  const SidebarContent = () => (
    <div className="flex h-full flex-col border-r border-[#E6E2DA] bg-[#FAF8F4] text-zinc-800">
      <div className="flex items-center justify-between border-b border-[#E6E2DA] px-5 py-4">
        <Link to="/" className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-teal-700 text-white shadow-sm">
            <ShieldCheck className="h-5 w-5" />
          </div>
          <div>
            <span className="block text-base font-extrabold tracking-tight text-zinc-900">
              SafeText
            </span>
            <span className="block text-[11px] font-medium text-teal-700">
              Human Trust Studio
            </span>
          </div>
        </Link>
        <button
          type="button"
          onClick={() => setMobileOpen(false)}
          className="rounded-lg p-1 text-zinc-500 hover:bg-stone-200/60 lg:hidden"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      <nav className="flex-1 space-y-6 overflow-y-auto px-3.5 py-5">
        {navSections.map((section) => (
          <div key={section.label}>
            <p className="px-3 text-[11px] font-bold uppercase tracking-wider text-zinc-400">
              {section.label}
            </p>
            <div className="mt-2 space-y-1">
              {section.items.map((item) => {
                const Icon = item.icon;
                return (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    end={item.to === '/admin' || item.to === '/moderator'}
                    onClick={() => setMobileOpen(false)}
                    className={({ isActive }) =>
                      `flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-semibold transition-all ${
                        isActive
                          ? 'bg-zinc-900 text-white shadow-sm'
                          : 'text-zinc-600 hover:bg-[#EFECE6] hover:text-zinc-900'
                      }`
                    }
                  >
                    <Icon className="h-4 w-4 shrink-0" />
                    <span>{item.label}</span>
                  </NavLink>
                );
              })}
            </div>
          </div>
        ))}
      </nav>

      <div className="border-t border-[#E6E2DA] p-4">
        <div className="rounded-2xl border border-[#E6E2DA] bg-white p-3.5 shadow-sm">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-teal-50 border border-teal-200 text-xs font-extrabold text-teal-800">
              {initials}
            </div>
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-bold text-zinc-900">{user?.full_name}</p>
              <p className="truncate text-xs text-zinc-500">{user?.email}</p>
            </div>
          </div>
          <div className="mt-3 flex items-center justify-between border-t border-stone-100 pt-2.5">
            <RoleBadge role={user?.role} />
            <button
              type="button"
              onClick={handleLogout}
              className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-semibold text-zinc-500 hover:bg-stone-100 hover:text-zinc-900 transition"
            >
              <LogOut className="h-3.5 w-3.5" /> Sign out
            </button>
          </div>
        </div>
      </div>
    </div>
  );

  const genaiReady = health?.ai?.llm_configured;
  const detoxifyReady = health?.ai?.detoxify_loaded;

  return (
    <div className="flex min-h-screen bg-[#F7F5F0]">
      {/* Desktop Sidebar */}
      <aside className="hidden w-64 shrink-0 lg:block">
        <div className="sticky top-0 h-screen">
          <SidebarContent />
        </div>
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-zinc-950/40 backdrop-blur-sm"
            onClick={() => setMobileOpen(false)}
          />
          <div className="relative z-10 w-64">
            <SidebarContent />
          </div>
        </div>
      )}

      {/* Main Content */}
      <div className="flex flex-1 flex-col min-w-0">
        <header className="sticky top-0 z-30 flex items-center justify-between border-b border-[#E6E2DA] bg-[#FAF8F4]/90 px-4 py-3 backdrop-blur-md sm:px-6 lg:px-8">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="rounded-xl border border-[#D8D3C8] bg-white p-2 text-zinc-700 hover:bg-stone-100 lg:hidden"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="hidden sm:flex items-center gap-2.5">
              <span
                className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${
                  detoxifyReady
                    ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                    : 'border-amber-200 bg-amber-50 text-amber-800'
                }`}
              >
                <span
                  className={`h-1.5 w-1.5 rounded-full ${
                    detoxifyReady ? 'bg-emerald-500' : 'bg-amber-500'
                  }`}
                />
                {detoxifyReady ? 'Toxicity AI Ready' : 'AI Warming Up'}
              </span>
              {health && (
                <span
                  className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${
                    genaiReady
                      ? 'border-teal-200 bg-teal-50 text-teal-800'
                      : 'border-rose-200 bg-rose-50 text-rose-800'
                  }`}
                >
                  {genaiReady
                    ? `Vision & Rewrite: ${health.ai.llm_provider}`
                    : 'GenAI Key Needed'}
                </span>
              )}
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            <Link to="/analyze?mode=image" className="btn-secondary py-2 text-xs">
              <ImagePlus className="h-3.5 w-3.5 text-teal-700" /> Check Image
            </Link>
            <Link to="/analyze" className="btn-primary py-2 text-xs">
              <ScanText className="h-3.5 w-3.5" /> Check Text
            </Link>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8 animate-fade-in">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
