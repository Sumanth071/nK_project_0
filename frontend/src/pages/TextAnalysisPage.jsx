import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ScanText, Sparkles, Sliders, Loader2, Globe2 } from 'lucide-react';
import { moderationApi, policiesApi, extractErrorMessage } from '../services/api';

const SAMPLES = [
  {
    label: 'Constructive (Safe)',
    text: 'Thank you for sharing the architectural proposal. Let us schedule a design review tomorrow morning.',
  },
  {
    label: 'Harsh Insult (Flagged/Blocked)',
    text: 'You are completely incompetent and an absolute idiot for shipping this broken update.',
  },
  {
    label: 'Threatening Language',
    text: 'If you keep ignoring my messages I will find you and make sure you regret it.',
  },
  {
    label: 'Code-Mixed (Hinglish)',
    text: 'Yaar yeh kya bakwas update hai, pura system slow kar diya bhai.',
  },
];

export default function TextAnalysisPage() {
  const navigate = useNavigate();
  const [text, setText] = useState('');
  const [languageHint, setLanguageHint] = useState('auto');
  const [includeExplanation, setIncludeExplanation] = useState(true);
  const [policy, setPolicy] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    policiesApi
      .getActive()
      .then((res) => setPolicy(res.data))
      .catch(() => {});
  }, []);

  const handleAnalyze = async (e) => {
    e.preventDefault();
    if (!text.trim()) {
      setError('Please enter text to analyze.');
      return;
    }
    setLoading(true);
    setError('');
    try {
      const res = await moderationApi.analyze({
        text: text.trim(),
        language_hint: languageHint,
        include_explanation: includeExplanation,
      });
      navigate(`/results/${res.data.id}`);
    } catch (err) {
      setError(extractErrorMessage(err, 'Content moderation analysis failed.'));
      setLoading(false);
    }
  };

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-navy-900">Text Analysis Studio</h1>
        <p className="text-sm text-slate-500">
          Run multi-label Detoxify toxicity detection, ELECTRA verification, Captum XAI, and policy
          evaluation.
        </p>
      </div>

      {error && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
          {error}
        </div>
      )}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <form onSubmit={handleAnalyze} className="saas-card p-6 space-y-5 lg:col-span-8">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <label className="text-sm font-bold text-navy-900">Input Content</label>
            <span className="text-xs text-slate-500">{text.length} / 5000 characters</span>
          </div>

          <textarea
            rows={7}
            maxLength={5000}
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder="Enter user-generated comment, support ticket, chat message, or post..."
            className="input-field text-base leading-relaxed"
            required
          />

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-slate-600">
                <Globe2 className="h-3.5 w-3.5" /> Language Mode
              </label>
              <select
                value={languageHint}
                onChange={(e) => setLanguageHint(e.target.value)}
                className="input-field mt-1.5"
              >
                <option value="auto">Auto-Detect (Recommended)</option>
                <option value="en">English</option>
                <option value="hi">Hindi (हिन्दी / Code-Mix)</option>
                <option value="te">Telugu (తెలుగు / Code-Mix)</option>
              </select>
            </div>

            <div className="flex items-end">
              <label className="flex w-full cursor-pointer items-center justify-between rounded-xl border border-slate-200 bg-slate-50 px-4 py-2.5">
                <span className="flex items-center gap-2 text-sm font-medium text-slate-700">
                  <Sparkles className="h-4 w-4 text-brand-600" /> Token Explainability
                </span>
                <input
                  type="checkbox"
                  checked={includeExplanation}
                  onChange={(e) => setIncludeExplanation(e.target.checked)}
                  className="h-4 w-4 rounded accent-brand-700"
                />
              </label>
            </div>
          </div>

          <div className="space-y-2">
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              Sample Test Inputs
            </p>
            <div className="flex flex-wrap gap-2">
              {SAMPLES.map((s) => (
                <button
                  key={s.label}
                  type="button"
                  onClick={() => setText(s.text)}
                  className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-medium text-slate-700 hover:border-brand-300 hover:bg-brand-50 hover:text-brand-700 transition"
                >
                  {s.label}
                </button>
              ))}
            </div>
          </div>

          <button type="submit" disabled={loading || !text.trim()} className="btn-primary w-full py-3">
            {loading ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" /> Running Detoxify & Explainable AI...
              </>
            ) : (
              <>
                <ScanText className="h-4 w-4" /> Analyze Content
              </>
            )}
          </button>
        </form>

        <div className="saas-card p-6 space-y-4 lg:col-span-4">
          <div className="flex items-center gap-2">
            <Sliders className="h-4 w-4 text-brand-700" />
            <h2 className="text-sm font-bold text-navy-900">Active Policy Thresholds</h2>
          </div>
          {policy ? (
            <div className="space-y-3">
              <div className="rounded-xl bg-navy-900 px-3.5 py-2.5 text-xs text-white">
                <p className="font-semibold">{policy.name}</p>
                <p className="text-slate-300">Policy Version v{policy.version}</p>
              </div>
              <div className="space-y-2 text-xs">
                {Object.entries(policy.thresholds || {}).map(([cat, cfg]) => (
                  <div
                    key={cat}
                    className="flex items-center justify-between rounded-lg border border-slate-200 px-3 py-2"
                  >
                    <span className="font-medium capitalize text-slate-700">
                      {cat.replace('_', ' ')}
                    </span>
                    <span className="text-slate-500">
                      Flag {(cfg.flag_threshold * 100).toFixed(0)}% / Block{' '}
                      {(cfg.block_threshold * 100).toFixed(0)}%
                    </span>
                  </div>
                ))}
              </div>
            </div>
          ) : (
            <p className="text-xs text-slate-500">Loading active policy configuration...</p>
          )}
        </div>
      </div>
    </div>
  );
}
