import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { UserCheck, Search, ArrowRight, Loader2, Sparkles } from 'lucide-react';
import { reviewsApi, extractErrorMessage } from '../services/api';
import { ContentTypeBadge, DecisionBadge, ReviewStatusBadge } from '../components/StatusBadge';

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
          <h1 className="text-2xl font-extrabold gradient-title">Moderator Workbench</h1>
          <p className="text-sm text-slate-500">
            Review flagged or blocked text & images, inspect AI attributions, and finalize decisions.
          </p>
        </div>
        <div className="rounded-xl bg-gradient-to-r from-navy-900 via-indigo-900 to-violet-900 px-4 py-2 text-xs font-bold text-white shadow">
          <UserCheck className="mr-1.5 inline h-4 w-4 text-cyan-300" />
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
              className={`rounded-xl px-3.5 py-1.5 text-xs font-bold transition ${
                statusFilter === tab.key
                  ? 'bg-gradient-to-r from-violet-600 to-indigo-600 text-white shadow'
                  : 'bg-indigo-50/70 text-slate-600 hover:bg-indigo-100'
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
            <Search className="absolute left-3 top-2.5 h-4 w-4 text-indigo-400" />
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
          <table className="min-w-full divide-y divide-indigo-100 text-sm">
            <thead className="bg-indigo-50/50 text-left text-xs font-bold uppercase tracking-wider text-slate-500">
              <tr>
                <th className="px-6 py-3">Type</th>
                <th className="px-6 py-3">User</th>
                <th className="px-6 py-3">Flagged Content</th>
                <th className="px-6 py-3">Primary Risk</th>
                <th className="px-6 py-3">XAI Drivers</th>
                <th className="px-6 py-3">AI Decision</th>
                <th className="px-6 py-3">Status</th>
                <th className="px-6 py-3 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-indigo-50 bg-white">
              {loading ? (
                <tr>
                  <td colSpan={8} className="px-6 py-10 text-center">
                    <Loader2 className="mx-auto h-5 w-5 animate-spin text-indigo-600" />
                  </td>
                </tr>
              ) : queue.length === 0 ? (
                <tr>
                  <td colSpan={8} className="px-6 py-10 text-center text-slate-500">
                    No moderation records found for this filter.
                  </td>
                </tr>
              ) : (
                queue.map((item) => {
                  const drivers = item.explanation?.influential_words || [];
                  return (
                    <tr key={item.id} className="hover:bg-indigo-50/40 transition">
                      <td className="px-6 py-3.5">
                        <ContentTypeBadge type={item.content_type} />
                      </td>
                      <td className="px-6 py-3.5 text-xs font-medium text-slate-600">
                        {item.user_name || item.user_id.slice(-6)}
                      </td>
                      <td className="max-w-xs px-6 py-3.5 font-medium text-slate-900">
                        <div className="flex items-center gap-2.5">
                          {item.content_type === 'image' && item.image_data?.thumbnail_base64 && (
                            <img
                              src={item.image_data.thumbnail_base64}
                              alt="thumb"
                              className="h-9 w-9 rounded-lg object-cover border border-indigo-200 shrink-0"
                            />
                          )}
                          <span className="truncate">{item.original_text}</span>
                        </div>
                      </td>
                      <td className="px-6 py-3.5 text-xs font-bold capitalize text-navy-900">
                        {item.top_category.replace('_', ' ')} ({(item.max_score * 100).toFixed(1)}%)
                      </td>
                      <td className="px-6 py-3.5 text-xs">
                        {item.explanation?.available ? (
                          drivers.length > 0 ? (
                            <div className="flex flex-wrap gap-1">
                              {drivers.slice(0, 2).map((w, idx) => (
                                <span
                                  key={idx}
                                  className="rounded bg-rose-50 border border-rose-200 px-1.5 py-0.5 text-[11px] font-semibold text-rose-800"
                                >
                                  {w}
                                </span>
                              ))}
                            </div>
                          ) : (
                            <span className="inline-flex items-center gap-1 text-emerald-700">
                              <Sparkles className="h-3 w-3" /> Explained
                            </span>
                          )
                        ) : (
                          <span className="text-amber-700 font-medium">Generate in Review</span>
                        )}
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
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
