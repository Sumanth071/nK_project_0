import React, { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, CheckCircle2, ShieldBan, AlertTriangle, Loader2, History } from 'lucide-react';
import { moderationApi, reviewsApi, extractErrorMessage } from '../services/api';
import { DecisionBadge, ReviewStatusBadge } from '../components/StatusBadge';
import ToxicityScoreChart from '../components/ToxicityScoreChart';
import TokenHighlighter from '../components/TokenHighlighter';
import RewriteComparison from '../components/RewriteComparison';

export default function ReviewDetailsPage() {
  const { id } = useParams();
  const [record, setRecord] = useState(null);
  const [history, setHistory] = useState([]);
  const [decision, setDecision] = useState('APPROVED');
  const [comment, setComment] = useState('');
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const loadData = async () => {
    setLoading(true);
    try {
      const [recRes, histRes] = await Promise.all([
        moderationApi.getRecord(id),
        reviewsApi.history(id),
      ]);
      setRecord(recRes.data);
      setDecision(recRes.data.decision);
      setHistory(histRes.data);
    } catch (err) {
      setError(extractErrorMessage(err, 'Failed to load review item.'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [id]);

  const handleSubmitReview = async (e) => {
    e.preventDefault();
    setError('');
    setSuccess('');
    if (comment.trim().length < 2) {
      setError('Please provide a moderator comment explaining your decision.');
      return;
    }
    setSubmitting(true);
    try {
      const res = await reviewsApi.submit(id, {
        final_decision: decision,
        comment: comment.trim(),
      });
      setRecord(res.data);
      setComment('');
      setSuccess(`Decision updated to ${decision} and recorded in audit & model feedback logs.`);
      const histRes = await reviewsApi.history(id);
      setHistory(histRes.data);
    } catch (err) {
      setError(extractErrorMessage(err, 'Failed to submit moderator review.'));
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="flex h-64 items-center justify-center gap-2 text-slate-500">
        <Loader2 className="h-5 w-5 animate-spin text-brand-700" /> Loading review item...
      </div>
    );
  }

  if (!record) {
    return (
      <div className="saas-card p-6 text-center space-y-3">
        <p className="text-sm font-semibold text-rose-700">{error || 'Record not found'}</p>
        <Link to="/moderator" className="btn-secondary">
          Back to Moderator Queue
        </Link>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <Link to="/moderator" className="btn-secondary py-2 px-3">
            <ArrowLeft className="h-4 w-4" /> Queue
          </Link>
          <div>
            <h1 className="text-xl font-bold text-navy-900">Human Review Case #{record.id.slice(-8)}</h1>
            <p className="text-xs text-slate-500">
              Submitted by {record.user_name || record.user_id} • Policy v{record.policy_version}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <DecisionBadge decision={record.decision} />
          <ReviewStatusBadge status={record.status} />
        </div>
      </div>

      {error && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
          {error}
        </div>
      )}
      {success && (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-700">
          {success}
        </div>
      )}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="space-y-6 lg:col-span-8">
          <div className="saas-card p-6 space-y-4">
            <h2 className="text-base font-bold text-navy-900">Explainable AI Evidence</h2>
            <TokenHighlighter explanation={record.explanation} />
          </div>

          <div className="saas-card p-6 space-y-4">
            <h2 className="text-base font-bold text-navy-900">Multi-Label Toxicity Scores</h2>
            <ToxicityScoreChart scores={record.scores} />
          </div>

          <RewriteComparison
            recordId={record.id}
            originalText={record.original_text}
            initialRewrite={record.rewritten_text}
            initialProvider={record.rewrite_provider}
          />
        </div>

        {/* Moderator Action Panel */}
        <div className="space-y-6 lg:col-span-4">
          <form onSubmit={handleSubmitReview} className="saas-card p-6 space-y-4">
            <h2 className="text-base font-bold text-navy-900">Moderator Decision</h2>
            <p className="text-xs text-slate-500">
              Approve, flag, or block this content. Your review also trains future model calibration.
            </p>

            <div className="grid grid-cols-3 gap-2">
              {[
                { key: 'APPROVED', label: 'Approve', icon: CheckCircle2, active: 'border-emerald-500 bg-emerald-50 text-emerald-800' },
                { key: 'FLAGGED', label: 'Flag', icon: AlertTriangle, active: 'border-amber-500 bg-amber-50 text-amber-800' },
                { key: 'BLOCKED', label: 'Reject / Block', icon: ShieldBan, active: 'border-rose-500 bg-rose-50 text-rose-800' },
              ].map((opt) => {
                const Icon = opt.icon;
                const isSelected = decision === opt.key;
                return (
                  <button
                    key={opt.key}
                    type="button"
                    onClick={() => setDecision(opt.key)}
                    className={`flex flex-col items-center gap-1 rounded-xl border p-2.5 text-xs font-semibold transition ${
                      isSelected ? opt.active : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                    }`}
                  >
                    <Icon className="h-4 w-4" />
                    {opt.label}
                  </button>
                );
              })}
            </div>

            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600">
                Review Notes
              </label>
              <textarea
                rows={4}
                value={comment}
                onChange={(e) => setComment(e.target.value)}
                placeholder="Explain why you approved, upheld, or overrode the AI prediction..."
                className="input-field mt-1.5"
                required
              />
            </div>

            <button type="submit" disabled={submitting} className="btn-primary w-full">
              {submitting ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" /> Saving Review...
                </>
              ) : (
                'Submit Review Decision'
              )}
            </button>
          </form>

          <div className="saas-card p-6 space-y-4">
            <div className="flex items-center gap-2">
              <History className="h-4 w-4 text-brand-700" />
              <h2 className="text-sm font-bold text-navy-900">Review Audit History</h2>
            </div>
            {history.length === 0 ? (
              <p className="text-xs text-slate-500">No human reviews logged yet.</p>
            ) : (
              <div className="space-y-3">
                {history.map((h) => (
                  <div key={h.id} className="rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs">
                    <div className="flex items-center justify-between font-semibold text-navy-900">
                      <span>{h.moderator_name || 'Moderator'}</span>
                      <span>{h.final_decision}</span>
                    </div>
                    <p className="mt-1 text-slate-600">{h.comment}</p>
                    <p className="mt-1 text-[11px] text-slate-400">
                      {h.previous_decision} → {h.final_decision} •{' '}
                      {new Date(h.reviewed_at).toLocaleString()}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
