import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Users,
  UserCheck,
  Activity,
  Clock,
  Target,
  Cpu,
  Sliders,
  BarChart3,
  Loader2,
  KeyRound,
  FlaskConical,
  CheckCircle2,
  AlertTriangle,
  Save,
  Database,
} from 'lucide-react';
import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  CartesianGrid,
} from 'recharts';
import StatCard from '../components/StatCard';
import { adminApi, extractErrorMessage } from '../services/api';

export default function AdminDashboardPage() {
  const [data, setData] = useState(null);
  const [aiSettings, setAiSettings] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // Live API Key Config & Tester state
  const [showKeyForm, setShowKeyForm] = useState(false);
  const [provider, setProvider] = useState('gemini');
  const [geminiModel, setGeminiModel] = useState('gemini-2.5-flash');
  const [geminiKeyInput, setGeminiKeyInput] = useState('');
  const [openaiModel, setOpenaiModel] = useState('gpt-4o-mini');
  const [openaiKeyInput, setOpenaiKeyInput] = useState('');
  const [savingKey, setSavingKey] = useState(false);
  const [keyMsg, setKeyMsg] = useState('');
  const [keyErr, setKeyErr] = useState('');

  const [testingApis, setTestingApis] = useState(false);
  const [testResult, setTestResult] = useState(null);
  const [seedingDemo, setSeedingDemo] = useState(false);
  const [seedMsg, setSeedMsg] = useState('');

  const loadAll = async () => {
    try {
      const [analyticsRes, settingsRes] = await Promise.all([
        adminApi.analytics(),
        adminApi.getAiSettings(),
      ]);
      setData(analyticsRes.data);
      const cfg = settingsRes.data;
      setAiSettings(cfg);
      setProvider(cfg.llm_provider || 'gemini');
      setGeminiModel(cfg.gemini_model || 'gemini-2.5-flash');
      setOpenaiModel(cfg.openai_model || 'gpt-4o-mini');
    } catch (err) {
      setError(extractErrorMessage(err, 'Failed to load admin dashboard.'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAll();
  }, []);

  const handleSaveAiSettings = async (e) => {
    e.preventDefault();
    setSavingKey(true);
    setKeyMsg('');
    setKeyErr('');
    try {
      const payload = {
        llm_provider: provider,
        gemini_model: geminiModel,
        openai_model: openaiModel,
      };
      if (geminiKeyInput.trim()) payload.gemini_api_key = geminiKeyInput.trim();
      if (openaiKeyInput.trim()) payload.openai_api_key = openaiKeyInput.trim();

      const res = await adminApi.updateAiSettings(payload);
      setAiSettings(res.data);
      setGeminiKeyInput('');
      setOpenaiKeyInput('');
      setKeyMsg('Saved AI configuration to backend/.env and reloaded live services.');
      // Refresh analytics health
      const aRes = await adminApi.analytics();
      setData(aRes.data);
    } catch (err) {
      setKeyErr(extractErrorMessage(err, 'Failed to update AI settings.'));
    } finally {
      setSavingKey(false);
    }
  };

  const handleTestConnections = async () => {
    setTestingApis(true);
    setTestResult(null);
    setKeyErr('');
    try {
      const res = await adminApi.testAiConnections();
      setTestResult(res.data);
    } catch (err) {
      setKeyErr(extractErrorMessage(err, 'Live AI connection test failed.'));
    } finally {
      setTestingApis(false);
    }
  };

  const handleSeedDemo = async () => {
    setSeedingDemo(true);
    setSeedMsg('');
    setError('');
    try {
      const res = await adminApi.seedDemo();
      setSeedMsg(
        `Seeded ${res.data.seeded_count} live moderation records${res.data.image_seeded ? ' (including image OCR + XAI)' : ''}.`
      );
      await loadAll();
    } catch (err) {
      setError(extractErrorMessage(err, 'Failed to seed demo records.'));
    } finally {
      setSeedingDemo(false);
    }
  };

  if (loading) {
    return (
      <div className="flex h-64 items-center justify-center gap-2 text-zinc-500">
        <Loader2 className="h-5 w-5 animate-spin text-teal-700" /> Loading Admin Control Plane...
      </div>
    );
  }

  const s = data?.summary || {};
  const ai = data?.ai_health || {};

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-zinc-900">Admin Control Plane</h1>
          <p className="text-sm text-zinc-500">
            Platform moderation telemetry, live GenAI & Vision diagnostics, and policy shortcuts.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={handleSeedDemo}
            disabled={seedingDemo}
            className="btn-secondary"
          >
            {seedingDemo ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin text-teal-700" /> Seeding...
              </>
            ) : (
              <>
                <Database className="h-4 w-4 text-teal-700" /> Seed Demo Data
              </>
            )}
          </button>
          <Link to="/admin/policies" className="btn-secondary">
            <Sliders className="h-4 w-4 text-teal-700" /> Policy Rules
          </Link>
          <Link to="/admin/analytics" className="btn-primary">
            <BarChart3 className="h-4 w-4" /> Analytics & Audit
          </Link>
        </div>
      </div>

      {seedMsg && (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
          {seedMsg}
        </div>
      )}

      {error && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
          {error}
        </div>
      )}

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-5">
        <StatCard title="Total Users" value={s.total_users ?? 0} icon={Users} accent="navy" />
        <StatCard title="Moderators" value={s.total_moderators ?? 0} icon={UserCheck} accent="brand" />
        <StatCard
          title="Analyzed Items"
          value={s.total_analyzed ?? 0}
          subtitle={`${s.text_analyzed ?? 0} text • ${s.image_analyzed ?? 0} image`}
          icon={Activity}
          accent="emerald"
        />
        <StatCard
          title="Pending Reviews"
          value={s.pending_reviews ?? 0}
          icon={Clock}
          accent="amber"
        />
        <StatCard
          title="AI Agreement"
          value={
            s.model_agreement_rate !== null && s.model_agreement_rate !== undefined
              ? `${s.model_agreement_rate}%`
              : 'N/A'
          }
          subtitle={`${s.human_reviews_count ?? 0} human reviews`}
          icon={Target}
          accent="cyan"
        />
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="saas-card p-6 lg:col-span-7">
          <div className="mb-4">
            <h2 className="text-base font-bold text-zinc-900">14-Day Moderation Volume</h2>
            <p className="text-xs text-zinc-500">Approved vs Flagged vs Blocked daily trend</p>
          </div>
          <div className="h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={data?.daily_series || []}>
                <defs>
                  <linearGradient id="gradApproved" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#059669" stopOpacity={0.35} />
                    <stop offset="95%" stopColor="#059669" stopOpacity={0.03} />
                  </linearGradient>
                  <linearGradient id="gradFlagged" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#D97706" stopOpacity={0.35} />
                    <stop offset="95%" stopColor="#D97706" stopOpacity={0.03} />
                  </linearGradient>
                  <linearGradient id="gradBlocked" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#E11D48" stopOpacity={0.35} />
                    <stop offset="95%" stopColor="#E11D48" stopOpacity={0.03} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#E6E2DA" />
                <XAxis dataKey="date" tick={{ fontSize: 11, fill: '#71717A' }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#71717A' }} />
                <Tooltip contentStyle={{ borderRadius: '12px', border: '1px solid #E6E2DA' }} />
                <Area type="monotone" dataKey="approved" stackId="1" stroke="#059669" fill="url(#gradApproved)" />
                <Area type="monotone" dataKey="flagged" stackId="1" stroke="#D97706" fill="url(#gradFlagged)" />
                <Area type="monotone" dataKey="blocked" stackId="1" stroke="#E11D48" fill="url(#gradBlocked)" />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* AI Service Health & Live Diagnostics */}
        <div className="saas-card p-6 space-y-4 lg:col-span-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Cpu className="h-4 w-4 text-teal-700" />
              <h2 className="text-base font-bold text-zinc-900">AI & GenAI Diagnostics</h2>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleTestConnections}
                disabled={testingApis}
                className="btn-secondary py-1.5 px-3 text-xs"
              >
                {testingApis ? (
                  <>
                    <Loader2 className="h-3.5 w-3.5 animate-spin" /> Testing...
                  </>
                ) : (
                  <>
                    <FlaskConical className="h-3.5 w-3.5 text-teal-700" /> Test Live APIs
                  </>
                )}
              </button>
              <button
                type="button"
                onClick={() => setShowKeyForm((v) => !v)}
                className="btn-primary py-1.5 px-3 text-xs"
              >
                <KeyRound className="h-3.5 w-3.5" /> {showKeyForm ? 'Close' : 'API Key'}
              </button>
            </div>
          </div>

          <div className="space-y-2.5 text-xs">
            <div className="flex items-center justify-between rounded-xl border border-[#E6E2DA] bg-[#FAF9F6] p-3">
              <div>
                <p className="font-bold text-zinc-900">Detoxify Toxicity Model</p>
                <p className="text-zinc-500">{ai.detoxify_model}</p>
              </div>
              <span
                className={`rounded-full px-2.5 py-0.5 font-bold ${
                  ai.detoxify_loaded ? 'bg-emerald-100 text-emerald-800' : 'bg-rose-100 text-rose-800'
                }`}
              >
                {ai.detoxify_loaded ? 'Online' : 'Offline'}
              </span>
            </div>

            <div className="flex items-center justify-between rounded-xl border border-[#E6E2DA] bg-[#FAF9F6] p-3">
              <div>
                <p className="font-bold text-zinc-900">Sentence & Captum XAI</p>
                <p className="text-zinc-500">{ai.explainability_method} + causal LOO</p>
              </div>
              <span className="rounded-full bg-teal-100 px-2.5 py-0.5 font-bold text-teal-800">
                {ai.explainability_enabled ? 'Enabled' : 'Disabled'}
              </span>
            </div>

            <div className="flex items-center justify-between rounded-xl border border-[#E6E2DA] bg-[#FAF9F6] p-3">
              <div>
                <p className="font-bold text-zinc-900">GenAI Rewrite & Vision AI</p>
                <p className="text-zinc-500">
                  {aiSettings?.llm_provider || ai.llm_provider} •{' '}
                  {aiSettings?.llm_provider === 'openai'
                    ? aiSettings?.openai_key_preview || 'no key'
                    : aiSettings?.gemini_key_preview || 'no key'}
                </p>
              </div>
              <span
                className={`rounded-full px-2.5 py-0.5 font-bold ${
                  ai.llm_configured ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-900'
                }`}
              >
                {ai.llm_configured ? 'Key Set' : 'Key Missing'}
              </span>
            </div>
          </div>

          {testResult && (
            <div className="rounded-xl border border-[#E6E2DA] bg-[#FAF9F6] p-3.5 text-xs space-y-2">
              <p className="font-bold uppercase tracking-wider text-zinc-500">Live Probe Results</p>
              <div className="flex items-start gap-2">
                {testResult.rewrite_ok ? (
                  <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0 mt-0.5" />
                ) : (
                  <AlertTriangle className="h-4 w-4 text-rose-600 shrink-0 mt-0.5" />
                )}
                <div>
                  <p className="font-bold text-zinc-900">
                    Rewrite GenAI: {testResult.rewrite_ok ? 'Working' : 'Failed'} (
                    {testResult.rewrite_model || testResult.rewrite_provider})
                  </p>
                  <p className="text-zinc-600 mt-0.5">
                    {testResult.rewrite_ok
                      ? `Sample: “${testResult.rewrite_sample}”`
                      : testResult.rewrite_error}
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-2">
                {testResult.vision_ok ? (
                  <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0 mt-0.5" />
                ) : (
                  <AlertTriangle className="h-4 w-4 text-rose-600 shrink-0 mt-0.5" />
                )}
                <div>
                  <p className="font-bold text-zinc-900">
                    Image Vision AI: {testResult.vision_ok ? 'Working' : 'Failed'} (
                    {testResult.vision_model || testResult.vision_provider})
                  </p>
                  <p className="text-zinc-600 mt-0.5">
                    {testResult.vision_ok ? testResult.vision_summary : testResult.vision_error}
                  </p>
                </div>
              </div>
            </div>
          )}

          {keyErr && (
            <div className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-800">
              {keyErr}
            </div>
          )}
          {keyMsg && (
            <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs text-emerald-800">
              {keyMsg}
            </div>
          )}

          {showKeyForm && (
            <form
              onSubmit={handleSaveAiSettings}
              className="rounded-xl border border-[#D8D3C8] bg-[#FAF9F6] p-4 space-y-3 text-xs"
            >
              <div>
                <label className="block font-bold text-zinc-700">Provider</label>
                <select
                  value={provider}
                  onChange={(e) => setProvider(e.target.value)}
                  className="input-field mt-1 py-1.5 text-xs"
                >
                  <option value="gemini">Google Gemini</option>
                  <option value="openai">OpenAI</option>
                  <option value="none">Disabled</option>
                </select>
              </div>

              {provider === 'gemini' && (
                <>
                  <div>
                    <label className="block font-bold text-zinc-700">Gemini Model</label>
                    <input
                      type="text"
                      value={geminiModel}
                      onChange={(e) => setGeminiModel(e.target.value)}
                      className="input-field mt-1 py-1.5 text-xs"
                      placeholder="gemini-2.5-flash"
                    />
                  </div>
                  <div>
                    <label className="block font-bold text-zinc-700">
                      New Gemini API Key (leave blank to keep current)
                    </label>
                    <input
                      type="password"
                      value={geminiKeyInput}
                      onChange={(e) => setGeminiKeyInput(e.target.value)}
                      className="input-field mt-1 py-1.5 text-xs"
                      placeholder={aiSettings?.gemini_key_preview || 'AIza...'}
                    />
                  </div>
                </>
              )}

              {provider === 'openai' && (
                <>
                  <div>
                    <label className="block font-bold text-zinc-700">OpenAI Model</label>
                    <input
                      type="text"
                      value={openaiModel}
                      onChange={(e) => setOpenaiModel(e.target.value)}
                      className="input-field mt-1 py-1.5 text-xs"
                      placeholder="gpt-4o-mini"
                    />
                  </div>
                  <div>
                    <label className="block font-bold text-zinc-700">
                      New OpenAI API Key (leave blank to keep current)
                    </label>
                    <input
                      type="password"
                      value={openaiKeyInput}
                      onChange={(e) => setOpenaiKeyInput(e.target.value)}
                      className="input-field mt-1 py-1.5 text-xs"
                      placeholder={aiSettings?.openai_key_preview || 'sk-...'}
                    />
                  </div>
                </>
              )}

              <button type="submit" disabled={savingKey} className="btn-primary w-full py-2 text-xs">
                {savingKey ? (
                  <>
                    <Loader2 className="h-3.5 w-3.5 animate-spin" /> Saving...
                  </>
                ) : (
                  <>
                    <Save className="h-3.5 w-3.5" /> Save & Reload AI Config
                  </>
                )}
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
