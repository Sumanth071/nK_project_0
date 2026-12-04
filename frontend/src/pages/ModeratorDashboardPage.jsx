import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { UserCheck, Search, ArrowRight, Loader2 } from 'lucide-react';
import { reviewsApi, extractErrorMessage } from '../services/api';
import { DecisionBadge, ReviewStatusBadge } from '../components/StatusBadge';

export default function ModeratorDashboardPage() {
  const [queue, setQueue] = useState([]);
  const [statusFilter, setStatusFilter] = useState('NEEDS_ATTENTION');
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadQueue = async (sf = statusFilter, q = search) => {
    setLoading(true);
    setError('');
    try {
      const params = { status_filter: sf };
      if (q.trim()) params.search = q.trim();
      const res = await reviewsApi.queue(params);
      setQueue(res.data);
    } catch (err) {
      setError(extractErrorMessage(err, 'Failed to load moderation queue.'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadQueue();
  }, [statusFilter]);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-navy-900">Moderator Workbench</h1>
          <p className="text-sm text-slate-500">
            Review flagged or blocked messages, inspect AI attributions, and finalize decisions.
          </p>
        </div>
        <div className="rounded-xl bg-navy-900 px-4 py-2 text-xs font-semibold text-white">
          <UserCheck className="mr-1.5 inline h-4 w-4 text-brand-500" />
          {queue.length} items in view
        </div>
      </div>

      <div className="saas-card p-4 flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap gap-2">
          {[
            { key: 'PENDING_REVIEW', label: 'Pending Review' },
            { key: 'NEEDS_ATTENTION', label: 'Flagged & Blocked' },
            { key: 'REVIEWED_APPROVED', label: 'Reviewed Approved' },
            { key: 'REVIEWED_REJECTED', label: 'Reviewed Rejected' },
            { key: 'ALL', label: 'All Records' },
          ].map((tab) => (
            <button
              key={tab.key}
              type="button"
              onClick={() => setStatusFilter(tab.key)}
              className={`rounded-xl px-3.5 py-1.5 text-xs font-semibold transition ${
                statusFilter === tab.key
                  ? 'bg-brand-700 text-white'
                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            loadQueue(statusFilter, search);
          }}
          className="flex items-center gap-2 w-full sm:w-auto"
        >
          <div className="relative flex-1 sm:w-64">
            <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search queue..."
              className="input-field pl-9 py-2"
            />
          </div>
          <button type="submit" className="btn-secondary py-2">
            Search
          </button>
        </form>
      </div>

      {error && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
          {error}
        </div>
      )}

      <div className="saas-card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-slate-200 text-sm">
            <thead className="bg-slate-50 text-left text-xs font-semibold uppercase tracking-wider text-slate-500">
              <tr>
                <th className="px-6 py-3">User</th>
                <th className="px-6 py-3">Flagged Content</th>
                <th className="px-6 py-3">Primary Risk</th>
                <th className="px-6 py-3">AI Decision</th>
                <th className="px-6 py-3">Status</th>
                <th className="px-6 py-3 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 bg-white">
              {loading ? (
                <tr>
                  <td colSpan={6} className="px-6 py-10 text-center">
                    <Loader2 className="mx-auto h-5 w-5 animate-spin text-brand-700" />
                  </td>
                </tr>
              ) : queue.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-6 py-10 text-center text-slate-500">
                    No moderation records found for this filter.
                  </td>
                </tr>
              ) : (
                queue.map((item) => (
                  <tr key={item.id} className="hover:bg-slate-50/80 transition">
                    <td className="px-6 py-3.5 text-xs font-medium text-slate-600">
                      {item.user_name || item.user_id.slice(-6)}
                    </td>
                    <td className="max-w-md truncate px-6 py-3.5 font-medium text-slate-900">
                      {item.original_text}
                    </td>
                    <td className="px-6 py-3.5 text-xs font-semibold capitalize text-navy-900">
                      {item.top_category.replace('_', ' ')} ({(item.max_score * 100).toFixed(1)}%)
                    </td>
                    <td className="px-6 py-3.5">
                      <DecisionBadge decision={item.decision} />
                    </td>
                    <td className="px-6 py-3.5">
                      <ReviewStatusBadge status={item.status} />
                    </td>
                    <td className="px-6 py-3.5 text-right">
                      <Link
                        to={`/moderator/review/${item.id}`}
                        className="btn-primary py-1.5 px-3 text-xs"
                      >
                        Review <ArrowRight className="h-3.5 w-3.5" />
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
