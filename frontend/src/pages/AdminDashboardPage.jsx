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
        <Loader2 className="h-5 w-5 animate-spin text-indigo-600" /> Loading Admin Control Plane...
      </div>
    );
  }

  const s = data?.summary || {};
  const ai = data?.ai_health || {};

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold gradient-title">Admin Dashboard</h1>
          <p className="text-sm text-slate-500">
            Organization-wide moderation telemetry, multimodal AI health, and governance shortcuts.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link to="/admin/policies" className="btn-secondary">
            <Sliders className="h-4 w-4 text-indigo-600" /> Policy Engine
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
          accent="cyan"
        />
        <StatCard
          title="Analyzed Items"
          value={s.total_analyzed ?? 0}
          subtitle={`${s.text_analyzed ?? 0} text • ${s.image_analyzed ?? 0} image`}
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
                <defs>
                  <linearGradient id="gradApproved" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#10B981" stopOpacity={0.45} />
                    <stop offset="95%" stopColor="#10B981" stopOpacity={0.05} />
                  </linearGradient>
                  <linearGradient id="gradFlagged" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#F59E0B" stopOpacity={0.45} />
                    <stop offset="95%" stopColor="#F59E0B" stopOpacity={0.05} />
                  </linearGradient>
                  <linearGradient id="gradBlocked" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#F43F5E" stopOpacity={0.45} />
                    <stop offset="95%" stopColor="#F43F5E" stopOpacity={0.05} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#E0E7FF" />
                <XAxis dataKey="date" tick={{ fontSize: 11, fill: '#64748B' }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#64748B' }} />
                <Tooltip contentStyle={{ borderRadius: '12px', border: '1px solid #C7D2FE' }} />
                <Area type="monotone" dataKey="approved" stackId="1" stroke="#10B981" fill="url(#gradApproved)" />
                <Area type="monotone" dataKey="flagged" stackId="1" stroke="#F59E0B" fill="url(#gradFlagged)" />
                <Area type="monotone" dataKey="blocked" stackId="1" stroke="#F43F5E" fill="url(#gradBlocked)" />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="saas-card p-6 space-y-4 lg:col-span-4">
          <div className="flex items-center gap-2">
            <Cpu className="h-4 w-4 text-indigo-600" />
            <h2 className="text-base font-bold text-navy-900">AI Service Health</h2>
          </div>

          <div className="space-y-3 text-xs">
            <div className="flex items-center justify-between rounded-xl border border-indigo-100 bg-indigo-50/30 p-3">
              <div>
                <p className="font-bold text-navy-900">Detoxify Toxicity Engine</p>
                <p className="text-slate-500">{ai.detoxify_model}</p>
              </div>
              <span
                className={`rounded-full px-2.5 py-0.5 font-bold ${
                  ai.detoxify_loaded
                    ? 'bg-emerald-100 text-emerald-800'
                    : 'bg-rose-100 text-rose-800'
                }`}
              >
                {ai.detoxify_loaded ? 'Online' : 'Offline'}
              </span>
            </div>

            <div className="flex items-center justify-between rounded-xl border border-indigo-100 bg-indigo-50/30 p-3">
              <div>
                <p className="font-bold text-navy-900">ELECTRA Encoder</p>
                <p className="text-slate-500 truncate max-w-[170px]">{ai.electra_model}</p>
              </div>
              <span
                className={`rounded-full px-2.5 py-0.5 font-bold ${
                  ai.electra_loaded
                    ? 'bg-emerald-100 text-emerald-800'
                    : 'bg-amber-100 text-amber-800'
                }`}
              >
                {ai.electra_loaded ? 'Online' : 'Unavailable'}
              </span>
            </div>

            <div className="flex items-center justify-between rounded-xl border border-indigo-100 bg-indigo-50/30 p-3">
              <div>
                <p className="font-bold text-navy-900">Explainable AI</p>
                <p className="text-slate-500">{ai.explainability_method} + perturbation</p>
              </div>
              <span className="rounded-full bg-indigo-100 px-2.5 py-0.5 font-bold text-indigo-800">
                {ai.explainability_enabled ? 'Enabled' : 'Disabled'}
              </span>
            </div>

            <div className="flex items-center justify-between rounded-xl border border-indigo-100 bg-indigo-50/30 p-3">
              <div>
                <p className="font-bold text-navy-900">Vision & Rewriter AI</p>
                <p className="text-slate-500">{ai.vision_provider || ai.llm_provider}</p>
              </div>
              <span
                className={`rounded-full px-2.5 py-0.5 font-bold ${
                  ai.vision_configured || ai.llm_configured
                    ? 'bg-cyan-100 text-cyan-800'
                    : 'bg-amber-100 text-amber-800'
                }`}
              >
                {ai.vision_configured || ai.llm_configured ? 'Configured' : 'Key Missing'}
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
