import React, { useState } from 'react';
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
  Sparkles,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { RoleBadge } from '../components/StatusBadge';

export default function DashboardLayout() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [mobileOpen, setMobileOpen] = useState(false);

  const handleLogout = async () => {
    await logout();
    navigate('/login');
  };

  const navSections = [
    {
      label: 'Workspace',
      items: [
        { to: '/dashboard', label: 'User Dashboard', icon: LayoutDashboard },
        { to: '/analyze', label: 'Moderation Studio', icon: ScanText },
        { to: '/history', label: 'Moderation History', icon: History },
      ],
    },
  ];

  if (user?.role === 'moderator' || user?.role === 'admin') {
    navSections.push({
      label: 'Moderation',
      items: [{ to: '/moderator', label: 'Moderator Queue', icon: UserCheck }],
    });
  }

  if (user?.role === 'admin') {
    navSections.push({
      label: 'Administration',
      items: [
        { to: '/admin', label: 'Admin Overview', icon: ShieldAlert },
        { to: '/admin/users', label: 'User Management', icon: Users },
        { to: '/admin/policies', label: 'Policy Engine', icon: Sliders },
        { to: '/admin/analytics', label: 'Analytics & Logs', icon: BarChart3 },
      ],
    });
  }

  navSections.push({
    label: 'Account',
    items: [{ to: '/settings', label: 'Profile Settings', icon: Settings }],
  });

  const SidebarContent = () => (
    <div className="relative flex h-full flex-col overflow-hidden bg-gradient-to-b from-[#090B1E] via-[#0F1638] to-[#1A133C] text-slate-200">
      <div className="pointer-events-none absolute -top-24 -right-24 h-56 w-56 rounded-full bg-indigo-500/20 blur-3xl" />
      <div className="pointer-events-none absolute bottom-10 -left-20 h-48 w-48 rounded-full bg-cyan-500/15 blur-3xl" />

      <div className="relative flex items-center justify-between border-b border-white/10 px-5 py-4">
        <Link to="/" className="flex items-center gap-2.5">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-violet-500 via-indigo-500 to-cyan-500 text-white shadow-lg shadow-indigo-500/30">
            <ShieldCheck className="h-5 w-5" />
          </div>
          <div>
            <span className="block text-base font-extrabold tracking-tight text-white">SafeText AI</span>
            <span className="block text-[11px] font-semibold bg-gradient-to-r from-cyan-300 to-violet-300 bg-clip-text text-transparent">
              Multimodal Trust & XAI
            </span>
          </div>
        </Link>
        <button
          type="button"
          onClick={() => setMobileOpen(false)}
          className="rounded-lg p-1 text-slate-400 hover:bg-white/10 lg:hidden"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      <nav className="relative flex-1 space-y-6 overflow-y-auto px-3 py-5">
        {navSections.map((section) => (
          <div key={section.label}>
            <p className="px-3 text-[11px] font-bold uppercase tracking-wider text-indigo-300/70">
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
                      `flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-all ${
                        isActive
                          ? 'bg-gradient-to-r from-violet-600 via-indigo-600 to-cyan-600 text-white shadow-lg shadow-indigo-500/25'
                          : 'text-slate-300 hover:bg-white/10 hover:text-white'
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

      <div className="relative border-t border-white/10 p-4">
        <div className="rounded-xl border border-white/10 bg-white/5 backdrop-blur-md p-3">
          <p className="truncate text-sm font-semibold text-white">{user?.full_name}</p>
          <p className="truncate text-xs text-indigo-200/70">{user?.email}</p>
          <div className="mt-2.5 flex items-center justify-between">
            <RoleBadge role={user?.role} />
            <button
              type="button"
              onClick={handleLogout}
              className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-medium text-slate-300 hover:bg-white/10 hover:text-white transition"
            >
              <LogOut className="h-3.5 w-3.5" /> Logout
            </button>
          </div>
        </div>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen">
      {/* Desktop Sidebar */}
      <aside className="hidden w-64 shrink-0 lg:block">
        <div className="sticky top-0 h-screen">
          <SidebarContent />
        </div>
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div className="fixed inset-0 bg-navy-950/70 backdrop-blur-sm" onClick={() => setMobileOpen(false)} />
          <div className="relative z-10 w-64">
            <SidebarContent />
          </div>
        </div>
      )}

      {/* Main Content */}
      <div className="flex flex-1 flex-col min-w-0">
        <header className="sticky top-0 z-30 flex items-center justify-between border-b border-indigo-100/90 bg-white/75 px-4 py-3 backdrop-blur-xl sm:px-6 lg:px-8">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="rounded-lg border border-indigo-200 p-2 text-slate-700 hover:bg-indigo-50 lg:hidden"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="hidden sm:flex items-center gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-[11px] font-bold text-emerald-700">
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 animate-pulse" />
                Detoxify + Vision XAI
              </span>
              <span className="text-xs font-medium text-slate-500 flex items-center gap-1">
                <Sparkles className="h-3.5 w-3.5 text-indigo-500" />
                Explainable Text & Image Moderation
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            <Link to="/analyze?mode=image" className="btn-secondary py-2 text-xs">
              <ImagePlus className="h-3.5 w-3.5 text-cyan-600" /> Image Scan
            </Link>
            <Link to="/analyze" className="btn-primary py-2 text-xs">
              <ScanText className="h-3.5 w-3.5" /> Analyze Text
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
