import React, { useState } from 'react';
import { Wand2, Copy, Check, AlertTriangle, Loader2 } from 'lucide-react';
import { moderationApi, extractErrorMessage } from '../services/api';

export default function RewriteComparison({ recordId, originalText, initialRewrite, initialProvider }) {
  const [rewrittenText, setRewrittenText] = useState(initialRewrite || '');
  const [provider, setProvider] = useState(initialProvider || '');
  const [explanation, setExplanation] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [copied, setCopied] = useState(false);

  const handleRewrite = async () => {
    setLoading(true);
    setError('');
    try {
      const res = await moderationApi.rewrite(
        recordId ? { record_id: recordId } : { text: originalText }
      );
      if (res.data.available && res.data.rewritten_text) {
        setRewrittenText(res.data.rewritten_text);
        setProvider(`${res.data.provider || 'AI'} (${res.data.model || 'default'})`);
        setExplanation(res.data.explanation || '');
      } else {
        setError(res.data.error || 'Generative AI rewriting service is currently unavailable.');
      }
    } catch (err) {
      setError(extractErrorMessage(err, 'Failed to generate respectful rewrite.'));
    } finally {
      setLoading(false);
    }
  };

  const handleCopy = () => {
    if (!rewrittenText) return;
    navigator.clipboard.writeText(rewrittenText);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  return (
    <div className="saas-card p-6 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="text-base font-bold text-navy-900">Respectful AI Rewrite</h3>
          <p className="text-xs text-slate-500">
            Preserve the original intent while removing abusive or harmful language.
          </p>
        </div>
        <button type="button" onClick={handleRewrite} disabled={loading} className="btn-primary">
          {loading ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" /> Rewriting...
            </>
          ) : (
            <>
              <Wand2 className="h-4 w-4" /> Rewrite Respectfully
            </>
          )}
        </button>
      </div>

      {error && (
        <div className="rounded-xl border border-amber-300 bg-gradient-to-r from-amber-50 to-orange-50 p-3.5 text-sm text-amber-900 flex items-start gap-2.5">
          <AlertTriangle className="h-4 w-4 mt-0.5 shrink-0 text-amber-700" />
          <div>
            <p className="font-semibold">Generative AI Rewriting Unavailable</p>
            <p className="text-xs mt-0.5 text-amber-800">{error}</p>
          </div>
        </div>
      )}

      {(rewrittenText || initialRewrite) && (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <div className="rounded-xl border border-rose-200 bg-gradient-to-br from-rose-50/80 to-pink-50/60 p-4">
            <p className="text-xs font-bold uppercase tracking-wider text-rose-700">
              Original Content
            </p>
            <p className="mt-2 text-sm text-slate-800 whitespace-pre-wrap">{originalText}</p>
          </div>

          <div className="rounded-xl border border-emerald-200 bg-gradient-to-br from-emerald-50/80 to-teal-50/60 p-4">
            <div className="flex items-center justify-between">
              <p className="text-xs font-bold uppercase tracking-wider text-emerald-700">
                Respectful Alternative {provider ? `• ${provider}` : ''}
              </p>
              <button
                type="button"
                onClick={handleCopy}
                className="inline-flex items-center gap-1 rounded-lg bg-white/80 px-2.5 py-1 text-xs font-semibold text-emerald-800 border border-emerald-200 hover:bg-emerald-100"
              >
                {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                {copied ? 'Copied' : 'Copy'}
              </button>
            </div>
            <p className="mt-2 text-sm text-slate-900 font-medium whitespace-pre-wrap">
              {rewrittenText}
            </p>
            {explanation && <p className="mt-2 text-xs text-emerald-800">{explanation}</p>}
          </div>
        </div>
      )}
    </div>
  );
}
