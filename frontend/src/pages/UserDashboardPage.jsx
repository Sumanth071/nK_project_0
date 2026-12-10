import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Activity,
  CheckCircle2,
  AlertTriangle,
  ShieldAlert,
  ShieldBan,
  ScanText,
  ImagePlus,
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
  Cell,
} from 'recharts';
import StatCard from '../components/StatCard';
import { ContentTypeBadge, DecisionBadge } from '../components/StatusBadge';
import { moderationApi, extractErrorMessage } from '../services/api';
import { useAuth } from '../context/AuthContext';

const BAR_COLORS = ['#0F766E', '#BE123C', '#B45309', '#DC2626', '#D97706', '#0369A1'];

export default function UserDashboardPage() {
  const { user } = useAuth();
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

  const firstName = (user?.full_name || 'there').split(' ')[0];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-zinc-900">
            Welcome back, <span className="font-serif italic font-normal text-teal-700">{firstName}</span>
          </h1>
          <p className="text-sm text-zinc-500">
            Check messages or images, inspect sentence-level reasoning, and review past submissions.
          </p>
        </div>
        <div className="flex flex-wrap gap-2.5">
          <Link to="/analyze?mode=image" className="btn-secondary">
            <ImagePlus className="h-4 w-4 text-teal-700" /> Check Image
          </Link>
          <Link to="/analyze" className="btn-primary">
            <ScanText className="h-4 w-4" /> Open Full Studio
          </Link>
        </div>
      </div>

      {error && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
          {error}
        </div>
      )}

      {/* KPI Row */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-5">
        <StatCard
          title="Total Checked"
          value={loading ? '—' : summary?.total_analyzed ?? 0}
          subtitle={
            loading
              ? ''
              : `${summary?.text_analyzed ?? 0} text • ${summary?.image_analyzed ?? 0} image`
          }
          icon={Activity}
          accent="brand"
        />
        <StatCard
          title="Approved"
          value={loading ? '—' : summary?.safe_messages ?? 0}
          icon={CheckCircle2}
          accent="emerald"
        />
        <StatCard
          title="Needs Attention"
          value={loading ? '—' : summary?.toxic_messages ?? 0}
          subtitle="Flagged + Blocked"
          icon={ShieldAlert}
          accent="navy"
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
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-base font-bold text-zinc-900">Quick Safety Check</h2>
              <p className="text-xs text-zinc-500">
                Instant toxicity scoring with sentence-level explanation.
              </p>
            </div>
            <Link
              to="/analyze?mode=image"
              className="text-xs font-bold text-teal-700 hover:text-teal-800"
            >
              Scan Image →
            </Link>
          </div>
          <form onSubmit={handleQuickAnalyze} className="space-y-3">
            <textarea
              rows={5}
              value={quickText}
              onChange={(e) => setQuickText(e.target.value)}
              placeholder="Paste any comment, chat reply, or multi-sentence message to check..."
              className="input-field resize-none"
              required
            />
            <button type="submit" disabled={analyzing || !quickText.trim()} className="btn-primary w-full">
              {analyzing ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" /> Checking message...
                </>
              ) : (
                <>
                  <ScanText className="h-4 w-4" /> Analyze & Explain
                </>
              )}
            </button>
          </form>
        </div>

        <div className="saas-card p-6 lg:col-span-7">
          <div className="mb-4 flex items-center justify-between">
            <div>
              <h2 className="text-base font-bold text-zinc-900">Risk Category Overview</h2>
              <p className="text-xs text-zinc-500">Average confidence (%) across your checked content</p>
            </div>
          </div>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={summary?.category_distribution || []}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E6E2DA" />
                <XAxis dataKey="category" tick={{ fontSize: 11, fill: '#52525B' }} />
                <YAxis domain={[0, 100]} unit="%" tick={{ fontSize: 11, fill: '#52525B' }} />
                <Tooltip
                  formatter={(val) => [`${val}%`, 'Avg Confidence']}
                  contentStyle={{ borderRadius: '12px', border: '1px solid #E6E2DA' }}
                />
                <Bar dataKey="average_score" radius={[8, 8, 0, 0]}>
                  {(summary?.category_distribution || []).map((_, idx) => (
                    <Cell key={idx} fill={BAR_COLORS[idx % BAR_COLORS.length]} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Recent Moderation Activity */}
      <div className="saas-card overflow-hidden">
        <div className="flex items-center justify-between border-b border-[#E6E2DA] bg-[#FAF9F6] px-6 py-4">
          <h2 className="text-base font-bold text-zinc-900">Recent Checks</h2>
          <Link to="/history" className="text-xs font-bold text-teal-700 hover:text-teal-800">
            View Full History →
          </Link>
        </div>
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-[#E6E2DA] text-sm">
            <thead className="bg-[#FAF9F6] text-left text-xs font-bold uppercase tracking-wider text-zinc-500">
              <tr>
                <th className="px-6 py-3">Type</th>
                <th className="px-6 py-3">Content Preview</th>
                <th className="px-6 py-3">Primary Signal</th>
                <th className="px-6 py-3">Confidence</th>
                <th className="px-6 py-3">Decision</th>
                <th className="px-6 py-3 text-right">Details</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-100 bg-white">
              {(summary?.recent_activity || []).length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-6 py-8 text-center text-zinc-500">
                    No moderation records yet. Check a message or image above to get started.
                  </td>
                </tr>
              ) : (
                summary.recent_activity.map((item) => (
                  <tr key={item.id} className="hover:bg-[#FAF9F6] transition">
                    <td className="px-6 py-3.5">
                      <ContentTypeBadge type={item.content_type} />
                    </td>
                    <td className="max-w-md px-6 py-3.5 font-medium text-zinc-800">
                      <div className="flex items-center gap-2.5">
                        {item.content_type === 'image' && item.image_data?.thumbnail_base64 && (
                          <img
                            src={item.image_data.thumbnail_base64}
                            alt="thumb"
                            className="h-8 w-8 rounded-lg object-cover border border-[#E6E2DA] shrink-0"
                          />
                        )}
                        <span className="truncate">{item.original_text}</span>
                      </div>
                    </td>
                    <td className="px-6 py-3.5 capitalize text-zinc-600">
                      {item.top_category.replace('_', ' ')}
                    </td>
                    <td className="px-6 py-3.5 font-bold text-zinc-900">
                      {(item.max_score * 100).toFixed(1)}%
                    </td>
                    <td className="px-6 py-3.5">
                      <DecisionBadge decision={item.decision} />
                    </td>
                    <td className="px-6 py-3.5 text-right">
                      <Link
                        to={`/results/${item.id}`}
                        className="inline-flex items-center gap-1 text-xs font-bold text-teal-700 hover:text-teal-800"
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
