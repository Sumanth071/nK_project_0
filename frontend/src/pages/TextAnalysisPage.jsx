import React, { useEffect, useRef, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import {
  ScanText,
  ImagePlus,
  Sparkles,
  Sliders,
  Loader2,
  Globe2,
  UploadCloud,
  X,
  ShieldCheck,
} from 'lucide-react';
import { moderationApi, policiesApi, extractErrorMessage } from '../services/api';

const SAMPLES = [
  {
    label: 'Constructive (Safe)',
    text: 'Thank you for sharing the architectural proposal. Let us schedule a design review tomorrow morning.',
  },
  {
    label: 'Mixed Multi-Sentence',
    text: 'I appreciate your effort on the draft. However, you are an absolute moron and nobody wants your stupid ideas here.',
  },
  {
    label: 'Threatening Language',
    text: 'If you touch my account again I will find you and destroy everything.',
  },
  {
    label: 'Code-Mixed (Hinglish)',
    text: 'Yaar yeh kya bakwas update hai, pura system slow kar diya bhai.',
  },
  {
    label: 'Indic Script (Telugu)',
    text: 'ఈ రోజు సమావేశం చాలా బాగుంది మరియు ఉపయోగకరంగా ఉంది.',
  },
];

const IMAGE_SAMPLES = [
  {
    label: 'Safe Team Card',
    filename: 'safe_team_card.png',
    bg: ['#0f2924', '#134e4a'],
    accent: '#2dd4bf',
    title: 'Q4 ARCHITECTURE REVIEW',
    body: 'Great collaboration today! Looking forward to shipping cleanly.',
    textColor: '#f0fdfa',
  },
  {
    label: 'Harassment Meme (OCR)',
    filename: 'harassment_meme.png',
    bg: ['#271219', '#4c0519'],
    accent: '#fb7185',
    title: 'CODE REVIEW COMMENT',
    body: 'You are completely incompetent and an absolute idiot!',
    textColor: '#ffe4e6',
  },
  {
    label: 'Threat Banner (OCR)',
    filename: 'threat_banner.png',
    bg: ['#1c1917', '#451a03'],
    accent: '#f59e0b',
    title: 'WARNING NOTICE',
    body: 'If you touch my account again I will destroy everything.',
    textColor: '#fef3c7',
  },
];

function createSampleImageFile(sample) {
  return new Promise((resolve) => {
    const canvas = document.createElement('canvas');
    canvas.width = 640;
    canvas.height = 340;
    const ctx = canvas.getContext('2d');
    const grad = ctx.createLinearGradient(0, 0, 640, 340);
    grad.addColorStop(0, sample.bg[0]);
    grad.addColorStop(1, sample.bg[1]);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 640, 340);

    ctx.strokeStyle = sample.accent;
    ctx.lineWidth = 4;
    ctx.strokeRect(20, 20, 600, 300);

    ctx.fillStyle = sample.accent;
    ctx.font = 'bold 18px sans-serif';
    ctx.fillText(sample.title, 44, 72);

    ctx.fillStyle = sample.textColor;
    ctx.font = 'bold 28px sans-serif';
    const words = sample.body.split(' ');
    let line = '';
    let y = 140;
    for (const w of words) {
      const test = line ? `${line} ${w}` : w;
      if (ctx.measureText(test).width > 540) {
        ctx.fillText(line, 44, y);
        line = w;
        y += 42;
      } else {
        line = test;
      }
    }
    if (line) ctx.fillText(line, 44, y);

    const dataUrl = canvas.toDataURL('image/png');
    canvas.toBlob((blob) => {
      const file = new File([blob], sample.filename, { type: 'image/png' });
      resolve({ file, dataUrl });
    }, 'image/png');
  });
}

