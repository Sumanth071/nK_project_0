import React, { useState } from 'react';
import {
  Eye,
  EyeOff,
  FileSearch,
  ShieldAlert,
  CheckCircle2,
  AlertTriangle,
  Image as ImageIcon,
  Copy,
  Check,
} from 'lucide-react';

const REGION_STYLES = {
  safe: {
    border: 'border-emerald-400 bg-emerald-400/15',
    badge: 'bg-emerald-600 text-white',
    pill: 'border-emerald-200 bg-emerald-50 text-emerald-800',
  },
  concerning: {
    border: 'border-amber-400 bg-amber-400/20',
    badge: 'bg-amber-600 text-white',
    pill: 'border-amber-300 bg-amber-50 text-amber-900',
  },
  harmful: {
    border: 'border-rose-500 bg-rose-500/25',
    badge: 'bg-rose-600 text-white',
    pill: 'border-rose-300 bg-rose-50 text-rose-900',
  },
};

const VISUAL_CATEGORY_LABELS = [
  { key: 'nsfw_adult', label: 'NSFW / Adult', color: '#E11D48' },
  { key: 'graphic_violence', label: 'Graphic Violence', color: '#EA580C' },
  { key: 'hate_symbols', label: 'Hate Symbols', color: '#BE185D' },
  { key: 'harassment_memes', label: 'Harassment / Memes', color: '#D97706' },
  { key: 'weapons_threat', label: 'Weapons / Threat', color: '#DC2626' },
  { key: 'safe_content', label: 'Safe Visual Signal', color: '#059669' },
];

