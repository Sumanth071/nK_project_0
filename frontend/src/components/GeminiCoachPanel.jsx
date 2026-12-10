import React, { useState } from 'react';
import { Sparkles, Loader2, AlertTriangle, Lightbulb, MessageCircle, Globe2 } from 'lucide-react';
import { moderationApi, extractErrorMessage } from '../services/api';

export default function GeminiCoachPanel({ recordId, initialCoach }) {
  const [coach, setCoach] = useState(initialCoach || null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleGenerate = async () => {
    setLoading(true);
    setError('');
    try {
      const res = await moderationApi.aiCoach(recordId);
      if (res.data.available) {
        setCoach(res.data);
      } else {
        setError(res.data.error || 'Gemini AI Coach is currently unavailable.');
      }
    } catch (err) {
      setError(extractErrorMessage(err, 'Failed to run Gemini AI Coach.'));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="saas-card p-6 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="text-base font-bold text-zinc-900 flex items-center gap-2">
            <Sparkles className="h-4 w-4 text-teal-700" /> Gemini Context & Tone Coach
          </h3>
          <p className="text-xs text-zinc-500">
            Deep contextual breakdown of speaker intent, sarcasm/code-mix nuance, and communication coaching.
          </p>
        </div>
        <button type="button" onClick={handleGenerate} disabled={loading} className="btn-secondary">
          {loading ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin text-teal-700" /> Coaching...
            </>
          ) : (
            <>
              <Sparkles className="h-4 w-4 text-teal-700" />{' '}
              {coach?.available ? 'Refresh Gemini Insight' : 'Ask Gemini Coach'}
            </>
          )}
        </button>
      </div>

      {error && (
        <div className="rounded-xl border border-amber-300 bg-amber-50 p-3.5 text-xs text-amber-950 flex items-start gap-2">
          <AlertTriangle className="h-4 w-4 shrink-0 text-amber-700 mt-0.5" />
          <div>
            <p className="font-bold">Gemini AI Coach Unavailable</p>
            <p className="mt-0.5">{error}</p>
          </div>
        </div>
      )}

      {coach?.available && (
        <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
          <div className="rounded-2xl border border-[#E6E2DA] bg-[#FAF9F6] p-4">
            <p className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-zinc-600">
              <MessageCircle className="h-3.5 w-3.5 text-teal-700" /> Speaker Intent
            </p>
            <p className="mt-2 text-xs leading-relaxed text-zinc-800">{coach.intent_analysis}</p>
          </div>

          <div className="rounded-2xl border border-[#E6E2DA] bg-[#FAF9F6] p-4">
            <p className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-zinc-600">
              <Globe2 className="h-3.5 w-3.5 text-teal-700" /> Tone & Nuance
            </p>
            <p className="mt-2 text-xs leading-relaxed text-zinc-800">{coach.tone_nuance}</p>
          </div>

          <div className="rounded-2xl border border-teal-200 bg-[#F0FDFA] p-4">
            <p className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-teal-800">
              <Lightbulb className="h-3.5 w-3.5 text-teal-700" /> Constructive Tip
            </p>
            <p className="mt-2 text-xs leading-relaxed text-zinc-900">{coach.constructive_tip}</p>
          </div>
        </div>
      )}
    </div>
  );
}