export default function TextAnalysisPage() {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const initialMode = searchParams.get('mode') === 'image' ? 'image' : 'text';

  const [mode, setMode] = useState(initialMode);
  const [text, setText] = useState('');
  const [languageHint, setLanguageHint] = useState('auto');
  const [includeExplanation, setIncludeExplanation] = useState(true);

  const [imageFile, setImageFile] = useState(null);
  const [imagePreview, setImagePreview] = useState('');
  const [imageContext, setImageContext] = useState('');
  const [dragActive, setDragActive] = useState(false);
  const fileInputRef = useRef(null);

  const [policy, setPolicy] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    const paramMode = searchParams.get('mode') === 'image' ? 'image' : 'text';
    setMode(paramMode);
  }, [searchParams]);

  useEffect(() => {
    policiesApi
      .getActive()
      .then((res) => setPolicy(res.data))
      .catch(() => {});
  }, []);

  const switchMode = (nextMode) => {
    setMode(nextMode);
    setError('');
    setSearchParams(nextMode === 'image' ? { mode: 'image' } : {});
  };

  const handleSelectFile = (file) => {
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setError('Please select a valid image file (PNG, JPEG, WEBP, or GIF).');
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      setError('Image size must be 10 MB or less.');
      return;
    }
    setError('');
    setImageFile(file);
    const reader = new FileReader();
    reader.onload = (ev) => setImagePreview(String(ev.target?.result || ''));
    reader.readAsDataURL(file);
  };

  const clearImage = () => {
    setImageFile(null);
    setImagePreview('');
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const handleLoadSampleImage = async (sample) => {
    setError('');
    const { file, dataUrl } = await createSampleImageFile(sample);
    setImageFile(file);
    setImagePreview(dataUrl);
  };

  const handleAnalyzeText = async (e) => {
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

  const handleAnalyzeImage = async (e) => {
    e.preventDefault();
    if (!imageFile) {
      setError('Please upload an image to analyze.');
      return;
    }
    setLoading(true);
    setError('');
    try {
      const formData = new FormData();
      formData.append('file', imageFile);
      if (imageContext.trim()) {
        formData.append('context_text', imageContext.trim());
      }
      formData.append('include_explanation', String(includeExplanation));

      const res = await moderationApi.analyzeImage(formData);
      navigate(`/results/${res.data.id}`);
    } catch (err) {
      setError(extractErrorMessage(err, 'Image moderation analysis failed.'));
      setLoading(false);
    }
  };

  const sentenceCount = text.trim()
    ? text
        .trim()
        .split(/(?<=[.!?।॥])\s+|\n+/)
        .filter((s) => s.trim()).length
    : 0;

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-zinc-900">Moderation Studio</h1>
          <p className="text-sm text-zinc-500">
            Analyze text sentence-by-sentence or scan images with Vision AI, OCR, and risk boxes.
          </p>
        </div>

        {/* Mode Switcher */}
        <div className="inline-flex rounded-xl border border-[#D8D3C8] bg-white p-1 shadow-sm">
          <button
            type="button"
            onClick={() => switchMode('text')}
            className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 text-xs font-bold transition ${
              mode === 'text'
                ? 'bg-zinc-900 text-white'
                : 'text-zinc-600 hover:text-zinc-900'
            }`}
          >
            <ScanText className="h-4 w-4" /> Text Check
          </button>
          <button
            type="button"
            onClick={() => switchMode('image')}
            className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 text-xs font-bold transition ${
              mode === 'image'
                ? 'bg-teal-700 text-white'
                : 'text-zinc-600 hover:text-zinc-900'
            }`}
          >
            <ImagePlus className="h-4 w-4" /> Image & OCR Scan
          </button>
        </div>
      </div>

      {error && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">
          {error}
        </div>
      )}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {mode === 'text' ? (
          <form onSubmit={handleAnalyzeText} className="saas-card p-6 space-y-5 lg:col-span-8">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label className="text-sm font-bold text-zinc-900">Message or Document Text</label>
              <span className="rounded-full border border-[#E6E2DA] bg-[#FAF9F6] px-2.5 py-0.5 text-xs font-semibold text-zinc-600">
                {sentenceCount} {sentenceCount === 1 ? 'sentence' : 'sentences'} • {text.length} / 5000 chars
              </span>
            </div>

            <textarea
              rows={7}
              maxLength={5000}
              value={text}
              onChange={(e) => setText(e.target.value)}
              placeholder="Write or paste a message, user comment, or multi-sentence post to inspect..."
              className="input-field text-base leading-relaxed"
              required
            />

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-zinc-600">
                  <Globe2 className="h-3.5 w-3.5 text-teal-700" /> Language Mode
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
                <label className="flex w-full cursor-pointer items-center justify-between rounded-xl border border-[#D8D3C8] bg-[#FAF9F6] px-4 py-2.5">
                  <span className="flex items-center gap-2 text-sm font-semibold text-zinc-900">
                    <Sparkles className="h-4 w-4 text-teal-700" /> Sentence & Word XAI
                  </span>
                  <input
                    type="checkbox"
                    checked={includeExplanation}
                    onChange={(e) => setIncludeExplanation(e.target.checked)}
                    className="h-4 w-4 rounded accent-teal-700"
                  />
                </label>
              </div>
            </div>

            <div className="space-y-2">
              <p className="text-xs font-bold uppercase tracking-wider text-zinc-500">
                Try Sample Scenarios
              </p>
              <div className="flex flex-wrap gap-2">
                {SAMPLES.map((s) => (
                  <button
                    key={s.label}
                    type="button"
                    onClick={() => setText(s.text)}
                    className="rounded-lg border border-[#D8D3C8] bg-[#FAF9F6] px-3 py-1.5 text-xs font-semibold text-zinc-800 hover:border-teal-600 hover:bg-teal-50/60 transition"
                  >
                    {s.label}
                  </button>
                ))}
              </div>
            </div>

            <button type="submit" disabled={loading || !text.trim()} className="btn-primary w-full py-3">
              {loading ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" /> Evaluating Toxicity & Sentence XAI...
                </>
              ) : (
                <>
                  <ScanText className="h-4 w-4" /> Check & Explain Text
                </>
              )}
            </button>
          </form>
        ) : (
          <form onSubmit={handleAnalyzeImage} className="saas-card p-6 space-y-5 lg:col-span-8">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label className="text-sm font-bold text-zinc-900">Upload Image for Safety Scan</label>
              <span className="rounded-full border border-[#E6E2DA] bg-[#FAF9F6] px-2.5 py-0.5 text-xs font-semibold text-zinc-600">
                PNG, JPEG, WEBP, GIF • Max 10 MB
              </span>
            </div>

            {!imagePreview ? (
              <div
                onDragOver={(e) => {
                  e.preventDefault();
                  setDragActive(true);
                }}
                onDragLeave={() => setDragActive(false)}
                onDrop={(e) => {
                  e.preventDefault();
                  setDragActive(false);
                  if (e.dataTransfer.files?.[0]) handleSelectFile(e.dataTransfer.files[0]);
                }}
                onClick={() => fileInputRef.current?.click()}
                className={`cursor-pointer rounded-2xl border-2 border-dashed p-10 text-center transition ${
                  dragActive
                    ? 'border-teal-600 bg-teal-50/70'
                    : 'border-[#D8D3C8] bg-[#FAF9F6] hover:border-teal-600 hover:bg-teal-50/30'
                }`}
              >
                <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-teal-700 text-white shadow-sm">
                  <UploadCloud className="h-7 w-7" />
                </div>
                <p className="mt-4 text-sm font-bold text-zinc-900">
                  Drag & drop an image here, or click to choose a file
                </p>
                <p className="mt-1 text-xs text-zinc-500">
                  Checks NSFW, violence, hate symbols, harassment memes, and extracts text via OCR.
                </p>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/png,image/jpeg,image/webp,image/gif"
                  onChange={(e) => handleSelectFile(e.target.files?.[0])}
                  className="hidden"
                />
              </div>
            ) : (
              <div className="relative overflow-hidden rounded-2xl border border-[#E6E2DA] bg-zinc-950 p-3">
                <button
                  type="button"
                  onClick={clearImage}
                  className="absolute right-4 top-4 z-10 rounded-full bg-rose-600 p-1.5 text-white shadow hover:bg-rose-500"
                  title="Remove image"
                >
                  <X className="h-4 w-4" />
                </button>
                <img
                  src={imagePreview}
                  alt="Preview"
                  className="mx-auto max-h-72 rounded-xl object-contain"
                />
                <p className="mt-2 text-center text-xs text-stone-300">
                  {imageFile?.name} ({((imageFile?.size || 0) / 1024).toFixed(1)} KB)
                </p>
              </div>
            )}

            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-zinc-600">
                Optional Caption / Context Text
              </label>
              <input
                type="text"
                maxLength={1000}
                value={imageContext}
                onChange={(e) => setImageContext(e.target.value)}
                placeholder="Add optional post caption accompanying this image..."
                className="input-field mt-1.5"
              />
            </div>

            <label className="flex w-full cursor-pointer items-center justify-between rounded-xl border border-[#D8D3C8] bg-[#FAF9F6] px-4 py-2.5">
              <span className="flex items-center gap-2 text-sm font-semibold text-zinc-900">
                <Sparkles className="h-4 w-4 text-teal-700" /> Visual Region Boxes & OCR XAI
              </span>
              <input
                type="checkbox"
                checked={includeExplanation}
                onChange={(e) => setIncludeExplanation(e.target.checked)}
                className="h-4 w-4 rounded accent-teal-700"
              />
            </label>

            <div className="space-y-2">
              <p className="text-xs font-bold uppercase tracking-wider text-zinc-500">
                Generate Sample Test Images
              </p>
              <div className="flex flex-wrap gap-2">
                {IMAGE_SAMPLES.map((s) => (
                  <button
                    key={s.label}
                    type="button"
                    onClick={() => handleLoadSampleImage(s)}
                    className="rounded-lg border border-[#D8D3C8] bg-[#FAF9F6] px-3 py-1.5 text-xs font-semibold text-zinc-800 hover:border-teal-600 hover:bg-teal-50/60 transition"
                  >
                    {s.label}
                  </button>
                ))}
              </div>
            </div>

            <button type="submit" disabled={loading || !imageFile} className="btn-primary w-full py-3">
              {loading ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" /> Running Multimodal Vision & OCR Scan...
                </>
              ) : (
                <>
                  <ShieldCheck className="h-4 w-4" /> Analyze Image Content
                </>
              )}
            </button>
          </form>
        )}

        {/* Active Policy Sidebar */}
        <div className="saas-card p-6 space-y-4 lg:col-span-4">
          <div className="flex items-center gap-2">
            <Sliders className="h-4 w-4 text-teal-700" />
            <h2 className="text-sm font-bold text-zinc-900">Active Policy Rules</h2>
          </div>
          {policy ? (
            <div className="space-y-3">
              <div className="rounded-xl bg-[#142320] px-4 py-3 text-xs text-white">
                <p className="font-bold">{policy.name}</p>
                <p className="text-teal-300 mt-0.5">
                  Version v{policy.version} • Text & Image
                </p>
              </div>
              <div className="space-y-2 text-xs">
                {Object.entries(policy.thresholds || {}).map(([cat, cfg]) => (
                  <div
                    key={cat}
                    className="rounded-xl border border-[#E6E2DA] bg-[#FAF9F6] px-3 py-2.5"
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-bold capitalize text-zinc-900">
                        {cat.replace('_', ' ')}
                      </span>
                      <div className="flex items-center gap-1.5">
                        <span className="rounded bg-amber-100 px-1.5 py-0.5 font-bold text-amber-900">
                          Flag {(cfg.flag_threshold * 100).toFixed(0)}%
                        </span>
                        <span className="rounded bg-rose-100 px-1.5 py-0.5 font-bold text-rose-900">
                          Block {(cfg.block_threshold * 100).toFixed(0)}%
                        </span>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ) : (
            <p className="text-xs text-zinc-500">Loading active policy configuration...</p>
          )}
        </div>
      </div>
    </div>
  );
}
