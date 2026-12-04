import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Search, ArrowUpRight, Loader2 } from 'lucide-react';
import { moderationApi, extractErrorMessage } from '../services/api';
import { DecisionBadge, ReviewStatusBadge } from '../components/StatusBadge';

export default function ModerationHistoryPage() {
  const [records, setRecords] = useState([]);
  const [decisionFilter, setDecisionFilter] = useState('ALL');
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const fetchHistory = async (dec = decisionFilter, q = search) => {
    setLoading(true);
    try {
      const params = {};
      if (dec !== 'ALL') params.decision = dec;
      if (q.trim()) params.search = q.trim();
      const res = await moderationApi.history(params);
      setRecords(res.data);
    } catch (err) {
      setError(extractErrorMessage(err, 'Could not fetch moderation history.'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchHistory();
  }, [decisionFilter]);

  const handleSearch = (e) => {
    e.preventDefault();
    fetchHistory(decisionFilter, search);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-navy-900">Moderation History</h1>
          <p className="text-sm text-slate-500">Audit all text submissions, decisions, and rewrites.</p>
        </div>
      </div>

      <div className="saas-card p-4 flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap gap-2">
          {['ALL', 'APPROVED', 'FLAGGED', 'BLOCKED'].map((dec) => (
            <button
              key={dec}
              type="button"
              onClick={() => setDecisionFilter(dec)}
              className={`rounded-xl px-3.5 py-1.5 text-xs font-semibold transition ${
                decisionFilter === dec
                  ? 'bg-navy-900 text-white'
                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
              }`}
            >
              {dec}
            </button>
          ))}
        </div>

        <form onSubmit={handleSearch} className="flex items-center gap-2 w-full sm:w-auto">
          <div className="relative flex-1 sm:w-64">
            <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search submitted text..."
              className="input-field pl-9 py-2"
            />
          </div>
          <button type="submit" className="btn-secondary py-2">
            Filter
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
                <th className="px-6 py-3">Message</th>
                <th className="px-6 py-3">Language</th>
                <th className="px-6 py-3">Top Risk</th>
                <th className="px-6 py-3">Decision</th>
                <th className="px-6 py-3">Review Status</th>
                <th className="px-6 py-3">Date</th>
                <th className="px-6 py-3 text-right">Inspect</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 bg-white">
              {loading ? (
                <tr>
                  <td colSpan={7} className="px-6 py-10 text-center text-slate-500">
                    <Loader2 className="mx-auto h-5 w-5 animate-spin text-brand-700" />
                  </td>
                </tr>
              ) : records.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-6 py-10 text-center text-slate-500">
                    No moderation records matched your filter.
                  </td>
                </tr>
              ) : (
                records.map((rec) => (
                  <tr key={rec.id} className="hover:bg-slate-50/80 transition">
                    <td className="max-w-sm truncate px-6 py-3.5 font-medium text-slate-800">
                      {rec.original_text}
                    </td>
                    <td className="px-6 py-3.5 text-xs text-slate-600">
                      {rec.detected_language?.detected_name || 'English'}
                    </td>
                    <td className="px-6 py-3.5 text-xs font-semibold text-navy-900 capitalize">
                      {rec.top_category.replace(/_/g, ' ')} ({(rec.max_score * 100).toFixed(1)}%)
                    </td>
                    <td className="px-6 py-3.5">
                      <DecisionBadge decision={rec.decision} />
                    </td>
                    <td className="px-6 py-3.5">
                      <ReviewStatusBadge status={rec.status} />
                    </td>
                    <td className="px-6 py-3.5 text-xs text-slate-500">
                      {new Date(rec.created_at).toLocaleDateString()}
                    </td>
                    <td className="px-6 py-3.5 text-right">
                      <Link
                        to={`/results/${rec.id}`}
                        className="inline-flex items-center gap-1 text-xs font-semibold text-brand-700 hover:text-brand-600"
                      >
                        Results <ArrowUpRight className="h-3.5 w-3.5" />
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
