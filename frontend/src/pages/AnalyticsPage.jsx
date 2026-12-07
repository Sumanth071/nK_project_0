import React, { useEffect, useState } from 'react';
import { Loader2, Shield } from 'lucide-react';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  CartesianGrid,
  Legend,
  PieChart,
  Pie,
  Cell,
} from 'recharts';
import { adminApi, extractErrorMessage } from '../services/api';

const PIE_COLORS = ['#6366F1', '#06B6D4', '#10B981', '#F59E0B', '#F43F5E', '#D946EF'];

export default function AnalyticsPage() {
  const [analytics, setAnalytics] = useState(null);
  const [logs, setLogs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    Promise.all([adminApi.analytics(), adminApi.auditLogs({ limit: 40 })])
      .then(([aRes, lRes]) => {
        setAnalytics(aRes.data);
        setLogs(lRes.data);
      })
      .catch((err) => setError(extractErrorMessage(err, 'Failed to load analytics and audit logs.')))
      .finally(() => setLoading(false));
  }, []);

  if (loading) {
    return (
      <div className="flex h-64 items-center justify-center gap-2 text-slate-500">
        <Loader2 className="h-5 w-5 animate-spin text-brand-700" /> Loading Analytics & Audit Logs...
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold gradient-title">Analytics & Audit Logs</h1>
        <p className="text-sm text-slate-500">
          Daily/weekly moderation trends, category toxicity intensity, language split, and audit
          history.
        </p>
      </div>

      {error && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
          {error}
        </div>
      )}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div className="saas-card p-6">
          <h2 className="text-base font-bold text-navy-900">Weekly Moderation Decisions</h2>
          <p className="mb-4 text-xs text-slate-500">Approved, Flagged, and Blocked counts by week</p>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={analytics?.weekly_series || []}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                <XAxis dataKey="week" tick={{ fontSize: 11 }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                <Tooltip />
                <Legend />
                <Bar dataKey="approved" fill="#10B981" radius={[4, 4, 0, 0]} />
                <Bar dataKey="flagged" fill="#F59E0B" radius={[4, 4, 0, 0]} />
                <Bar dataKey="blocked" fill="#E11D48" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="saas-card p-6">
          <h2 className="text-base font-bold text-navy-900">Detected Language Distribution</h2>
          <p className="mb-4 text-xs text-slate-500">Multilingual and code-mixed content breakdown</p>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={analytics?.language_distribution || []}
                  dataKey="count"
                  nameKey="language"
                  cx="50%"
                  cy="50%"
                  outerRadius={85}
                  label
                >
                  {(analytics?.language_distribution || []).map((_, idx) => (
                    <Cell key={idx} fill={PIE_COLORS[idx % PIE_COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip />
                <Legend />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Category Breakdown */}
      <div className="saas-card p-6">
        <h2 className="text-base font-bold text-navy-900">Category Toxicity Intensity</h2>
        <p className="mb-4 text-xs text-slate-500">
          Average probability (%) across all analyzed platform messages
        </p>
        <div className="h-64 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={analytics?.toxicity_breakdown || []}>
              <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
              <XAxis dataKey="category" tick={{ fontSize: 11 }} />
              <YAxis domain={[0, 100]} unit="%" tick={{ fontSize: 11 }} />
              <Tooltip contentStyle={{ borderRadius: '12px', border: '1px solid #C7D2FE' }} />
              <Bar dataKey="avg_percentage" name="Avg Score (%)" fill="#6366F1" radius={[8, 8, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Audit Logs */}
      <div className="saas-card overflow-hidden">
        <div className="flex items-center gap-2 border-b border-slate-200 px-6 py-4">
          <Shield className="h-4 w-4 text-brand-700" />
          <h2 className="text-base font-bold text-navy-900">System Audit Logs</h2>
        </div>
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-slate-200 text-xs">
            <thead className="bg-slate-50 text-left font-semibold uppercase tracking-wider text-slate-500">
              <tr>
                <th className="px-6 py-3">Timestamp</th>
                <th className="px-6 py-3">Action</th>
                <th className="px-6 py-3">Actor Role</th>
                <th className="px-6 py-3">Target</th>
                <th className="px-6 py-3">Metadata</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 bg-white">
              {logs.map((log) => (
                <tr key={log.id} className="hover:bg-slate-50/70">
                  <td className="px-6 py-3 text-slate-500 whitespace-nowrap">
                    {new Date(log.timestamp).toLocaleString()}
                  </td>
                  <td className="px-6 py-3 font-semibold text-navy-900">{log.action}</td>
                  <td className="px-6 py-3 capitalize text-slate-600">{log.actor_role}</td>
                  <td className="px-6 py-3 text-slate-600">
                    {log.target_type} ({String(log.target_id).slice(-8)})
                  </td>
                  <td className="px-6 py-3 font-mono text-[11px] text-slate-500">
                    {JSON.stringify(log.metadata)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
