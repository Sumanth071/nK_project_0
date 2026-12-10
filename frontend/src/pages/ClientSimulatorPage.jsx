import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Send,
  ImagePlus,
  ShieldCheck,
  AlertTriangle,
  ShieldBan,
  Wand2,
  Loader2,
  Code2,
  ArrowUpRight,
  CheckCircle2,
  X,
  MessageSquare,
} from 'lucide-react';
import { moderationApi, extractErrorMessage } from '../services/api';
import { useAuth } from '../context/AuthContext';

const INITIAL_FEED = [
  {
    id: 'seed-1',
    author: 'Maya Lin',
    role: 'Product Design',
    time: '2 mins ago',
    text: 'Updated the onboarding copy for clarity—happy to walk through the new layout anytime!',
    decision: 'APPROVED',
    recordId: null,
  },
  {
    id: 'seed-2',
    author: 'Rohan Mehta',
    role: 'Backend Eng',
    time: 'Just now',
    text: 'Latency dropped by 35% after caching the policy rules. Great teamwork everyone.',
    decision: 'APPROVED',
    recordId: null,
  },
];

const PYTHON_SNIPPET = `from client.safetext_client import SafeTextClient

sdk = SafeTextClient(base_url="http://127.0.0.1:8000/api/v1")
sdk.login("user@safetext.ai", "User@1234")

verdict = sdk.check_text("You are an idiot for shipping this!")
if verdict["decision"] != "APPROVED":
    print("Reason:", verdict["explanation"]["human_explanation"])
    rewrite = sdk.rewrite_respectfully(record_id=verdict["id"])
    print("Kind rewrite:", rewrite["rewritten_text"])`;

const JS_SNIPPET = `import { SafeTextClient } from './client/safetextClient.js';

const sdk = new SafeTextClient({ baseUrl: 'http://127.0.0.1:8000/api/v1' });
await sdk.login('user@safetext.ai', 'User@1234');

const result = await sdk.checkText(userMessage);
if (result.decision !== 'APPROVED') {
  const { rewritten_text } = await sdk.rewriteRespectfully({ recordId: result.id });
  offerRespectfulAlternative(rewritten_text);
}`;

