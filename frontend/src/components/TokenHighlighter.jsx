import React from 'react';
import { AlertCircle, Sparkles } from 'lucide-react';

const INDICATOR_CLASSES = {
  safe: 'bg-emerald-50 text-emerald-800 border-emerald-200 hover:bg-emerald-100',
  concerning: 'bg-amber-100 text-amber-900 border-amber-300 hover:bg-amber-200/80',
  harmful: 'bg-rose-100 text-rose-900 border-rose-300 font-semibold hover:bg-rose-200/80',
};

export default function TokenHighlighter({ explanation }) {
  if (!explanation || !explanation.available) {
    return (
      <div className="rounded-xl border border-amber-200 bg-amber-50/70 p-4 text-sm text-amber-900">
        <div className="flex items-start gap-2.5">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" />
          <div>
            <p className="font-semibold">Explainability Unavailable</p>
            <p className="mt-0.5 text-xs text-amber-800">
              {explanation?.reason ||
                'Token attribution data could not be generated for this prediction.'}
            </p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-xs font-medium text-slate-500">
          <Sparkles className="h-3.5 w-3.5 text-brand-600" />
          <span>Method: {explanation.method}</span>
          {explanation.target_category && (
            <span className="rounded-md bg-slate-100 px-2 py-0.5 text-slate-700">
              Target: {explanation.target_category.replace('_', ' ')}
            </span>
          )}
        </div>
        <div className="flex items-center gap-3 text-xs">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-emerald-500" /> Safe
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-amber-400" /> Concerning
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-rose-500" /> Harmful
          </span>
        </div>
      </div>

      <div className="rounded-xl border border-slate-200 bg-slate-50/80 p-4 leading-relaxed">
        <div className="flex flex-wrap gap-1.5">
          {(explanation.tokens || []).map((tok, idx) => (
            <span
              key={`${tok.word}-${idx}`}
              title={`Attribution score: ${Number(tok.score || 0).toFixed(3)} (${tok.indicator})`}
              className={`inline-block rounded-lg border px-2 py-0.5 text-sm transition ${
                INDICATOR_CLASSES[tok.indicator] || INDICATOR_CLASSES.safe
              }`}
            >
              {tok.word}
            </span>
          ))}
        </div>
      </div>

      {explanation.summary && (
        <div className="rounded-xl border border-brand-100 bg-brand-50/60 p-3.5 text-sm text-navy-900">
          <p className="text-xs font-semibold uppercase tracking-wider text-brand-700">
            Explanation Summary
          </p>
          <p className="mt-1 text-slate-700">{explanation.summary}</p>
        </div>
      )}

      {explanation.influential_words?.length > 0 && (
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs font-semibold text-slate-500">Top Influential Tokens:</span>
          {explanation.influential_words.map((w, i) => (
            <span
              key={`${w}-${i}`}
              className="rounded-lg border border-rose-200 bg-rose-50 px-2.5 py-0.5 text-xs font-semibold text-rose-800"
            >
              {w}
            </span>
          ))}
        </div>
      )}
    </div>
  );
}
