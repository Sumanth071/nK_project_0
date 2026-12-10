import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Search, ArrowUpRight, Loader2, Sparkles } from 'lucide-react';
import { moderationApi, extractErrorMessage } from '../services/api';
import { ContentTypeBadge, DecisionBadge, ReviewStatusBadge } from '../components/StatusBadge';

export default function ModerationHistoryPage() {
  const [records, setRecords] = useState([]);
  const [decisionFilter, setDecisionFilter] = useState('ALL');
  const [typeFilter, setTypeFilter] = useState('ALL');
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const fetchHistory = async (dec = decisionFilter, tf = typeFilter, q = search) => {
    setLoading(true);
    try {
      const params = {};
      if (dec !== 'ALL') params.decision = dec;
      if (tf !== 'ALL') params.content_type = tf;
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
  }, [decisionFilter, typeFilter]);

  const handleSearch = (e) => {
    e.preventDefault();
    fetchHistory(decisionFilter, typeFilter, search);
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold text-zinc-900">Submission History</h1>
        <p className="text-sm text-zinc-500">
          Review all checked text & images, key drivers, policy verdicts, and rewrites.
        </p>
      </div>

      <div className="saas-card p-4 flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex flex-wrap gap-1.5">
            {['ALL', 'APPROVED', 'FLAGGED', 'BLOCKED'].map((dec) => (
              <button
                key={dec}
                type="button"
                onClick={() => setDecisionFilter(dec)}
                className={`rounded-xl px-3.5 py-1.5 text-xs font-bold transition ${
                  decisionFilter === dec
                    ? 'bg-zinc-900 text-white'
                    : 'bg-[#FAF9F6] border border-[#E6E2DA] text-zinc-600 hover:text-zinc-900'
                }`}
              >
                {dec}
              </button>
            ))}
          </div>

          <div className="h-5 w-px bg-[#E6E2DA] hidden sm:block" />

          <div className="flex gap-1.5">
            {[
              { key: 'ALL', label: 'All Types' },
              { key: 'text', label: 'Text' },
              { key: 'image', label: 'Image' },
            ].map((t) => (
              <button
                key={t.key}
                type="button"
                onClick={() => setTypeFilter(t.key)}
                className={`rounded-xl px-3 py-1.5 text-xs font-bold transition ${
                  typeFilter === t.key
                    ? 'bg-teal-700 text-white'
                    : 'bg-[#FAF9F6] border border-[#E6E2DA] text-zinc-700 hover:border-teal-600'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>
        </div>

        <form onSubmit={handleSearch} className="flex items-center gap-2 w-full sm:w-auto">
          <div className="relative flex-1 sm:w-64">
            <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-zinc-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search submitted content..."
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
          <table className="min-w-full divide-y divide-[#E6E2DA] text-sm">
            <thead className="bg-[#FAF9F6] text-left text-xs font-bold uppercase tracking-wider text-zinc-500">
              <tr>
                <th className="px-6 py-3">Type</th>
                <th className="px-6 py-3">Content</th>
                <th className="px-6 py-3">Top Risk</th>
                <th className="px-6 py-3">Key Drivers</th>
                <th className="px-6 py-3">Decision</th>
                <th className="px-6 py-3">Status</th>
                <th className="px-6 py-3">Date</th>
                <th className="px-6 py-3 text-right">Inspect</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-100 bg-white">
              {loading ? (
                <tr>
                  <td colSpan={8} className="px-6 py-10 text-center text-zinc-500">
                    <Loader2 className="mx-auto h-5 w-5 animate-spin text-teal-700" />
                  </td>
                </tr>
              ) : records.length === 0 ? (
                <tr>
                  <td colSpan={8} className="px-6 py-10 text-center text-zinc-500">
                    No moderation records matched your filter.
                  </td>
                </tr>
              ) : (
                records.map((rec) => {
                  const drivers = rec.explanation?.influential_words || [];
                  return (
                    <tr key={rec.id} className="hover:bg-[#FAF9F6] transition">
                      <td className="px-6 py-3.5">
                        <ContentTypeBadge type={rec.content_type} />
                      </td>
                      <td className="max-w-xs px-6 py-3.5 font-medium text-zinc-800">
                        <div className="flex items-center gap-2.5">
                          {rec.content_type === 'image' && rec.image_data?.thumbnail_base64 && (
                            <img
                              src={rec.image_data.thumbnail_base64}
                              alt="thumb"
                              className="h-9 w-9 rounded-lg object-cover border border-[#E6E2DA] shrink-0"
                            />
                          )}
                          <span className="truncate">{rec.original_text}</span>
                        </div>
                      </td>
                      <td className="px-6 py-3.5 text-xs font-bold text-zinc-900 capitalize">
                        {rec.top_category.replace(/_/g, ' ')} ({(rec.max_score * 100).toFixed(1)}%)
                      </td>
                      <td className="px-6 py-3.5 text-xs">
                        {rec.explanation?.available ? (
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
                            <span className="inline-flex items-center gap-1 text-emerald-700 font-medium">
                              <Sparkles className="h-3 w-3" /> Safe tone
                            </span>
                          )
                        ) : (
                          <span className="text-amber-700 font-medium">Pending XAI</span>
                        )}
                      </td>
                      <td className="px-6 py-3.5">
                        <DecisionBadge decision={rec.decision} />
                      </td>
                      <td className="px-6 py-3.5">
                        <ReviewStatusBadge status={rec.status} />
                      </td>
                      <td className="px-6 py-3.5 text-xs text-zinc-500">
                        {new Date(rec.created_at).toLocaleDateString()}
                      </td>
                      <td className="px-6 py-3.5 text-right">
                        <Link
                          to={`/results/${rec.id}`}
                          className="inline-flex items-center gap-1 text-xs font-bold text-teal-700 hover:text-teal-800"
                        >
                          Results <ArrowUpRight className="h-3.5 w-3.5" />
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
