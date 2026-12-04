import React, { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, Cpu, Globe2, Scale, Loader2, Info } from 'lucide-react';
import { moderationApi, extractErrorMessage } from '../services/api';
import { DecisionBadge, ReviewStatusBadge } from '../components/StatusBadge';
import ToxicityScoreChart from '../components/ToxicityScoreChart';
import TokenHighlighter from '../components/TokenHighlighter';
import RewriteComparison from '../components/RewriteComparison';

export default function AnalysisResultsPage() {
  const { id } = useParams();
  const [record, setRecord] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    moderationApi
      .getRecord(id)
      .then((res) => setRecord(res.data))
      .catch((err) => setError(extractErrorMessage(err, 'Failed to load analysis results.')))
      .finally(() => setLoading(false));
  }, [id]);

  if (loading) {
    return (
      <div className="flex h-64 items-center justify-center text-slate-500 gap-2">
        <Loader2 className="h-5 w-5 animate-spin text-brand-700" /> Loading analysis details...
      </div>
    );
  }

  if (error || !record) {
    return (
      <div className="saas-card p-6 text-center space-y-3">
        <p className="text-sm font-semibold text-rose-700">{error || 'Record not found.'}</p>
        <Link to="/history" className="btn-secondary">
          Back to History
        </Link>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <Link to="/analyze" className="btn-secondary py-2 px-3">
            <ArrowLeft className="h-4 w-4" /> Analyze Another
          </Link>
          <div>
            <h1 className="text-xl font-bold text-navy-900">Moderation Analysis Result</h1>
            <p className="text-xs text-slate-500">
              Record #{record.id.slice(-8)} • {new Date(record.created_at).toLocaleString()}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <DecisionBadge decision={record.decision} />
          <ReviewStatusBadge status={record.status} />
        </div>
      </div>

      {/* Summary & Metadata Cards */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
        <div className="saas-card p-5">
          <div className="flex items-center gap-2 text-xs font-semibold uppercase text-slate-500">
            <Scale className="h-4 w-4 text-brand-600" /> Policy Evaluation
          </div>
          <p className="mt-2 text-lg font-bold text-navy-900">
            Policy v{record.policy_version} → {record.decision}
          </p>
          <p className="mt-1 text-xs text-slate-600">
            {record.triggered_rules?.length > 0
              ? record.triggered_rules
                  .map(
                    (r) =>
                      `${r.category.replace('_', ' ')} (${(r.score * 100).toFixed(1)}% ≥ ${(
                        r.threshold * 100
                      ).toFixed(0)}%)`
                  )
                  .join(' • ')
              : 'All 6 toxicity categories remained below configured flag thresholds.'}
          </p>
        </div>

        <div className="saas-card p-5">
          <div className="flex items-center gap-2 text-xs font-semibold uppercase text-slate-500">
            <Cpu className="h-4 w-4 text-brand-600" /> AI Model Telemetry
          </div>
          <p className="mt-2 text-lg font-bold text-navy-900">{record.model_version}</p>
          <p className="mt-1 text-xs text-slate-600">
            ELECTRA:{' '}
            {record.electra_signal?.available
              ? `${record.electra_signal.model} (${record.electra_signal.token_count} tokens)`
              : record.electra_signal?.reason || 'Not active'}
          </p>
        </div>

        <div className="saas-card p-5">
          <div className="flex items-center gap-2 text-xs font-semibold uppercase text-slate-500">
            <Globe2 className="h-4 w-4 text-brand-600" /> Language & Support
          </div>
          <p className="mt-2 text-lg font-bold text-navy-900">
            {record.detected_language?.detected_name || 'English'}
          </p>
          <p className="mt-1 text-xs text-slate-600">{record.detected_language?.notes}</p>
        </div>
      </div>

      {/* Explainable AI Panel */}
      <div className="saas-card p-6 space-y-4">
        <div>
          <h2 className="text-base font-bold text-navy-900">Explainable AI Word Attribution</h2>
          <p className="text-xs text-slate-500">
            Why the message received this decision and which words influenced the score.
          </p>
        </div>
        <TokenHighlighter explanation={record.explanation} />
      </div>

      {/* Toxicity Confidence Scores */}
      <div className="saas-card p-6 space-y-4">
        <div>
          <h2 className="text-base font-bold text-navy-900">Multi-Label Toxicity Confidence</h2>
          <p className="text-xs text-slate-500">
            Detoxify probability scores across all 6 moderation categories.
          </p>
        </div>
        <ToxicityScoreChart scores={record.scores} />
      </div>

      {/* Generative AI Rewrite */}
      <RewriteComparison
        recordId={record.id}
        originalText={record.original_text}
        initialRewrite={record.rewritten_text}
        initialProvider={record.rewrite_provider}
      />

      {record.latest_review && (
        <div className="saas-card border-brand-200 bg-brand-50/40 p-5">
          <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-brand-700">
            <Info className="h-4 w-4" /> Human Moderator Review Recorded
          </div>
          <p className="mt-2 text-sm text-slate-800">
            <strong>{record.latest_review.moderator_name || 'Moderator'}</strong> set decision to{' '}
            <strong>{record.latest_review.final_decision}</strong> (previously{' '}
            {record.latest_review.previous_decision}).
          </p>
          <p className="mt-1 text-xs text-slate-600">Comment: “{record.latest_review.comment}”</p>
        </div>
      )}
    </div>
  );
}
