import React, { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  Cpu,
  Globe2,
  Scale,
  Loader2,
  Info,
  CheckCircle2,
  AlertTriangle,
  ShieldBan,
} from 'lucide-react';
import { moderationApi, extractErrorMessage } from '../services/api';
import { ContentTypeBadge, DecisionBadge, ReviewStatusBadge } from '../components/StatusBadge';
import ToxicityScoreChart from '../components/ToxicityScoreChart';
import TokenHighlighter from '../components/TokenHighlighter';
import RewriteComparison from '../components/RewriteComparison';
import ImageExplainabilityViewer from '../components/ImageExplainabilityViewer';
import GeminiCoachPanel from '../components/GeminiCoachPanel';

const VERDICT_BANNER = {
  APPROVED: {
    box: 'border-emerald-200 bg-emerald-50/70 text-emerald-950',
    icon: CheckCircle2,
    iconColor: 'text-emerald-700',
    headline: 'Safe to Publish',
    sub: 'Content stayed safely below all policy thresholds.',
  },
  FLAGGED: {
    box: 'border-amber-300 bg-amber-50/80 text-amber-950',
    icon: AlertTriangle,
    iconColor: 'text-amber-700',
    headline: 'Flagged for Human Review',
    sub: 'Borderline or concerning phrasing was detected; a moderator can review or you can rewrite respectfully.',
  },
  BLOCKED: {
    box: 'border-rose-300 bg-rose-50/80 text-rose-950',
    icon: ShieldBan,
    iconColor: 'text-rose-700',
    headline: 'Blocked by Safety Policy',
    sub: 'High-confidence violation exceeded auto-block policy thresholds.',
  },
};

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
      <div className="flex h-64 items-center justify-center text-zinc-500 gap-2">
        <Loader2 className="h-5 w-5 animate-spin text-teal-700" /> Loading analysis details...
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
  const verdictCfg = VERDICT_BANNER[record.decision] || VERDICT_BANNER.APPROVED;
  const VerdictIcon = verdictCfg.icon;

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      {/* Top Action Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <Link to={isImage ? '/analyze?mode=image' : '/analyze'} className="btn-secondary py-2 px-3">
            <ArrowLeft className="h-4 w-4" /> Check Another
          </Link>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-xl font-extrabold text-zinc-900">Safety Report</h1>
              <ContentTypeBadge type={record.content_type} />
            </div>
            <p className="text-xs text-zinc-500">
              <span className="font-mono">#{record.id.slice(-8)}</span> •{' '}
              {new Date(record.created_at).toLocaleString()}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <DecisionBadge decision={record.decision} />
          <ReviewStatusBadge status={record.status} />
        </div>
      </div>

      {/* Humanized Verdict Banner */}
      <div className={`rounded-2xl border p-5 flex items-start gap-4 ${verdictCfg.box}`}>
        <VerdictIcon className={`h-6 w-6 shrink-0 mt-0.5 ${verdictCfg.iconColor}`} />
        <div className="space-y-1">
          <h2 className="text-base font-extrabold">{verdictCfg.headline}</h2>
          <p className="text-sm opacity-90">
            {record.explanation?.human_explanation || record.explanation?.summary || verdictCfg.sub}
          </p>
        </div>
      </div>

      {/* Summary & Metadata Cards */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
        <div className="saas-card p-5">
          <div className="flex items-center gap-2 text-xs font-bold uppercase text-zinc-500">
            <Scale className="h-4 w-4 text-teal-700" /> Policy Decision
          </div>
          <p className="mt-2 text-lg font-extrabold text-zinc-900">
            Policy v{record.policy_version} → {record.decision}
          </p>
          <p className="mt-1 text-xs text-zinc-600">
            {record.triggered_rules?.length > 0
              ? record.triggered_rules
                  .map(
                    (r) =>
                      `${r.category.replace('_', ' ')} (${(r.score * 100).toFixed(1)}% ≥ ${(
                        r.threshold * 100
                      ).toFixed(0)}%)`
                  )
                  .join(' • ')
              : 'All 6 toxicity dimensions remained below configured flag thresholds.'}
          </p>
        </div>

        <div className="saas-card p-5">
          <div className="flex items-center gap-2 text-xs font-bold uppercase text-zinc-500">
            <Cpu className="h-4 w-4 text-teal-700" /> Model Telemetry
          </div>
          <p className="mt-2 text-lg font-extrabold text-zinc-900 truncate" title={record.model_version}>
            {record.model_version}
          </p>
          <p className="mt-1 text-xs text-zinc-600">
            {record.electra_signal?.available
              ? `ELECTRA: ${record.electra_signal.model} (${record.electra_signal.token_count} tokens)`
              : isImage
                ? `Vision: ${record.image_data?.vision_provider || 'multimodal'} (${record.image_data?.width}×${record.image_data?.height})`
                : record.electra_signal?.reason || 'Standard Detoxify pipeline'}
          </p>
        </div>

        <div className="saas-card p-5">
          <div className="flex items-center gap-2 text-xs font-bold uppercase text-zinc-500">
            <Globe2 className="h-4 w-4 text-teal-700" /> Language & Script
          </div>
          <p className="mt-2 text-lg font-extrabold text-zinc-900">
            {record.detected_language?.detected_name || 'English'}
          </p>
          <p className="mt-1 text-xs text-zinc-600">{record.detected_language?.notes}</p>
        </div>
      </div>

      {/* Multimodal Image Viewer + Visual XAI */}
      {isImage && record.image_data && <ImageExplainabilityViewer imageData={record.image_data} />}

      {/* Explainable AI Panel */}
      <div className="saas-card p-6 space-y-4">
        <div>
          <h2 className="text-base font-bold text-zinc-900">
            {isImage ? 'Sentence, OCR & Visual Explanation' : 'Sentence & Word-Level Explanation'}
          </h2>
          <p className="text-xs text-zinc-500">
            Clear breakdown of each sentence and the exact words influencing the moderation score.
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
          <h2 className="text-base font-bold text-zinc-900">Category Confidence Breakdown</h2>
          <p className="text-xs text-zinc-500">
            Probability scores across all 6 moderation categories.
          </p>
        </div>
        <ToxicityScoreChart scores={record.scores} />
      </div>

      {/* Generative AI Rewrite */}
      {rewritableText && (
        <RewriteComparison
          recordId={record.id}
          originalText={rewritableText}
          initialRewrite={record.rewritten_text}
          initialProvider={record.rewrite_provider}
        />
      )}

      {/* Gemini Context & Tone Coach */}
      <GeminiCoachPanel recordId={record.id} initialCoach={record.ai_coach} />

      {record.latest_review && (
        <div className="saas-card border-teal-200 bg-[#F0FDFA] p-5">
          <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-teal-800">
            <Info className="h-4 w-4" /> Human Moderator Review Recorded
          </div>
          <p className="mt-2 text-sm text-zinc-800">
            <strong>{record.latest_review.moderator_name || 'Moderator'}</strong> set final decision
            to <strong>{record.latest_review.final_decision}</strong> (previously{' '}
            {record.latest_review.previous_decision}).
          </p>
          <p className="mt-1 text-xs text-zinc-600">Note: “{record.latest_review.comment}”</p>
        </div>
      )}
    </div>
  );
}
