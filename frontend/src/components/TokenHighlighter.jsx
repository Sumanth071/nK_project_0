import React, { useState } from 'react';
import {
  AlertCircle,
  MessageSquareQuote,
  RefreshCw,
  Loader2,
  AlignLeft,
  BarChart2,
  CheckCircle2,
  AlertTriangle,
  ShieldAlert,
} from 'lucide-react';

const INLINE_WORD_STYLES = {
  safe: 'text-zinc-800 hover:bg-emerald-50 hover:text-emerald-900 border-b border-transparent hover:border-emerald-300',
  concerning:
    'bg-amber-100/80 text-amber-950 border-b-2 border-amber-500 font-medium hover:bg-amber-200/80',
  harmful:
    'bg-rose-100 text-rose-950 border-b-2 border-rose-500 font-bold hover:bg-rose-200/80',
};

const SENTENCE_STYLES = {
  safe: {
    border: 'border-l-emerald-500 border-[#E6E2DA] bg-[#FAF9F6]',
    badge: 'bg-emerald-100 text-emerald-800',
    icon: CheckCircle2,
    label: 'Safe',
  },
  concerning: {
    border: 'border-l-amber-500 border-amber-200 bg-amber-50/50',
    badge: 'bg-amber-100 text-amber-900',
    icon: AlertTriangle,
    label: 'Watch',
  },
  harmful: {
    border: 'border-l-rose-500 border-rose-200 bg-rose-50/50',
    badge: 'bg-rose-100 text-rose-900',
    icon: ShieldAlert,
    label: 'Harmful',
  },
};

