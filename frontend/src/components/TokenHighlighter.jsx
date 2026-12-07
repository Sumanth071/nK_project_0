import React, { useState } from 'react';
import { AlertCircle, Sparkles, RefreshCw, Loader2 } from 'lucide-react';

const INDICATOR_CLASSES = {
  safe: 'bg-gradient-to-b from-emerald-50 to-teal-50 text-emerald-800 border-emerald-200 hover:border-emerald-400 hover:shadow-sm',
  concerning: 'bg-gradient-to-b from-amber-50 to-orange-100/80 text-amber-900 border-amber-300 hover:border-amber-500 hover:shadow-sm',
  harmful: 'bg-gradient-to-b from-rose-100 to-pink-100 text-rose-900 border-rose-300 font-semibold hover:border-rose-500 hover:shadow-sm',
};

export default function TokenHighlighter({ explanation, onRegenerate, regenerating = false }) {
  const [selectedIdx, setSelectedIdx] = useState(null);

  if (!explanation || !explanation.available) {
    return (
      <div className="rounded-xl border border-amber-300 bg-gradient-to-r from-amber-50 to-orange-50/70 p-4 text-sm text-amber-900">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex items-start gap-2.5">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" />
            <div>
              <p className="font-bold">Explainability Not Yet Generated</p>
              <p className="mt-0.5 text-xs text-amber-800">
                {explanation?.reason ||
                  'Token attribution data could not be generated for this prediction.'}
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
                  <Loader2 className="h-3.5 w-3.5 animate-spin" /> Generating...
                </>
              ) : (
                <>
                  <RefreshCw className="h-3.5 w-3.5" /> Generate Explanation Now
                </>
              )}
            </button>
          )}
        </div>
      </div>
    );
  }

  const tokens = explanation.tokens || [];
  const activeToken = selectedIdx !== null ? tokens[selectedIdx] : null;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2 text-xs font-medium text-slate-600">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-indigo-50 border border-indigo-200 px-2.5 py-0.5 text-indigo-700 font-semibold">
            <Sparkles className="h-3.5 w-3.5 text-indigo-600" />
            {explanation.method}
          </span>
          {explanation.target_category && (
            <span className="rounded-full bg-cyan-50 border border-cyan-200 px-2.5 py-0.5 text-cyan-800 font-semibold capitalize">
              Target: {explanation.target_category.replace(/_/g, ' ')}
            </span>
          )}
        </div>
        <div className="flex items-center gap-3 text-xs font-medium">
          <span className="inline-flex items-center gap-1.5 text-emerald-700">
            <span className="h-2.5 w-2.5 rounded-full bg-emerald-500 shadow-sm" /> Safe
          </span>
          <span className="inline-flex items-center gap-1.5 text-amber-700">
            <span className="h-2.5 w-2.5 rounded-full bg-amber-400 shadow-sm" /> Concerning
          </span>
          <span className="inline-flex items-center gap-1.5 text-rose-700">
            <span className="h-2.5 w-2.5 rounded-full bg-rose-500 shadow-sm" /> Harmful
          </span>
        </div>
      </div>

      <div className="rounded-xl border border-indigo-100 bg-gradient-to-br from-slate-50 via-indigo-50/30 to-cyan-50/30 p-4 leading-relaxed">
        <div className="flex flex-wrap gap-1.5">
          {tokens.map((tok, idx) => (
            <button
              key={`${tok.word}-${idx}`}
              type="button"
              onClick={() => setSelectedIdx(selectedIdx === idx ? null : idx)}
              title={`Attribution score: ${Number(tok.score || 0).toFixed(3)} (${tok.indicator})`}
              className={`inline-block rounded-lg border px-2.5 py-1 text-sm transition ${
                INDICATOR_CLASSES[tok.indicator] || INDICATOR_CLASSES.safe
              } ${selectedIdx === idx ? 'ring-2 ring-indigo-500 ring-offset-1' : ''}`}
            >
              {tok.word}
            </button>
          ))}
        </div>

        {activeToken && (
          <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-indigo-200 bg-white/90 px-3 py-2 text-xs">
            <span className="font-semibold text-navy-900">
              Selected Token: <code className="rounded bg-indigo-50 px-1.5 py-0.5 text-indigo-700">{activeToken.word}</code>
            </span>
            <span className="text-slate-600">
              Attribution Weight: <strong>{Number(activeToken.score || 0).toFixed(4)}</strong> • Classification:{' '}
              <strong className="capitalize">{activeToken.indicator}</strong>
            </span>
          </div>
        )}
      </div>

      {explanation.summary && (
        <div className="rounded-xl border border-indigo-200 bg-gradient-to-r from-indigo-50/90 via-violet-50/70 to-cyan-50/70 p-3.5 text-sm text-navy-900">
          <p className="text-xs font-bold uppercase tracking-wider text-indigo-700">
            Explanation Summary
          </p>
          <p className="mt-1 text-slate-700">{explanation.summary}</p>
        </div>
      )}

      {explanation.influential_words?.length > 0 && (
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs font-bold text-slate-600">Top Influential Drivers:</span>
          {explanation.influential_words.map((w, i) => (
            <span
              key={`${w}-${i}`}
              className="rounded-lg border border-rose-300 bg-gradient-to-r from-rose-50 to-pink-50 px-2.5 py-0.5 text-xs font-bold text-rose-800 shadow-sm"
            >
              {w}
            </span>
          ))}
        </div>
      )}
    </div>
  );
}