export default function ImageExplainabilityViewer({ imageData }) {
  const [showBoxes, setShowBoxes] = useState(true);
  const [activeRegionIdx, setActiveRegionIdx] = useState(null);
  const [copiedOcr, setCopiedOcr] = useState(false);

  if (!imageData) return null;

  const regions = imageData.risk_regions || [];
  const cues = imageData.visual_cues || [];
  const visualCategories = imageData.visual_categories || {};

  const copyOcr = () => {
    if (!imageData.extracted_text) return;
    navigator.clipboard.writeText(imageData.extracted_text);
    setCopiedOcr(true);
    setTimeout(() => setCopiedOcr(false), 1600);
  };

  return (
    <div className="saas-card p-6 space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-bold text-zinc-900 flex items-center gap-2">
            <ImageIcon className="h-4 w-4 text-teal-700" />
            Visual Safety Inspection & Highlighted Regions
          </h2>
          <p className="text-xs text-zinc-500">
            {imageData.filename} • {imageData.width}×{imageData.height}px •{' '}
            {(imageData.size_bytes / 1024).toFixed(1)} KB
            {imageData.vision_model
              ? ` • ${imageData.vision_provider} (${imageData.vision_model})`
              : ''}
          </p>
        </div>

        {regions.length > 0 && (
          <button
            type="button"
            onClick={() => setShowBoxes((v) => !v)}
            className="btn-secondary py-1.5 px-3 text-xs"
          >
            {showBoxes ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
            {showBoxes ? 'Hide Region Boxes' : `Show Region Boxes (${regions.length})`}
          </button>
        )}
      </div>

      {!imageData.vision_available && imageData.vision_error && (
        <div className="rounded-xl border border-amber-300 bg-amber-50 p-3.5 text-xs text-amber-950 flex items-start gap-2.5">
          <AlertTriangle className="h-4 w-4 shrink-0 text-amber-700 mt-0.5" />
          <div>
            <p className="font-bold">Cloud Vision Model Unavailable</p>
            <p className="mt-0.5 text-amber-900">{imageData.vision_error}</p>
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Image Frame + Bounding Boxes */}
        <div className="lg:col-span-6 space-y-3">
          <div className="relative overflow-hidden rounded-2xl border border-[#E6E2DA] bg-zinc-950 flex items-center justify-center">
            {imageData.thumbnail_base64 ? (
              <div className="relative inline-block w-full">
                <img
                  src={imageData.thumbnail_base64}
                  alt={imageData.filename}
                  className="block w-full h-auto max-h-[420px] object-contain mx-auto"
                />
                {showBoxes &&
                  regions.map((reg, idx) => {
                    const [ymin, xmin, ymax, xmax] = reg.box_2d || [0, 0, 0, 0];
                    const style = REGION_STYLES[reg.indicator] || REGION_STYLES.safe;
                    const isFocused = activeRegionIdx === idx;
                    return (
                      <button
                        key={`${reg.label}-${idx}`}
                        type="button"
                        onClick={() => setActiveRegionIdx(isFocused ? null : idx)}
                        style={{
                          top: `${ymin / 10}%`,
                          left: `${xmin / 10}%`,
                          height: `${Math.max(4, (ymax - ymin) / 10)}%`,
                          width: `${Math.max(4, (xmax - xmin) / 10)}%`,
                        }}
                        title={`${reg.label} (${Math.round(reg.confidence * 100)}%): ${reg.reason}`}
                        className={`absolute rounded-lg border-2 transition-all ${style.border} ${
                          isFocused
                            ? 'ring-2 ring-white shadow-lg z-20'
                            : 'z-10 hover:ring-2 hover:ring-white/80'
                        }`}
                      >
                        <span
                          className={`absolute -top-5 left-0 whitespace-nowrap rounded px-1.5 py-0.5 text-[10px] font-bold shadow ${style.badge}`}
                        >
                          {reg.label} {Math.round(reg.confidence * 100)}%
                        </span>
                      </button>
                    );
                  })}
              </div>
            ) : (
              <div className="py-16 text-xs text-zinc-400">Preview unavailable</div>
            )}
          </div>

          {activeRegionIdx !== null && regions[activeRegionIdx] && (
            <div className="rounded-xl border border-teal-200 bg-[#F0FDFA] p-3 text-xs">
              <p className="font-bold text-zinc-900">
                {regions[activeRegionIdx].label} ({Math.round(regions[activeRegionIdx].confidence * 100)}%)
              </p>
              <p className="mt-1 text-zinc-700">{regions[activeRegionIdx].reason}</p>
            </div>
          )}

          {regions.length > 0 && (
            <div className="space-y-1.5">
              <p className="text-xs font-bold uppercase tracking-wider text-zinc-500">
                Detected Image Regions
              </p>
              <div className="flex flex-wrap gap-2">
                {regions.map((reg, idx) => {
                  const st = REGION_STYLES[reg.indicator] || REGION_STYLES.safe;
                  return (
                    <button
                      key={`pill-${idx}`}
                      type="button"
                      onClick={() => setActiveRegionIdx(activeRegionIdx === idx ? null : idx)}
                      className={`rounded-lg border px-2.5 py-1 text-xs font-semibold transition ${st.pill} ${
                        activeRegionIdx === idx ? 'ring-2 ring-teal-600' : ''
                      }`}
                    >
                      {reg.label} ({Math.round(reg.confidence * 100)}%)
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        {/* Visual Categories, Cues & OCR */}
        <div className="lg:col-span-6 space-y-4">
          {imageData.visual_summary && (
            <div className="rounded-2xl border border-teal-200 bg-[#F0FDFA] p-4">
              <p className="text-xs font-bold uppercase tracking-wider text-teal-800">
                What the Vision AI Sees
              </p>
              <p className="mt-1 text-sm leading-relaxed text-zinc-900">
                {imageData.visual_summary}
              </p>
            </div>
          )}

          {Object.keys(visualCategories).length > 0 && (
            <div className="space-y-2.5">
              <p className="text-xs font-bold uppercase tracking-wider text-zinc-500">
                Visual Safety Categories
              </p>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                {VISUAL_CATEGORY_LABELS.map((cat) => {
                  const pct = Math.round(Number(visualCategories[cat.key] || 0) * 100 * 10) / 10;
                  return (
                    <div
                      key={cat.key}
                      className="rounded-xl border border-[#E6E2DA] bg-[#FAF9F6] p-2.5"
                    >
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-semibold text-zinc-700">{cat.label}</span>
                        <span className="font-bold text-zinc-900">{pct}%</span>
                      </div>
                      <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-stone-200">
                        <div
                          className="h-full rounded-full"
                          style={{ width: `${Math.min(100, pct)}%`, backgroundColor: cat.color }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {cues.length > 0 && (
            <div className="space-y-2">
              <p className="text-xs font-bold uppercase tracking-wider text-zinc-500">
                Visual Signals Found
              </p>
              <div className="space-y-2">
                {cues.map((cue, idx) => {
                  const Icon =
                    cue.indicator === 'harmful'
                      ? ShieldAlert
                      : cue.indicator === 'concerning'
                        ? AlertTriangle
                        : CheckCircle2;
                  const boxStyle =
                    cue.indicator === 'harmful'
                      ? 'border-rose-200 bg-rose-50/70 text-rose-900'
                      : cue.indicator === 'concerning'
                        ? 'border-amber-200 bg-amber-50/70 text-amber-900'
                        : 'border-emerald-200 bg-emerald-50/70 text-emerald-900';
                  return (
                    <div key={idx} className={`rounded-xl border p-3 text-xs ${boxStyle}`}>
                      <div className="flex items-center justify-between font-bold">
                        <span className="inline-flex items-center gap-1.5">
                          <Icon className="h-3.5 w-3.5" /> {cue.label}
                        </span>
                        <span>{Math.round((cue.score || 0) * 100)}%</span>
                      </div>
                      {cue.detail && <p className="mt-1 opacity-90">{cue.detail}</p>}
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {imageData.extracted_text && (
            <div className="rounded-xl border border-[#E6E2DA] bg-[#FAF9F6] p-3.5">
              <div className="flex items-center justify-between">
                <p className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-zinc-700">
                  <FileSearch className="h-3.5 w-3.5 text-teal-700" /> Text Read Inside Image (OCR)
                </p>
                <button
                  type="button"
                  onClick={copyOcr}
                  className="inline-flex items-center gap-1 rounded-lg border border-[#D8D3C8] bg-white px-2 py-0.5 text-[11px] font-semibold text-zinc-700 hover:bg-stone-100"
                >
                  {copiedOcr ? <Check className="h-3 w-3 text-emerald-600" /> : <Copy className="h-3 w-3" />}
                  {copiedOcr ? 'Copied' : 'Copy'}
                </button>
              </div>
              <p className="mt-2 text-sm font-medium text-zinc-900 whitespace-pre-wrap">
                {imageData.extracted_text}
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
