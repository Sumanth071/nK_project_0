import React from 'react';
import { Link } from 'react-router-dom';
import {
  ShieldCheck,
  Sparkles,
  Scale,
  UserCheck,
  Wand2,
  Globe2,
  ArrowRight,
  CheckCircle2,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';

const FEATURES = [
  {
    icon: ShieldCheck,
    title: 'Multi-Label Toxicity AI',
    desc: 'Detoxify + Hugging Face ELECTRA evaluate Toxicity, Severe Toxicity, Obscenity, Threats, Insults, and Identity Hate with calibrated confidence scores.',
  },
  {
    icon: Sparkles,
    title: 'Explainable AI Highlights',
    desc: 'Captum Layer Integrated Gradients & SHAP pinpoint exact words driving toxicity predictions with clear Green, Yellow, and Red indicators.',
  },
  {
    icon: Wand2,
    title: 'Respectful AI Rewriting',
    desc: 'Turn flagged comments into constructive alternatives using Generative AI while faithfully preserving the user’s core intent.',
  },
  {
    icon: Scale,
    title: 'Centralized Policy Engine',
    desc: 'Configure per-category Flag and Block thresholds with versioned governance rules—never hardcoded in UI or routes.',
  },
  {
    icon: UserCheck,
    title: 'Human-in-the-Loop Queue',
    desc: 'Dedicated moderator workbench to inspect AI explanations, approve or override decisions, leave audit notes, and capture model feedback.',
  },
  {
    icon: Globe2,
    title: 'Multilingual & Code-Mix Aware',
    desc: 'Built-in script and Romanized code-mix detection for English, Hindi, and Telugu with transparent model coverage reporting.',
  },
];

export default function LandingPage() {
  const { user } = useAuth();

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      {/* Top Navbar */}
      <header className="sticky top-0 z-40 border-b border-slate-200/80 bg-white/90 backdrop-blur">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-4 sm:px-6 lg:px-8">
          <Link to="/" className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-navy-900 text-white">
              <ShieldCheck className="h-5 w-5 text-brand-500" />
            </div>
            <span className="text-lg font-extrabold tracking-tight text-navy-900">SafeText AI</span>
          </Link>

          <div className="flex items-center gap-3">
            {user ? (
              <Link to="/dashboard" className="btn-primary">
                Go to Dashboard <ArrowRight className="h-4 w-4" />
              </Link>
            ) : (
              <>
                <Link to="/login" className="btn-secondary">
                  Sign In
                </Link>
                <Link to="/register" className="btn-primary">
                  Get Started <ArrowRight className="h-4 w-4" />
                </Link>
              </>
            )}
          </div>
        </div>
      </header>

      {/* Hero Section */}
      <section className="relative overflow-hidden bg-navy-900 text-white">
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_top_right,rgba(124,58,237,0.28),transparent_55%)]" />
        <div className="relative mx-auto max-w-7xl px-4 py-20 sm:px-6 lg:px-8 lg:py-24">
          <div className="grid items-center gap-12 lg:grid-cols-2">
            <div>
              <span className="inline-flex items-center gap-2 rounded-full border border-brand-500/40 bg-brand-700/20 px-3.5 py-1 text-xs font-semibold text-brand-200">
                <Sparkles className="h-3.5 w-3.5" /> Explainable Trust & Safety Platform
              </span>
              <h1 className="mt-5 text-4xl font-extrabold tracking-tight sm:text-5xl">
                Intelligent Content Moderation You Can{' '}
                <span className="text-brand-500">Explain & Trust.</span>
              </h1>
              <p className="mt-5 max-w-xl text-base leading-relaxed text-slate-300">
                SafeText AI combines multi-label toxicity detection, token-level Explainable AI,
                configurable enterprise policy thresholds, human moderation queues, and respectful
                AI rewriting in one cohesive SaaS platform.
              </p>

              <div className="mt-8 flex flex-wrap gap-3">
                <Link
                  to={user ? '/analyze' : '/register'}
                  className="inline-flex items-center gap-2 rounded-xl bg-brand-600 px-6 py-3 text-sm font-semibold text-white shadow-lg transition hover:bg-brand-500"
                >
                  Launch Moderation Studio <ArrowRight className="h-4 w-4" />
                </Link>
                <Link
                  to="/login"
                  className="inline-flex items-center gap-2 rounded-xl border border-slate-600 bg-navy-800/80 px-6 py-3 text-sm font-semibold text-slate-100 transition hover:bg-navy-800"
                >
                  Explore Demo Roles
                </Link>
              </div>

              <div className="mt-8 flex flex-wrap gap-6 text-xs text-slate-300">
                <span className="inline-flex items-center gap-1.5">
                  <CheckCircle2 className="h-4 w-4 text-emerald-400" /> 6 Toxicity Dimensions
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <CheckCircle2 className="h-4 w-4 text-emerald-400" /> Captum / SHAP Attribution
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <CheckCircle2 className="h-4 w-4 text-emerald-400" /> Full Audit Trail
                </span>
              </div>
            </div>

            {/* Interactive Preview Card */}
            <div className="rounded-2xl border border-slate-700/80 bg-navy-800/90 p-6 shadow-2xl">
              <div className="flex items-center justify-between border-b border-slate-700 pb-3">
                <span className="text-xs font-semibold uppercase tracking-wider text-slate-300">
                  Live Explainability Preview
                </span>
                <span className="rounded-full bg-amber-500/20 px-2.5 py-0.5 text-xs font-semibold text-amber-300">
                  FLAGGED • Policy v1
                </span>
              </div>
              <div className="mt-4 flex flex-wrap gap-1.5 rounded-xl bg-navy-900/90 p-4 text-sm">
                <span className="rounded-md border border-emerald-500/30 bg-emerald-500/10 px-2 py-0.5 text-emerald-200">
                  Your
                </span>
                <span className="rounded-md border border-emerald-500/30 bg-emerald-500/10 px-2 py-0.5 text-emerald-200">
                  proposal
                </span>
                <span className="rounded-md border border-emerald-500/30 bg-emerald-500/10 px-2 py-0.5 text-emerald-200">
                  is
                </span>
                <span className="rounded-md border border-amber-400/40 bg-amber-500/20 px-2 py-0.5 text-amber-200">
                  completely
                </span>
                <span className="rounded-md border border-rose-500/50 bg-rose-500/25 px-2 py-0.5 font-semibold text-rose-200">
                  idiotic
                </span>
                <span className="rounded-md border border-emerald-500/30 bg-emerald-500/10 px-2 py-0.5 text-emerald-200">
                  and
                </span>
                <span className="rounded-md border border-amber-400/40 bg-amber-500/20 px-2 py-0.5 text-amber-200">
                  useless.
                </span>
              </div>
              <div className="mt-4 rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-3.5 text-xs text-emerald-100">
                <p className="font-semibold text-emerald-300">Respectful AI Rewrite</p>
                <p className="mt-1">
                  “I have concerns about this proposal and believe we should revise the approach to
                  better meet our goals.”
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Feature Grid */}
      <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
        <div className="text-center max-w-2xl mx-auto">
          <h2 className="text-2xl font-bold text-navy-900 sm:text-3xl">
            Enterprise-Grade Moderation Architecture
          </h2>
          <p className="mt-2 text-sm text-slate-600">
            Built end-to-end with FastAPI, MongoDB, Detoxify, ELECTRA, Captum, and React.
          </p>
        </div>

        <div className="mt-12 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {FEATURES.map((feat) => {
            const Icon = feat.icon;
            return (
              <div key={feat.title} className="saas-card-hover p-6">
                <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-brand-50 text-brand-700">
                  <Icon className="h-5 w-5" />
                </div>
                <h3 className="mt-4 text-base font-bold text-navy-900">{feat.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-slate-600">{feat.desc}</p>
              </div>
            );
          })}
        </div>
      </section>

      <footer className="border-t border-slate-200 bg-white py-8 text-center text-xs text-slate-500">
        SafeText AI — Intelligent Explainable Content Moderation Platform
      </footer>
    </div>
  );
}
