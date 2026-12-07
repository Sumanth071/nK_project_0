import React, { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, Cpu, Globe2, Scale, Loader2, Info } from 'lucide-react';
import { moderationApi, extractErrorMessage } from '../services/api';
import { ContentTypeBadge, DecisionBadge, ReviewStatusBadge } from '../components/StatusBadge';
import ToxicityScoreChart from '../components/ToxicityScoreChart';
import TokenHighlighter from '../components/TokenHighlighter';
import RewriteComparison from '../components/RewriteComparison';
import ImageExplainabilityViewer from '../components/ImageExplainabilityViewer';

export default function AnalysisResultsPage() {
  const { id } = useParams();
  const [record, setRecord] = useState(null);
  const [loading, setLoading] = useState(true);
  const [regenerating, setRegenerating] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    moderationApi
      .getRecord(id)
      .then((res) => setRecord(res.data))
      .catch((err) => setError(extractErrorMessage(err, 'Failed to load analysis results.')))
      .finally(() => setLoading(false));
  }, [id]);

  const handleRegenerateExplanation = async () => {
    setRegenerating(true);
    try {
      const res = await moderationApi.regenerateExplanation(id);
      setRecord(res.data);
    } catch (err) {
      setError(extractErrorMessage(err, 'Could not generate explanation.'));
    } finally {
      setRegenerating(false);
    }
  };

  if (loading) {
    return (
      <div className="flex h-64 items-center justify-center text-slate-500 gap-2">
        <Loader2 className="h-5 w-5 animate-spin text-indigo-600" /> Loading analysis details...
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

  const isImage = record.content_type === 'image';
  const rewritableText = isImage
    ? record.image_data?.extracted_text || record.image_data?.context_text || ''
    : record.original_text;

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <Link to={isImage ? '/analyze?mode=image' : '/analyze'} className="btn-secondary py-2 px-3">
            <ArrowLeft className="h-4 w-4" /> Analyze Another
          </Link>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-xl font-extrabold gradient-title">Moderation Analysis Result</h1>
              <ContentTypeBadge type={record.content_type} />
            </div>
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
        <div className="saas-card p-5 border-t-4 border-t-indigo-500">
          <div className="flex items-center gap-2 text-xs font-bold uppercase text-slate-500">
            <Scale className="h-4 w-4 text-indigo-600" /> Policy Evaluation
          </div>
          <p className="mt-2 text-lg font-extrabold text-navy-900">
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

        <div className="saas-card p-5 border-t-4 border-t-cyan-500">
          <div className="flex items-center gap-2 text-xs font-bold uppercase text-slate-500">
            <Cpu className="h-4 w-4 text-cyan-600" /> AI Model Telemetry
          </div>
          <p className="mt-2 text-lg font-extrabold text-navy-900 truncate" title={record.model_version}>
            {record.model_version}
          </p>
          <p className="mt-1 text-xs text-slate-600">
            {record.electra_signal?.available
              ? `ELECTRA: ${record.electra_signal.model} (${record.electra_signal.token_count} tokens)`
              : isImage
                ? `Vision: ${record.image_data?.vision_provider || 'multimodal'} (${record.image_data?.width}×${record.image_data?.height})`
                : record.electra_signal?.reason || 'Standard Detoxify pipeline'}
          </p>
        </div>

        <div className="saas-card p-5 border-t-4 border-t-violet-500">
          <div className="flex items-center gap-2 text-xs font-bold uppercase text-slate-500">
            <Globe2 className="h-4 w-4 text-violet-600" /> Language & Support
          </div>
          <p className="mt-2 text-lg font-extrabold text-navy-900">
            {record.detected_language?.detected_name || 'English'}
          </p>
          <p className="mt-1 text-xs text-slate-600">{record.detected_language?.notes}</p>
        </div>
      </div>

      {/* Multimodal Image Viewer + Visual XAI */}
      {isImage && record.image_data && <ImageExplainabilityViewer imageData={record.image_data} />}

      {/* Explainable AI Panel */}
      <div className="saas-card p-6 space-y-4">
        <div>
          <h2 className="text-base font-bold text-navy-900">
            {isImage ? 'Explainable AI Attribution (OCR & Visual Cues)' : 'Explainable AI Word Attribution'}
          </h2>
          <p className="text-xs text-slate-500">
            Why the content received this decision and which words or visual signals influenced the score.
          </p>
        </div>
        <TokenHighlighter
          explanation={record.explanation}
          onRegenerate={handleRegenerateExplanation}
          regenerating={regenerating}
        />
      </div>

      {/* Toxicity Confidence Scores */}
      <div className="saas-card p-6 space-y-4">
        <div>
          <h2 className="text-base font-bold text-navy-900">Multi-Label Toxicity Confidence</h2>
          <p className="text-xs text-slate-500">
            Probability scores across all 6 policy moderation categories.
          </p>
        </div>
        <ToxicityScoreChart scores={record.scores} />
      </div>

      {/* Generative AI Rewrite (for text or images containing OCR/context text) */}
      {rewritableText && (
        <RewriteComparison
          recordId={record.id}
          originalText={rewritableText}
          initialRewrite={record.rewritten_text}
          initialProvider={record.rewrite_provider}
        />
      )}

      {record.latest_review && (
        <div className="saas-card border-indigo-200 bg-gradient-to-r from-indigo-50/70 to-cyan-50/70 p-5">
          <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-indigo-700">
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
