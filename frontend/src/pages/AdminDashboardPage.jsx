import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Users,
  UserCheck,
  Activity,
  Clock,
  Target,
  Cpu,
  Sliders,
  BarChart3,
  Loader2,
} from 'lucide-react';
import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  CartesianGrid,
} from 'recharts';
import StatCard from '../components/StatCard';
import { adminApi, extractErrorMessage } from '../services/api';

export default function AdminDashboardPage() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    adminApi
      .analytics()
      .then((res) => setData(res.data))
      .catch((err) => setError(extractErrorMessage(err, 'Failed to load admin dashboard.')))
      .finally(() => setLoading(false));
  }, []);

  if (loading) {
    return (
      <div className="flex h-64 items-center justify-center gap-2 text-slate-500">
        <Loader2 className="h-5 w-5 animate-spin text-brand-700" /> Loading Admin Control Plane...
      </div>
    );
  }

  const s = data?.summary || {};
  const ai = data?.ai_health || {};

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-navy-900">Admin Dashboard</h1>
          <p className="text-sm text-slate-500">
            Organization-wide moderation telemetry, AI health, and governance shortcuts.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link to="/admin/policies" className="btn-secondary">
            <Sliders className="h-4 w-4" /> Policy Engine
          </Link>
          <Link to="/admin/analytics" className="btn-primary">
            <BarChart3 className="h-4 w-4" /> Full Analytics
          </Link>
        </div>
      </div>

      {error && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
          {error}
        </div>
      )}

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-5">
        <StatCard title="Total Users" value={s.total_users ?? 0} icon={Users} accent="navy" />
        <StatCard
          title="Moderators"
          value={s.total_moderators ?? 0}
          icon={UserCheck}
          accent="brand"
        />
        <StatCard
          title="Analyzed Messages"
          value={s.total_analyzed ?? 0}
          icon={Activity}
          accent="emerald"
        />
        <StatCard
          title="Pending Reviews"
          value={s.pending_reviews ?? 0}
          icon={Clock}
          accent="amber"
        />
        <StatCard
          title="AI Agreement Rate"
          value={s.model_agreement_rate !== null && s.model_agreement_rate !== undefined ? `${s.model_agreement_rate}%` : 'N/A'}
          subtitle={`${s.human_reviews_count ?? 0} human reviews`}
          icon={Target}
          accent="brand"
        />
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="saas-card p-6 lg:col-span-8">
          <div className="mb-4">
            <h2 className="text-base font-bold text-navy-900">14-Day Moderation Volume</h2>
            <p className="text-xs text-slate-500">Approved vs Flagged vs Blocked daily trend</p>
          </div>
          <div className="h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={data?.daily_series || []}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                <XAxis dataKey="date" tick={{ fontSize: 11, fill: '#64748B' }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#64748B' }} />
                <Tooltip />
                <Area type="monotone" dataKey="approved" stackId="1" stroke="#10B981" fill="#D1FAE5" />
                <Area type="monotone" dataKey="flagged" stackId="1" stroke="#F59E0B" fill="#FEF3C7" />
                <Area type="monotone" dataKey="blocked" stackId="1" stroke="#E11D48" fill="#FFE4E6" />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="saas-card p-6 space-y-4 lg:col-span-4">
          <div className="flex items-center gap-2">
            <Cpu className="h-4 w-4 text-brand-700" />
            <h2 className="text-base font-bold text-navy-900">AI Service Health</h2>
          </div>

          <div className="space-y-3 text-xs">
            <div className="flex items-center justify-between rounded-xl border border-slate-200 p-3">
              <div>
                <p className="font-semibold text-navy-900">Detoxify Toxicity Engine</p>
                <p className="text-slate-500">{ai.detoxify_model}</p>
              </div>
              <span
                className={`rounded-full px-2.5 py-0.5 font-semibold ${
                  ai.detoxify_loaded
                    ? 'bg-emerald-50 text-emerald-700'
                    : 'bg-rose-50 text-rose-700'
                }`}
              >
                {ai.detoxify_loaded ? 'Online' : 'Offline'}
              </span>
            </div>

            <div className="flex items-center justify-between rounded-xl border border-slate-200 p-3">
              <div>
                <p className="font-semibold text-navy-900">ELECTRA Encoder</p>
                <p className="text-slate-500 truncate max-w-[170px]">{ai.electra_model}</p>
              </div>
              <span
                className={`rounded-full px-2.5 py-0.5 font-semibold ${
                  ai.electra_loaded
                    ? 'bg-emerald-50 text-emerald-700'
                    : 'bg-amber-50 text-amber-800'
                }`}
              >
                {ai.electra_loaded ? 'Online' : 'Unavailable'}
              </span>
            </div>

            <div className="flex items-center justify-between rounded-xl border border-slate-200 p-3">
              <div>
                <p className="font-semibold text-navy-900">Explainable AI</p>
                <p className="text-slate-500">{ai.explainability_method}</p>
              </div>
              <span className="rounded-full bg-brand-50 px-2.5 py-0.5 font-semibold text-brand-700">
                {ai.explainability_enabled ? 'Enabled' : 'Disabled'}
              </span>
            </div>

            <div className="flex items-center justify-between rounded-xl border border-slate-200 p-3">
              <div>
                <p className="font-semibold text-navy-900">Generative Rewriter</p>
                <p className="text-slate-500">{ai.llm_provider}</p>
              </div>
              <span
                className={`rounded-full px-2.5 py-0.5 font-semibold ${
                  ai.llm_configured
                    ? 'bg-emerald-50 text-emerald-700'
                    : 'bg-amber-50 text-amber-800'
                }`}
              >
                {ai.llm_configured ? 'Configured' : 'Key Missing'}
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
