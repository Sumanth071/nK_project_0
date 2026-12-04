import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Activity,
  CheckCircle2,
  AlertTriangle,
  ShieldAlert,
  ShieldBan,
  ScanText,
  ArrowUpRight,
  Loader2,
} from 'lucide-react';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  CartesianGrid,
} from 'recharts';
import StatCard from '../components/StatCard';
import { DecisionBadge } from '../components/StatusBadge';
import { moderationApi, extractErrorMessage } from '../services/api';

export default function UserDashboardPage() {
  const navigate = useNavigate();
  const [summary, setSummary] = useState(null);
  const [loading, setLoading] = useState(true);
  const [quickText, setQuickText] = useState('');
  const [analyzing, setAnalyzing] = useState(false);
  const [error, setError] = useState('');

  const loadSummary = async () => {
    try {
      const res = await moderationApi.dashboardSummary();
      setSummary(res.data);
    } catch (err) {
      setError(extractErrorMessage(err, 'Failed to load dashboard summary.'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadSummary();
  }, []);

  const handleQuickAnalyze = async (e) => {
    e.preventDefault();
    if (!quickText.trim()) return;
    setAnalyzing(true);
    setError('');
    try {
      const res = await moderationApi.analyze({
        text: quickText.trim(),
        language_hint: 'auto',
        include_explanation: true,
      });
      navigate(`/results/${res.data.id}`);
    } catch (err) {
      setError(extractErrorMessage(err, 'Analysis failed.'));
      setAnalyzing(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-navy-900">User Dashboard</h1>
          <p className="text-sm text-slate-500">
            Monitor your analyzed messages, toxicity breakdown, and policy verdicts.
          </p>
        </div>
        <Link to="/analyze" className="btn-primary">
          <ScanText className="h-4 w-4" /> Full Analysis Studio
        </Link>
      </div>

      {error && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
          {error}
        </div>
      )}

      {/* KPI Row */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-5">
        <StatCard
          title="Total Analyzed"
          value={loading ? '—' : summary?.total_analyzed ?? 0}
          icon={Activity}
          accent="navy"
        />
        <StatCard
          title="Safe Messages"
          value={loading ? '—' : summary?.safe_messages ?? 0}
          icon={CheckCircle2}
          accent="emerald"
        />
        <StatCard
          title="Toxic Messages"
          value={loading ? '—' : summary?.toxic_messages ?? 0}
          subtitle="Flagged + Blocked"
          icon={ShieldAlert}
          accent="brand"
        />
        <StatCard
          title="Flagged"
          value={loading ? '—' : summary?.flagged_messages ?? 0}
          icon={AlertTriangle}
          accent="amber"
        />
        <StatCard
          title="Blocked"
          value={loading ? '—' : summary?.blocked_messages ?? 0}
          icon={ShieldBan}
          accent="rose"
        />
      </div>

      {/* Quick Analyze + Toxicity Distribution Chart */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="saas-card p-6 lg:col-span-5 space-y-4">
          <div>
            <h2 className="text-base font-bold text-navy-900">Quick Text Moderation</h2>
            <p className="text-xs text-slate-500">
              Submit text to run Detoxify multi-label scoring, Captum XAI, and policy evaluation.
            </p>
          </div>
          <form onSubmit={handleQuickAnalyze} className="space-y-3">
            <textarea
              rows={5}
              value={quickText}
              onChange={(e) => setQuickText(e.target.value)}
              placeholder="Paste a comment, chat message, or user post to inspect..."
              className="input-field resize-none"
              required
            />
            <button type="submit" disabled={analyzing || !quickText.trim()} className="btn-primary w-full">
              {analyzing ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" /> Analyzing with AI...
                </>
              ) : (
                <>
                  <ScanText className="h-4 w-4" /> Analyze Message
                </>
              )}
            </button>
          </form>
        </div>

        <div className="saas-card p-6 lg:col-span-7">
          <div className="mb-4 flex items-center justify-between">
            <div>
              <h2 className="text-base font-bold text-navy-900">Toxicity Distribution</h2>
              <p className="text-xs text-slate-500">Average confidence (%) across your analyzed texts</p>
            </div>
          </div>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={summary?.category_distribution || []}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                <XAxis dataKey="category" tick={{ fontSize: 11, fill: '#475569' }} />
                <YAxis domain={[0, 100]} unit="%" tick={{ fontSize: 11, fill: '#475569' }} />
                <Tooltip formatter={(val) => [`${val}%`, 'Avg Confidence']} />
                <Bar dataKey="average_score" fill="#6D28D9" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Recent Moderation Activity */}
      <div className="saas-card overflow-hidden">
        <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
          <h2 className="text-base font-bold text-navy-900">Recent Moderation Activity</h2>
          <Link to="/history" className="text-xs font-semibold text-brand-700 hover:text-brand-600">
            View Full History →
          </Link>
        </div>
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-slate-200 text-sm">
            <thead className="bg-slate-50 text-left text-xs font-semibold uppercase tracking-wider text-slate-500">
              <tr>
                <th className="px-6 py-3">Content Preview</th>
                <th className="px-6 py-3">Top Category</th>
                <th className="px-6 py-3">Confidence</th>
                <th className="px-6 py-3">Decision</th>
                <th className="px-6 py-3 text-right">Details</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 bg-white">
              {(summary?.recent_activity || []).length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-6 py-8 text-center text-slate-500">
                    No moderation records yet. Analyze your first message above!
                  </td>
                </tr>
              ) : (
                summary.recent_activity.map((item) => (
                  <tr key={item.id} className="hover:bg-slate-50/70 transition">
                    <td className="max-w-md truncate px-6 py-3.5 font-medium text-slate-800">
                      {item.original_text}
                    </td>
                    <td className="px-6 py-3.5 capitalize text-slate-600">
                      {item.top_category.replace('_', ' ')}
                    </td>
                    <td className="px-6 py-3.5 font-semibold text-navy-900">
                      {(item.max_score * 100).toFixed(1)}%
                    </td>
                    <td className="px-6 py-3.5">
                      <DecisionBadge decision={item.decision} />
                    </td>
                    <td className="px-6 py-3.5 text-right">
                      <Link
                        to={`/results/${item.id}`}
                        className="inline-flex items-center gap-1 text-xs font-semibold text-brand-700 hover:text-brand-600"
                      >
                        Inspect <ArrowUpRight className="h-3.5 w-3.5" />
                      </Link>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
