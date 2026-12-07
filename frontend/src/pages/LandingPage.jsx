import React from 'react';
import { Link } from 'react-router-dom';
import {
  ShieldCheck,
  Sparkles,
  Scale,
  UserCheck,
  Wand2,
  Globe2,
  Image as ImageIcon,
  ArrowRight,
  CheckCircle2,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';

const FEATURES = [
  {
    icon: ShieldCheck,
    title: 'Multi-Label Toxicity AI',
    color: 'from-violet-600 to-indigo-600',
    desc: 'Detoxify + Hugging Face ELECTRA evaluate Toxicity, Severe Toxicity, Obscenity, Threats, Insults, and Identity Hate with calibrated confidence scores.',
  },
  {
    icon: ImageIcon,
    title: 'Multimodal Image Detection',
    color: 'from-cyan-500 to-blue-600',
    desc: 'Inspect images for NSFW, violence, hate symbols, and harassment memes with OCR text extraction and visual XAI bounding-box overlays.',
  },
  {
    icon: Sparkles,
    title: 'Explainable AI Highlights',
    color: 'from-fuchsia-500 to-pink-600',
    desc: 'Captum Layer Integrated Gradients, perturbation occlusion, and Vision XAI pinpoint exact words and image regions driving decisions.',
  },
  {
    icon: Wand2,
    title: 'Respectful AI Rewriting',
    color: 'from-emerald-500 to-teal-600',
    desc: 'Turn flagged comments into constructive alternatives using Generative AI while faithfully preserving the user’s core intent.',
  },
  {
    icon: Scale,
    title: 'Centralized Policy Engine',
    color: 'from-amber-500 to-orange-600',
    desc: 'Configure per-category Flag and Block thresholds with versioned governance rules—applied uniformly across text and images.',
  },
  {
    icon: Globe2,
    title: 'Multilingual & Human Queue',
    color: 'from-indigo-500 to-cyan-500',
    desc: 'Script & code-mix awareness for English, Hindi, and Telugu alongside a dedicated Moderator Workbench with full audit trails.',
  },
];

export default function LandingPage() {
  const { user } = useAuth();

  return (
    <div className="min-h-screen text-slate-900">
      {/* Top Navbar */}
      <header className="sticky top-0 z-40 border-b border-indigo-100/80 bg-white/80 backdrop-blur-xl">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-4 sm:px-6 lg:px-8">
          <Link to="/" className="flex items-center gap-2.5">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-violet-600 via-indigo-600 to-cyan-500 text-white shadow-md shadow-indigo-500/25">
              <ShieldCheck className="h-5 w-5" />
            </div>
            <span className="text-lg font-extrabold tracking-tight gradient-title">SafeText AI</span>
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
      <section className="relative overflow-hidden bg-gradient-to-br from-[#070919] via-[#0F1638] to-[#1D1147] text-white">
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_top_right,rgba(6,182,212,0.28),transparent_48%)]" />
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_bottom_left,rgba(139,92,246,0.32),transparent_50%)]" />
        <div className="relative mx-auto max-w-7xl px-4 py-20 sm:px-6 lg:px-8 lg:py-24">
          <div className="grid items-center gap-12 lg:grid-cols-2">
            <div>
              <span className="inline-flex items-center gap-2 rounded-full border border-cyan-400/40 bg-cyan-500/15 px-3.5 py-1 text-xs font-semibold text-cyan-200">
                <Sparkles className="h-3.5 w-3.5 text-cyan-300" /> Multimodal Explainable Trust & Safety
              </span>
              <h1 className="mt-5 text-4xl font-extrabold tracking-tight sm:text-5xl">
                Intelligent Text & Image Moderation You Can{' '}
                <span className="bg-gradient-to-r from-cyan-300 via-indigo-300 to-fuchsia-300 bg-clip-text text-transparent">
                  Explain & Trust.
                </span>
              </h1>
              <p className="mt-5 max-w-xl text-base leading-relaxed text-indigo-100/80">
                SafeText AI unifies multi-label toxicity scoring, image safety & OCR inspection,
                word-and-region Explainable AI, configurable enterprise policy thresholds, human
                moderation queues, and respectful AI rewriting.
              </p>

              <div className="mt-8 flex flex-wrap gap-3">
                <Link
                  to={user ? '/analyze' : '/register'}
                  className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-violet-600 via-indigo-500 to-cyan-500 px-6 py-3 text-sm font-semibold text-white shadow-lg shadow-indigo-500/30 transition hover:from-violet-500 hover:to-cyan-400"
                >
                  Launch Moderation Studio <ArrowRight className="h-4 w-4" />
                </Link>
                <Link
                  to="/login"
                  className="inline-flex items-center gap-2 rounded-xl border border-indigo-400/30 bg-white/10 px-6 py-3 text-sm font-semibold text-white backdrop-blur transition hover:bg-white/20"
                >
                  Explore Demo Roles
                </Link>
              </div>

              <div className="mt-8 flex flex-wrap gap-6 text-xs text-indigo-100/80">
                <span className="inline-flex items-center gap-1.5">
                  <CheckCircle2 className="h-4 w-4 text-emerald-400" /> 6 Toxicity Dimensions
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <CheckCircle2 className="h-4 w-4 text-cyan-400" /> Multimodal Image XAI
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <CheckCircle2 className="h-4 w-4 text-fuchsia-400" /> Captum / SHAP + OCR
                </span>
              </div>
            </div>

            {/* Interactive Preview Card */}
            <div className="space-y-4">
              <div className="rounded-2xl border border-white/15 bg-white/10 backdrop-blur-xl p-6 shadow-2xl">
                <div className="flex items-center justify-between border-b border-white/10 pb-3">
                  <span className="text-xs font-bold uppercase tracking-wider text-cyan-200">
                    Live Token & Vision XAI Preview
                  </span>
                  <span className="rounded-full bg-amber-400/20 border border-amber-400/40 px-2.5 py-0.5 text-xs font-bold text-amber-200">
                    FLAGGED • Policy v1
                  </span>
                </div>
                <div className="mt-4 flex flex-wrap gap-1.5 rounded-xl bg-navy-950/70 p-4 text-sm">
                  <span className="rounded-md border border-emerald-400/40 bg-emerald-500/15 px-2 py-0.5 text-emerald-200">
                    Your
                  </span>
                  <span className="rounded-md border border-emerald-400/40 bg-emerald-500/15 px-2 py-0.5 text-emerald-200">
                    proposal
                  </span>
                  <span className="rounded-md border border-emerald-400/40 bg-emerald-500/15 px-2 py-0.5 text-emerald-200">
                    is
                  </span>
                  <span className="rounded-md border border-amber-400/50 bg-amber-500/20 px-2 py-0.5 text-amber-200">
                    completely
                  </span>
                  <span className="rounded-md border border-rose-400/60 bg-rose-500/30 px-2 py-0.5 font-bold text-rose-100">
                    idiotic
                  </span>
                  <span className="rounded-md border border-emerald-400/40 bg-emerald-500/15 px-2 py-0.5 text-emerald-200">
                    and
                  </span>
                  <span className="rounded-md border border-amber-400/50 bg-amber-500/20 px-2 py-0.5 text-amber-200">
                    useless.
                  </span>
                </div>

                <div className="mt-4 grid grid-cols-2 gap-3 text-xs">
                  <div className="rounded-xl border border-cyan-400/30 bg-cyan-500/10 p-3">
                    <p className="font-bold text-cyan-200 flex items-center gap-1.5">
                      <ImageIcon className="h-3.5 w-3.5" /> Image Vision XAI
                    </p>
                    <p className="mt-1 text-indigo-100/80">
                      Detects visual hazards, bounding-box risk regions, and embedded meme text.
                    </p>
                  </div>
                  <div className="rounded-xl border border-emerald-400/30 bg-emerald-500/10 p-3">
                    <p className="font-bold text-emerald-200 flex items-center gap-1.5">
                      <Wand2 className="h-3.5 w-3.5" /> Respectful Rewrite
                    </p>
                    <p className="mt-1 text-indigo-100/80">
                      “I have concerns about this proposal and suggest revising the approach.”
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Feature Grid */}
      <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
        <div className="text-center max-w-2xl mx-auto">
          <h2 className="text-2xl font-extrabold sm:text-3xl gradient-title">
            Enterprise-Grade Multimodal Moderation
          </h2>
          <p className="mt-2 text-sm text-slate-600">
            Built end-to-end with FastAPI, MongoDB, Detoxify, ELECTRA, Captum, Multimodal Vision AI, and React.
          </p>
        </div>

        <div className="mt-12 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {FEATURES.map((feat) => {
            const Icon = feat.icon;
            return (
              <div key={feat.title} className="saas-card-hover p-6">
                <div
                  className={`flex h-11 w-11 items-center justify-center rounded-xl bg-gradient-to-br ${feat.color} text-white shadow-md`}
                >
                  <Icon className="h-5 w-5" />
                </div>
                <h3 className="mt-4 text-base font-bold text-navy-900">{feat.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-slate-600">{feat.desc}</p>
              </div>
            );
          })}
        </div>
      </section>

      <footer className="border-t border-indigo-100 bg-white/80 py-8 text-center text-xs text-slate-500">
        SafeText AI — Multimodal Intelligent Explainable Content Moderation Platform
      </footer>
    </div>
  );
}