export default function ClientSimulatorPage() {
  const { user } = useAuth();
  const [feed, setFeed] = useState(INITIAL_FEED);
  const [draft, setDraft] = useState('');
  const [imageFile, setImageFile] = useState(null);
  const [imagePreview, setImagePreview] = useState('');

  const [checking, setChecking] = useState(false);
  const [rewriting, setRewriting] = useState(false);
  const [error, setError] = useState('');

  const [intercepted, setIntercepted] = useState(null); // { record, rewriteText, rewriteError }
  const [lastApiPayload, setLastApiPayload] = useState(null);
  const [sdkTab, setSdkTab] = useState('js');

  const handleSelectImage = (file) => {
    if (!file) return;
    setImageFile(file);
    const reader = new FileReader();
    reader.onload = (ev) => setImagePreview(String(ev.target?.result || ''));
    reader.readAsDataURL(file);
  };

  const clearAttachment = () => {
    setImageFile(null);
    setImagePreview('');
  };

  const publishToFeed = (record, customText = null) => {
    setFeed((prev) => [
      {
        id: record.id,
        author: user?.full_name || 'Community Member',
        role: user?.role || 'user',
        time: 'Just now',
        text: customText || record.original_text,
        imageUrl: record.content_type === 'image' ? record.image_data?.thumbnail_base64 : null,
        decision: record.decision,
        recordId: record.id,
      },
      ...prev,
    ]);
  };

  const handleSubmitPost = async (e) => {
    e.preventDefault();
    if (!draft.trim() && !imageFile) return;

    setChecking(true);
    setError('');
    setIntercepted(null);

    try {
      let res;
      if (imageFile) {
        const fd = new FormData();
        fd.append('file', imageFile);
        if (draft.trim()) fd.append('context_text', draft.trim());
        fd.append('include_explanation', 'true');
        res = await moderationApi.analyzeImage(fd);
      } else {
        res = await moderationApi.analyze({
          text: draft.trim(),
          language_hint: 'auto',
          include_explanation: true,
        });
      }

      const record = res.data;
      setLastApiPayload(record);

      if (record.decision === 'APPROVED') {
        publishToFeed(record);
        setDraft('');
        clearAttachment();
      } else {
        // Intercepted by SafeText policy: automatically request Gemini respectful rewrite if text exists
        let rewriteText = '';
        let rewriteError = '';
        const textToRewrite =
          record.content_type === 'image'
            ? record.image_data?.extracted_text || record.image_data?.context_text || ''
            : record.original_text;

        if (textToRewrite) {
          setRewriting(true);
          try {
            const rw = await moderationApi.rewrite({ record_id: record.id });
            if (rw.data.available && rw.data.rewritten_text) {
              rewriteText = rw.data.rewritten_text;
            } else {
              rewriteError = rw.data.error || 'Gemini rewrite unavailable.';
            }
          } catch (rwErr) {
            rewriteError = extractErrorMessage(rwErr, 'Rewrite check failed.');
          } finally {
            setRewriting(false);
          }
        }
        setIntercepted({ record, rewriteText, rewriteError });
      }
    } catch (err) {
      setError(extractErrorMessage(err, 'Client moderation request failed.'));
    } finally {
      setChecking(false);
    }
  };

  const handlePublishRewrite = async () => {
    if (!intercepted?.rewriteText) return;
    setChecking(true);
    setError('');
    try {
      const res = await moderationApi.analyze({
        text: intercepted.rewriteText,
        language_hint: 'auto',
        include_explanation: true,
      });
      setLastApiPayload(res.data);
      publishToFeed(res.data);
      setIntercepted(null);
      setDraft('');
      clearAttachment();
    } catch (err) {
      setError(extractErrorMessage(err, 'Failed to publish rewritten message.'));
    } finally {
      setChecking(false);
    }
  };

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-zinc-900">
            Client Module & Live App Simulator
          </h1>
          <p className="text-sm text-zinc-500">
            See how an external community chat app integrates SafeText AI + Gemini rewriting in real time.
          </p>
        </div>
        <span className="inline-flex items-center gap-1.5 rounded-full border border-teal-200 bg-teal-50 px-3 py-1 text-xs font-bold text-teal-800">
          <CheckCircle2 className="h-3.5 w-3.5" /> Connected to Live Backend & Gemini
        </span>
      </div>

      {error && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">
          {error}
        </div>
      )}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Simulated Client Application (Community Forum) */}
        <div className="lg:col-span-7 space-y-4">
          <div className="saas-card overflow-hidden">
            <div className="flex items-center justify-between border-b border-[#E6E2DA] bg-[#142320] px-5 py-3.5 text-white">
              <div className="flex items-center gap-2.5">
                <MessageSquare className="h-4 w-4 text-teal-300" />
                <div>
                  <p className="text-sm font-bold">Acme Community Feed (Client App Demo)</p>
                  <p className="text-[11px] text-teal-300">
                    Protected in real time by SafeText SDK middleware
                  </p>
                </div>
              </div>
              <span className="rounded-full bg-white/10 px-2.5 py-0.5 text-[11px] font-semibold">
                Live Mode
              </span>
            </div>

            {/* Composer */}
            <form onSubmit={handleSubmitPost} className="border-b border-[#E6E2DA] bg-[#FAF9F6] p-5 space-y-3">
              <textarea
                rows={3}
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                placeholder="Try posting a polite message, or test a harsh comment like 'You are an absolute idiot!'..."
                className="input-field resize-none"
              />

              {imagePreview && (
                <div className="relative inline-block rounded-xl border border-[#D8D3C8] bg-white p-2">
                  <button
                    type="button"
                    onClick={clearAttachment}
                    className="absolute -right-2 -top-2 rounded-full bg-rose-600 p-1 text-white shadow"
                  >
                    <X className="h-3 w-3" />
                  </button>
                  <img src={imagePreview} alt="upload" className="h-24 rounded-lg object-contain" />
                </div>
              )}

              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  <label className="btn-secondary py-1.5 px-3 text-xs cursor-pointer">
                    <ImagePlus className="h-3.5 w-3.5 text-teal-700" /> Attach Image
                    <input
                      type="file"
                      accept="image/png,image/jpeg,image/webp,image/gif"
                      onChange={(e) => handleSelectImage(e.target.files?.[0])}
                      className="hidden"
                    />
                  </label>
                  <button
                    type="button"
                    onClick={() =>
                      setDraft('I disagree with the timeline, though I appreciate the effort.')
                    }
                    className="rounded-lg border border-[#D8D3C8] bg-white px-2.5 py-1.5 text-[11px] font-semibold text-zinc-700 hover:border-teal-600"
                  >
                    Try Safe Post
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setDraft('You are completely incompetent and an absolute idiot!')
                    }
                    className="rounded-lg border border-[#D8D3C8] bg-white px-2.5 py-1.5 text-[11px] font-semibold text-zinc-700 hover:border-rose-500"
                  >
                    Try Toxic Post
                  </button>
                </div>

                <button
                  type="submit"
                  disabled={checking || (!draft.trim() && !imageFile)}
                  className="btn-primary py-2 text-xs"
                >
                  {checking ? (
                    <>
                      <Loader2 className="h-3.5 w-3.5 animate-spin" /> Checking Safety...
                    </>
                  ) : (
                    <>
                      <Send className="h-3.5 w-3.5" /> Post to Feed
                    </>
                  )}
                </button>
              </div>
            </form>

            {/* Intercepted Moderation Modal/Banner */}
            {intercepted && (
              <div className="border-b border-amber-300 bg-amber-50/90 p-5 space-y-3">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-start gap-2.5">
                    {intercepted.record.decision === 'BLOCKED' ? (
                      <ShieldBan className="h-5 w-5 text-rose-600 shrink-0 mt-0.5" />
                    ) : (
                      <AlertTriangle className="h-5 w-5 text-amber-700 shrink-0 mt-0.5" />
                    )}
                    <div>
                      <p className="text-sm font-extrabold text-zinc-900">
                        Post Held by SafeText Guardrail ({intercepted.record.decision})
                      </p>
                      <p className="mt-1 text-xs text-zinc-800">
                        {intercepted.record.explanation?.human_explanation ||
                          intercepted.record.explanation?.summary}
                      </p>
                    </div>
                  </div>
                  <Link
                    to={`/results/${intercepted.record.id}`}
                    className="inline-flex items-center gap-1 text-xs font-bold text-teal-800 shrink-0 hover:underline"
                  >
                    Full XAI <ArrowUpRight className="h-3.5 w-3.5" />
                  </Link>
                </div>

                {rewriting ? (
                  <div className="flex items-center gap-2 text-xs font-semibold text-teal-800">
                    <Loader2 className="h-3.5 w-3.5 animate-spin" /> Generating respectful Gemini alternative...
                  </div>
                ) : intercepted.rewriteText ? (
                  <div className="rounded-xl border border-emerald-300 bg-white p-3.5 space-y-2.5">
                    <p className="text-[11px] font-bold uppercase tracking-wider text-emerald-800 flex items-center gap-1.5">
                      <Wand2 className="h-3.5 w-3.5" /> Gemini Respectful Suggestion
                    </p>
                    <p className="text-sm font-medium text-zinc-900">
                      “{intercepted.rewriteText}”
                    </p>
                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={handlePublishRewrite}
                        className="btn-primary py-1.5 px-3 text-xs"
                      >
                        Use Kind Rewrite & Publish
                      </button>
                      <button
                        type="button"
                        onClick={() => setIntercepted(null)}
                        className="btn-secondary py-1.5 px-3 text-xs"
                      >
                        Edit Manually
                      </button>
                    </div>
                  </div>
                ) : (
                  intercepted.rewriteError && (
                    <p className="text-xs text-amber-900">{intercepted.rewriteError}</p>
                  )
                )}
              </div>
            )}

            {/* Feed Stream */}
            <div className="divide-y divide-[#E6E2DA] bg-white">
              {feed.map((post) => (
                <div key={post.id} className="p-5 space-y-2">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2.5">
                      <div className="flex h-8 w-8 items-center justify-center rounded-full bg-teal-50 border border-teal-200 text-xs font-bold text-teal-800">
                        {post.author[0]}
                      </div>
                      <div>
                        <p className="text-xs font-bold text-zinc-900">{post.author}</p>
                        <p className="text-[11px] text-zinc-500">
                          {post.role} • {post.time}
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 border border-emerald-200 px-2 py-0.5 text-[11px] font-bold text-emerald-800">
                        <ShieldCheck className="h-3 w-3" /> SafeText Verified
                      </span>
                      {post.recordId && (
                        <Link
                          to={`/results/${post.recordId}`}
                          className="text-[11px] font-bold text-teal-700 hover:underline"
                        >
                          Inspect
                        </Link>
                      )}
                    </div>
                  </div>
                  {post.imageUrl && (
                    <img
                      src={post.imageUrl}
                      alt="post attachment"
                      className="max-h-48 rounded-xl border border-[#E6E2DA] object-contain"
                    />
                  )}
                  <p className="text-sm text-zinc-800 leading-relaxed">{post.text}</p>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Client SDK & Live Payload Inspector */}
        <div className="lg:col-span-5 space-y-4">
          <div className="saas-card p-5 space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Code2 className="h-4 w-4 text-teal-700" />
                <h2 className="text-sm font-bold text-zinc-900">Client SDK Integration</h2>
              </div>
              <div className="inline-flex rounded-lg border border-[#D8D3C8] bg-[#FAF9F6] p-0.5 text-[11px] font-bold">
                <button
                  type="button"
                  onClick={() => setSdkTab('js')}
                  className={`rounded-md px-2.5 py-1 ${
                    sdkTab === 'js' ? 'bg-zinc-900 text-white' : 'text-zinc-600'
                  }`}
                >
                  JavaScript
                </button>
                <button
                  type="button"
                  onClick={() => setSdkTab('py')}
                  className={`rounded-md px-2.5 py-1 ${
                    sdkTab === 'py' ? 'bg-zinc-900 text-white' : 'text-zinc-600'
                  }`}
                >
                  Python
                </button>
              </div>
            </div>

            <pre className="overflow-x-auto rounded-xl bg-zinc-950 p-3.5 font-mono text-[11px] leading-relaxed text-stone-200">
              {sdkTab === 'js' ? JS_SNIPPET : PYTHON_SNIPPET}
            </pre>
            <p className="text-[11px] text-zinc-500">
              Ready-to-use SDK files included in <code className="font-mono">client/safetextClient.js</code> and{' '}
              <code className="font-mono">client/safetext_client.py</code>.
            </p>
          </div>

          <div className="saas-card p-5 space-y-2.5">
            <h3 className="text-sm font-bold text-zinc-900">Live API Response Inspector</h3>
            {lastApiPayload ? (
              <pre className="max-h-80 overflow-auto rounded-xl border border-[#E6E2DA] bg-[#FAF9F6] p-3 font-mono text-[11px] text-zinc-800">
                {JSON.stringify(
                  {
                    id: lastApiPayload.id,
                    decision: lastApiPayload.decision,
                    top_category: lastApiPayload.top_category,
                    max_score: lastApiPayload.max_score,
                    human_explanation: lastApiPayload.explanation?.human_explanation,
                    sentences: lastApiPayload.explanation?.sentences,
                    influential_words: lastApiPayload.explanation?.influential_words,
                  },
                  null,
                  2
                )}
              </pre>
            ) : (
              <p className="text-xs text-zinc-500 py-4">
                Submit a post in the Client Feed on the left to inspect the live JSON verdict, sentence XAI, and rewrite flow.
              </p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
