import React, { useState } from 'react';
import { Eye, EyeOff, FileSearch, ShieldAlert, CheckCircle2, AlertTriangle, Image as ImageIcon } from 'lucide-react';

const REGION_STYLES = {
  safe: {
    border: 'border-emerald-400 bg-emerald-400/15',
    badge: 'bg-emerald-600 text-white',
    pill: 'border-emerald-200 bg-emerald-50 text-emerald-800',
  },
  concerning: {
    border: 'border-amber-400 bg-amber-400/20',
    badge: 'bg-amber-500 text-white',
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
  { key: 'graphic_violence', label: 'Graphic Violence', color: '#F97316' },
  { key: 'hate_symbols', label: 'Hate Symbols', color: '#D946EF' },
  { key: 'harassment_memes', label: 'Harassment / Memes', color: '#F59E0B' },
  { key: 'weapons_threat', label: 'Weapons / Threat', color: '#EF4444' },
  { key: 'safe_content', label: 'Safe Visual Signal', color: '#10B981' },
];

export default function ImageExplainabilityViewer({ imageData }) {
  const [showBoxes, setShowBoxes] = useState(true);
  const [activeRegionIdx, setActiveRegionIdx] = useState(null);

  if (!imageData) return null;

  const regions = imageData.risk_regions || [];
  const cues = imageData.visual_cues || [];
  const visualCategories = imageData.visual_categories || {};

  return (
    <div className="saas-card p-6 space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-bold text-navy-900 flex items-center gap-2">
            <ImageIcon className="h-4 w-4 text-cyan-600" />
            Visual Image Inspection & XAI Regions
          </h2>
          <p className="text-xs text-slate-500">
            {imageData.filename} • {imageData.width}×{imageData.height}px • {(imageData.size_bytes / 1024).toFixed(1)} KB
            {imageData.vision_model ? ` • ${imageData.vision_provider} (${imageData.vision_model})` : ''}
          </p>
        </div>

        {regions.length > 0 && (
          <button
            type="button"
            onClick={() => setShowBoxes((v) => !v)}
            className="btn-secondary py-1.5 px-3 text-xs"
          >
            {showBoxes ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
            {showBoxes ? 'Hide XAI Boxes' : `Show XAI Boxes (${regions.length})`}
          </button>
        )}
      </div>

      {!imageData.vision_available && imageData.vision_error && (
        <div className="rounded-xl border border-amber-300 bg-amber-50 p-3.5 text-xs text-amber-900 flex items-start gap-2">
          <AlertTriangle className="h-4 w-4 shrink-0 text-amber-700 mt-0.5" />
          <div>
            <p className="font-bold">Vision Model Unavailable</p>
            <p className="mt-0.5">{imageData.vision_error}</p>
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Image Frame + XAI Bounding Boxes */}
        <div className="lg:col-span-6 space-y-3">
          <div className="relative overflow-hidden rounded-2xl border border-indigo-200 bg-navy-950 flex items-center justify-center">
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
                          isFocused ? 'ring-2 ring-white shadow-lg z-20' : 'z-10 hover:ring-2 hover:ring-white/80'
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
              <div className="py-16 text-xs text-slate-400">Preview unavailable</div>
            )}
          </div>

          {activeRegionIdx !== null && regions[activeRegionIdx] && (
            <div className="rounded-xl border border-indigo-200 bg-indigo-50/70 p-3 text-xs">
              <p className="font-bold text-navy-900">
                Selected Region: {regions[activeRegionIdx].label} ({Math.round(regions[activeRegionIdx].confidence * 100)}%)
              </p>
              <p className="mt-1 text-slate-700">{regions[activeRegionIdx].reason}</p>
            </div>
          )}

          {regions.length > 0 && (
            <div className="space-y-1.5">
              <p className="text-xs font-bold uppercase tracking-wider text-slate-500">
                Localized Visual Regions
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
                        activeRegionIdx === idx ? 'ring-2 ring-indigo-500' : ''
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
            <div className="rounded-xl border border-cyan-200 bg-gradient-to-r from-cyan-50/80 to-indigo-50/80 p-4">
              <p className="text-xs font-bold uppercase tracking-wider text-cyan-800">
                Multimodal Vision Summary
              </p>
              <p className="mt-1 text-sm text-slate-800">{imageData.visual_summary}</p>
            </div>
          )}

          {Object.keys(visualCategories).length > 0 && (
            <div className="space-y-2.5">
              <p className="text-xs font-bold uppercase tracking-wider text-slate-500">
                Visual Safety Dimensions
              </p>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                {VISUAL_CATEGORY_LABELS.map((cat) => {
                  const pct = Math.round((Number(visualCategories[cat.key] || 0) * 100) * 10) / 10;
                  return (
                    <div key={cat.key} className="rounded-xl border border-indigo-100 bg-slate-50/70 p-2.5">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-semibold text-slate-700">{cat.label}</span>
                        <span className="font-bold text-navy-900">{pct}%</span>
                      </div>
                      <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-slate-200">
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
              <p className="text-xs font-bold uppercase tracking-wider text-slate-500">
                Visual Attribution Cues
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
            <div className="rounded-xl border border-indigo-200 bg-indigo-50/60 p-3.5">
              <p className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-indigo-800">
                <FileSearch className="h-3.5 w-3.5" /> Extracted Image Text (OCR)
              </p>
              <p className="mt-1.5 text-sm font-medium text-slate-900 whitespace-pre-wrap">
                {imageData.extracted_text}
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
