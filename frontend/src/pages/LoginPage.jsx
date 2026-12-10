import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ShieldCheck, Mail, Lock, Loader2, ArrowRight, CheckCircle2 } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { extractErrorMessage } from '../services/api';

const DEMO_ACCOUNTS = [
  {
    label: 'Regular User',
    roleDesc: 'Submit text & images',
    email: 'user@safetext.ai',
    pass: 'User@1234',
  },
  {
    label: 'Moderator',
    roleDesc: 'Review flagged queue',
    email: 'moderator@safetext.ai',
    pass: 'Moderator@1234',
  },
  {
    label: 'Admin',
    roleDesc: 'Policies & AI diagnostics',
    email: 'admin@safetext.ai',
    pass: 'Admin@1234',
  },
];

export default function LoginPage() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    if (!email.trim() || !password) {
      setError('Please enter both your email and password.');
      return;
    }
    setSubmitting(true);
    try {
      const user = await login(email.trim(), password);
      if (user.role === 'admin') navigate('/admin');
      else if (user.role === 'moderator') navigate('/moderator');
      else navigate('/dashboard');
    } catch (err) {
      setError(extractErrorMessage(err, 'Invalid login credentials.'));
    } finally {
      setSubmitting(false);
    }
  };

  const fillDemo = (acc) => {
    setEmail(acc.email);
    setPassword(acc.pass);
    setError('');
  };

  return (
    <div className="min-h-screen bg-[#F7F5F0] flex flex-col lg:flex-row">
      {/* Editorial Left Panel */}
      <div className="hidden lg:flex lg:w-5/12 flex-col justify-between bg-[#142320] text-stone-100 p-12">
        <Link to="/" className="inline-flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-teal-600 text-white">
            <ShieldCheck className="h-5 w-5" />
          </div>
          <div>
            <span className="block text-base font-extrabold text-white">SafeText</span>
            <span className="block text-[11px] text-teal-300">Human Trust Studio</span>
          </div>
        </Link>

        <div className="space-y-6">
          <h2 className="text-3xl font-extrabold leading-tight text-white">
            Moderation decisions explained in{' '}
            <span className="font-serif italic font-normal text-teal-300">human words.</span>
          </h2>
          <p className="text-sm leading-relaxed text-stone-300">
            Inspect toxicity across sentences and images, review highlighted drivers, test live AI
            integrations, and turn harsh phrasing into respectful dialogue.
          </p>
          <div className="space-y-3 pt-2 text-xs text-stone-200">
            <p className="flex items-center gap-2">
              <CheckCircle2 className="h-4 w-4 text-teal-400" /> Sentence-by-sentence & token XAI
            </p>
            <p className="flex items-center gap-2">
              <CheckCircle2 className="h-4 w-4 text-teal-400" /> Multimodal image + OCR risk boxes
            </p>
            <p className="flex items-center gap-2">
              <CheckCircle2 className="h-4 w-4 text-teal-400" /> Live Gemini / OpenAI rewrites
            </p>
          </div>
        </div>

        <p className="text-xs text-stone-400">
          Role-based workspace for Users, Moderators, and Administrators.
        </p>
      </div>

      {/* Form Panel */}
      <div className="flex flex-1 items-center justify-center px-4 py-12 sm:px-8">
        <div className="w-full max-w-md space-y-6">
          <div className="lg:hidden text-center">
            <Link to="/" className="inline-flex items-center gap-2.5">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-teal-700 text-white">
                <ShieldCheck className="h-5 w-5" />
              </div>
              <span className="text-lg font-extrabold text-zinc-900">SafeText</span>
            </Link>
          </div>

          <div>
            <h1 className="text-2xl font-extrabold text-zinc-900">Welcome back</h1>
            <p className="mt-1 text-sm text-zinc-500">
              Sign in to access your moderation workspace.
            </p>
          </div>

          <div className="saas-card p-6 sm:p-8 space-y-5">
            {error && (
              <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
                {error}
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-zinc-600">
                  Email Address
                </label>
                <div className="relative mt-1.5">
                  <Mail className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-zinc-400" />
                  <input
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="input-field pl-10"
                    placeholder="you@company.com"
                    required
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-zinc-600">
                  Password
                </label>
                <div className="relative mt-1.5">
                  <Lock className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-zinc-400" />
                  <input
                    type="password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="input-field pl-10"
                    placeholder="••••••••"
                    required
                  />
                </div>
              </div>

              <button type="submit" disabled={submitting} className="btn-primary w-full py-2.5">
                {submitting ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" /> Signing in...
                  </>
                ) : (
                  <>
                    Sign In <ArrowRight className="h-4 w-4" />
                  </>
                )}
              </button>
            </form>

            <div className="border-t border-[#E6E2DA] pt-4">
              <p className="text-xs font-bold uppercase tracking-wider text-zinc-500">
                Quick-Fill Demo Roles
              </p>
              <div className="mt-2.5 grid grid-cols-1 gap-2 sm:grid-cols-3">
                {DEMO_ACCOUNTS.map((acc) => (
                  <button
                    key={acc.email}
                    type="button"
                    onClick={() => fillDemo(acc)}
                    className="rounded-xl border border-[#D8D3C8] bg-[#FAF9F6] px-3 py-2 text-left transition hover:border-teal-600 hover:bg-teal-50/50"
                  >
                    <p className="text-xs font-bold text-zinc-900">{acc.label}</p>
                    <p className="text-[10px] text-zinc-500">{acc.roleDesc}</p>
                  </button>
                ))}
              </div>
            </div>
          </div>

          <p className="text-center text-sm text-zinc-600">
            New to SafeText?{' '}
            <Link to="/register" className="font-bold text-teal-700 hover:text-teal-800">
              Create an account
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}