export default function TokenHighlighter({ explanation, onRegenerate, regenerating = false }) {
  const [selectedIdx, setSelectedIdx] = useState(null);
  const [viewMode, setViewMode] = useState('prose'); // 'prose' | 'bars'

  if (!explanation || !explanation.available) {
    return (
      <div className="rounded-xl border border-amber-300 bg-amber-50/70 p-4 text-sm text-amber-900">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex items-start gap-2.5">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" />
            <div>
              <p className="font-bold">Sentence Explanation Not Yet Generated</p>
              <p className="mt-0.5 text-xs text-amber-800">
                {explanation?.reason ||
                  'Word and sentence attribution data could not be generated for this record.'}
              </p>
            </div>
          </div>
          {onRegenerate && (
            <button
              type="button"
              onClick={onRegenerate}
              disabled={regenerating}
              className="btn-primary py-1.5 px-3 text-xs"
            >
              {regenerating ? (
                <>
                  <Loader2 className="h-3.5 w-3.5 animate-spin" /> Explaining...
                </>
              ) : (
                <>
                  <RefreshCw className="h-3.5 w-3.5" /> Explain This Now
                </>
              )}
            </button>
          )}
        </div>
      </div>
    );
  }

  const tokens = explanation.tokens || [];
  const sentences = explanation.sentences || [];
  const activeToken = selectedIdx !== null ? tokens[selectedIdx] : null;
  const sortedDrivers = [...tokens]
    .filter((t) => t.score > 0.05)
    .sort((a, b) => b.score - a.score)
    .slice(0, 8);

  const plainEnglishSummary = explanation.human_explanation || explanation.summary;

  return (
    <div className="space-y-5">
      {/* Plain-English Sentence Narrative */}
      {plainEnglishSummary && (
        <div className="rounded-2xl border border-teal-200 bg-[#F0FDFA] p-4">
          <div className="flex items-start gap-3">
            <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-teal-700 text-white">
              <MessageSquareQuote className="h-4 w-4" />
            </div>
            <div className="space-y-1">
              <p className="text-xs font-bold uppercase tracking-wider text-teal-800">
                Plain-English Explanation
              </p>
              <p className="text-sm font-medium leading-relaxed text-zinc-900">
                {plainEnglishSummary}
              </p>
              <p className="text-[11px] text-teal-800/80">
                Engine: <span className="font-mono">{explanation.method}</span>
                {explanation.target_category
                  ? ` • Primary dimension: ${explanation.target_category.replace(/_/g, ' ')}`
                  : ''}
              </p>
            </div>
          </div>
        </div>
      )}

      {/* Sentence-by-Sentence Breakdown */}
      {sentences.length > 0 && (
        <div className="space-y-2.5">
          <p className="text-xs font-bold uppercase tracking-wider text-zinc-500">
            Sentence-by-Sentence Breakdown ({sentences.length})
          </p>
          <div className="space-y-2">
            {sentences.map((sent) => {
              const st = SENTENCE_STYLES[sent.indicator] || SENTENCE_STYLES.safe;
              const Icon = st.icon;
              return (
                <div
                  key={sent.index}
                  className={`rounded-xl border border-l-4 p-3.5 transition ${st.border}`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-[11px] font-bold text-zinc-500">
                        S{sent.index}
                      </span>
                      <span
                        className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-bold ${st.badge}`}
                      >
                        <Icon className="h-3 w-3" /> {st.label} •{' '}
                        {sent.top_category.replace(/_/g, ' ')} ({Math.round(sent.score * 100)}%)
                      </span>
                    </div>
                    {sent.key_words?.length > 0 && (
                      <div className="flex flex-wrap gap-1">
                        {sent.key_words.map((kw, i) => (
                          <span
                            key={i}
                            className="rounded-md border border-rose-200 bg-white px-1.5 py-0.5 text-[11px] font-semibold text-rose-800"
                          >
                            {kw}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                  <p className="mt-2 text-sm font-medium text-zinc-900">“{sent.text}”</p>
                  <p className="mt-1 text-xs text-zinc-600">{sent.reason}</p>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Word Attribution Controls & View */}
      <div className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-4 text-xs font-medium">
            <span className="inline-flex items-center gap-1.5 text-emerald-700">
              <span className="h-2.5 w-2.5 rounded-full bg-emerald-500" /> Safe / Neutral
            </span>
            <span className="inline-flex items-center gap-1.5 text-amber-700">
              <span className="h-2.5 w-2.5 rounded-full bg-amber-500" /> Concerning
            </span>
            <span className="inline-flex items-center gap-1.5 text-rose-700">
              <span className="h-2.5 w-2.5 rounded-full bg-rose-500" /> Harmful Driver
            </span>
          </div>

          <div className="inline-flex rounded-xl border border-[#D8D3C8] bg-[#FAF9F6] p-0.5">
            <button
              type="button"
              onClick={() => setViewMode('prose')}
              className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-semibold transition ${
                viewMode === 'prose' ? 'bg-zinc-900 text-white' : 'text-zinc-600 hover:text-zinc-900'
              }`}
            >
              <AlignLeft className="h-3.5 w-3.5" /> Reading View
            </button>
            <button
              type="button"
              onClick={() => setViewMode('bars')}
              className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-semibold transition ${
                viewMode === 'bars' ? 'bg-zinc-900 text-white' : 'text-zinc-600 hover:text-zinc-900'
              }`}
            >
              <BarChart2 className="h-3.5 w-3.5" /> Impact Bars
            </button>
          </div>
        </div>

        {viewMode === 'prose' ? (
          <div className="rounded-2xl border border-[#E6E2DA] bg-[#FAF9F6] p-5">
            <p className="text-base leading-8 text-zinc-900">
              {tokens.map((tok, idx) => (
                <React.Fragment key={`${tok.word}-${idx}`}>
                  <button
                    type="button"
                    onClick={() => setSelectedIdx(selectedIdx === idx ? null : idx)}
                    title={`Impact: ${(Number(tok.score || 0) * 100).toFixed(1)}% (${tok.indicator})`}
                    className={`inline rounded px-1 py-0.5 text-left transition ${
                      INLINE_WORD_STYLES[tok.indicator] || INLINE_WORD_STYLES.safe
                    } ${selectedIdx === idx ? 'ring-2 ring-teal-600 ring-offset-1' : ''}`}
                  >
                    {tok.word}
                  </button>{' '}
                </React.Fragment>
              ))}
            </p>
            <p className="mt-3 text-[11px] text-zinc-500">
              Click any word above to inspect its exact model attribution weight.
            </p>
          </div>
        ) : (
          <div className="rounded-2xl border border-[#E6E2DA] bg-[#FAF9F6] p-4 space-y-2.5">
            {sortedDrivers.length === 0 ? (
              <p className="text-xs text-zinc-600 py-2">
                No words contributed positively to toxicity—every token in this message is neutral or respectful.
              </p>
            ) : (
              sortedDrivers.map((tok, idx) => {
                const pct = Math.min(100, Math.max(2, Math.round(tok.score * 100)));
                const barColor =
                  tok.indicator === 'harmful'
                    ? 'bg-rose-500'
                    : tok.indicator === 'concerning'
                      ? 'bg-amber-500'
                      : 'bg-emerald-500';
                return (
                  <div key={`${tok.word}-${idx}`} className="space-y-1">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-bold text-zinc-900">“{tok.word}”</span>
                      <span className="font-mono text-zinc-600">
                        +{pct}% ({tok.indicator})
                      </span>
                    </div>
                    <div className="h-2 w-full overflow-hidden rounded-full bg-stone-200">
                      <div className={`h-full rounded-full ${barColor}`} style={{ width: `${pct}%` }} />
                    </div>
                  </div>
                );
              })
            )}
          </div>
        )}

        {activeToken && (
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-teal-200 bg-white px-4 py-2.5 text-xs shadow-sm">
            <span className="font-semibold text-zinc-900">
              Inspecting word:{' '}
              <code className="rounded bg-[#EFECE6] px-2 py-0.5 font-mono text-zinc-900">
                {activeToken.word}
              </code>
            </span>
            <span className="text-zinc-600">
              {activeToken.score > 0
                ? `Increases risk score (weight ${(activeToken.score * 100).toFixed(1)}%)`
                : `Reduces or stays neutral on toxicity (${(activeToken.score * 100).toFixed(1)}%)`}
              {' • '}
              <strong className="capitalize text-zinc-900">{activeToken.indicator}</strong>
            </span>
          </div>
        )}
      </div>
    </div>
  );
}
