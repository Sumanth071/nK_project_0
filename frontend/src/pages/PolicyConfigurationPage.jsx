import React, { useEffect, useState } from 'react';
import { Sliders, Save, Loader2, History } from 'lucide-react';
import { policiesApi, extractErrorMessage } from '../services/api';

const CATEGORIES = [
  { key: 'toxicity', label: 'Toxicity' },
  { key: 'severe_toxicity', label: 'Severe Toxicity' },
  { key: 'obscene', label: 'Obscene Content' },
  { key: 'threat', label: 'Threats' },
  { key: 'insult', label: 'Insults' },
  { key: 'identity_hate', label: 'Identity Hate' },
];

export default function PolicyConfigurationPage() {
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [thresholds, setThresholds] = useState(null);
  const [autoRewrite, setAutoRewrite] = useState(true);
  const [versions, setVersions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const loadPolicies = async () => {
    setLoading(true);
    try {
      const [activeRes, histRes] = await Promise.all([
        policiesApi.getActive(),
        policiesApi.listVersions(),
      ]);
      const p = activeRes.data;
      setName(p.name);
      setDescription(p.description || '');
      setThresholds(p.thresholds);
      setAutoRewrite(p.auto_rewrite_suggestion);
      setVersions(histRes.data);
    } catch (err) {
      setError(extractErrorMessage(err, 'Failed to load policy settings.'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadPolicies();
  }, []);

  const updateCategoryThreshold = (cat, field, rawVal) => {
    const val = Math.round(Number(rawVal) * 100) / 100;
    setThresholds((prev) => ({
      ...prev,
      [cat]: {
        ...prev[cat],
        [field]: val,
      },
    }));
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setError('');
    setSuccess('');

    for (const { key, label } of CATEGORIES) {
      const t = thresholds[key];
      if (t.flag_threshold >= t.block_threshold) {
        setError(`${label}: Flag threshold must be strictly lower than Block threshold.`);
        return;
      }
    }

    setSaving(true);
    try {
      const res = await policiesApi.updateActive({
        name,
        description,
        thresholds,
        auto_rewrite_suggestion: autoRewrite,
      });
      setSuccess(`Saved Policy v${res.data.version} as the active centralized rule set.`);
      const histRes = await policiesApi.listVersions();
      setVersions(histRes.data);
    } catch (err) {
      setError(extractErrorMessage(err, 'Failed to save policy configuration.'));
    } finally {
      setSaving(false);
    }
  };

  if (loading || !thresholds) {
    return (
      <div className="flex h-64 items-center justify-center gap-2 text-zinc-500">
        <Loader2 className="h-5 w-5 animate-spin text-teal-700" /> Loading Policy Rules...
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold text-zinc-900">Policy Rules Engine</h1>
        <p className="text-sm text-zinc-500">
          Set per-category thresholds for Approved, Flagged (human review), and Blocked verdicts
          across text and images.
        </p>
      </div>

      {error && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
          {error}
        </div>
      )}
      {success && (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
          {success}
        </div>
      )}

      <form onSubmit={handleSave} className="saas-card p-6 space-y-6">
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-zinc-600">
              Policy Name
            </label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="input-field mt-1.5"
              required
            />
          </div>
          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-zinc-600">
              Policy Description
            </label>
            <input
              type="text"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="input-field mt-1.5"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {CATEGORIES.map(({ key, label }) => {
            const cfg = thresholds[key];
            return (
              <div
                key={key}
                className="rounded-2xl border border-[#E6E2DA] bg-[#FAF9F6] p-4 space-y-3"
              >
                <div className="flex items-center justify-between">
                  <span className="text-sm font-bold text-zinc-900 flex items-center gap-2">
                    <Sliders className="h-3.5 w-3.5 text-teal-700" /> {label}
                  </span>
                  <span className="rounded-full bg-emerald-50 border border-emerald-200 px-2.5 py-0.5 text-xs font-semibold text-emerald-800">
                    Approve &lt; {(cfg.flag_threshold * 100).toFixed(0)}%
                  </span>
                </div>

                <div>
                  <div className="flex justify-between text-xs">
                    <span className="font-medium text-amber-900">Flag for Review Threshold</span>
                    <span className="font-bold text-zinc-900">
                      {(cfg.flag_threshold * 100).toFixed(0)}%
                    </span>
                  </div>
                  <input
                    type="range"
                    min="0.05"
                    max="0.90"
                    step="0.05"
                    value={cfg.flag_threshold}
                    onChange={(e) => updateCategoryThreshold(key, 'flag_threshold', e.target.value)}
                    className="mt-1 w-full accent-amber-600"
                  />
                </div>

                <div>
                  <div className="flex justify-between text-xs">
                    <span className="font-medium text-rose-900">Auto-Block Threshold</span>
                    <span className="font-bold text-zinc-900">
                      {(cfg.block_threshold * 100).toFixed(0)}%
                    </span>
                  </div>
                  <input
                    type="range"
                    min="0.10"
                    max="0.95"
                    step="0.05"
                    value={cfg.block_threshold}
                    onChange={(e) => updateCategoryThreshold(key, 'block_threshold', e.target.value)}
                    className="mt-1 w-full accent-rose-600"
                  />
                </div>
              </div>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-4 border-t border-[#E6E2DA] pt-4">
          <label className="flex items-center gap-2.5 text-sm font-medium text-zinc-700 cursor-pointer">
            <input
              type="checkbox"
              checked={autoRewrite}
              onChange={(e) => setAutoRewrite(e.target.checked)}
              className="h-4 w-4 rounded accent-teal-700"
            />
            Prompt respectful AI rewrite suggestions for flagged content
          </label>

          <button type="submit" disabled={saving} className="btn-primary">
            {saving ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" /> Publishing Policy...
              </>
            ) : (
              <>
                <Save className="h-4 w-4" /> Publish New Policy Version
              </>
            )}
          </button>
        </div>
      </form>

      {/* Policy Version History */}
      <div className="saas-card overflow-hidden">
        <div className="flex items-center gap-2 border-b border-[#E6E2DA] bg-[#FAF9F6] px-6 py-4">
          <History className="h-4 w-4 text-teal-700" />
          <h2 className="text-base font-bold text-zinc-900">Policy Version History</h2>
        </div>
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-[#E6E2DA] text-sm">
            <thead className="bg-[#FAF9F6] text-left text-xs font-bold uppercase tracking-wider text-zinc-500">
              <tr>
                <th className="px-6 py-3">Version</th>
                <th className="px-6 py-3">Policy Name</th>
                <th className="px-6 py-3">Status</th>
                <th className="px-6 py-3">Updated By</th>
                <th className="px-6 py-3">Updated At</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-100 bg-white">
              {versions.map((v) => (
                <tr key={v.id} className="hover:bg-[#FAF9F6]">
                  <td className="px-6 py-3 font-bold text-zinc-900">v{v.version}</td>
                  <td className="px-6 py-3 font-medium text-zinc-800">{v.name}</td>
                  <td className="px-6 py-3">
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                        v.is_active
                          ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                          : 'bg-stone-100 text-zinc-600'
                      }`}
                    >
                      {v.is_active ? 'Active' : 'Archived'}
                    </span>
                  </td>
                  <td className="px-6 py-3 text-xs text-zinc-600">{v.updated_by || 'system'}</td>
                  <td className="px-6 py-3 text-xs text-zinc-500">
                    {new Date(v.updated_at).toLocaleString()}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
