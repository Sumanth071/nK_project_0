import React from 'react';
import { Link } from 'react-router-dom';
import {
  ShieldCheck,
  MessageSquareQuote,
  Scale,
  Wand2,
  Globe2,
  Image as ImageIcon,
  ArrowRight,
  CheckCircle2,
  UserCheck,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';

const CAPABILITIES = [
  {
    icon: MessageSquareQuote,
    title: 'Plain-English Sentence XAI',
    desc: 'Every flagged message gets a clear sentence-by-sentence breakdown and word attribution—showing exactly which words raised risk and why.',
  },
  {
    icon: ImageIcon,
    title: 'Multimodal Image & OCR Scan',
    desc: 'Inspects images for unsafe visuals, hate symbols, and meme text overlays with bounding-box overlays and OCR extraction.',
  },
  {
    icon: Wand2,
    title: 'Kind & Constructive Rewrites',
    desc: 'Helps users rephrase heated messages respectfully while keeping their core point intact, powered by Gemini or OpenAI.',
  },
  {
    icon: Scale,
    title: 'Transparent Policy Rules',
    desc: 'Configure per-category Flag and Block thresholds with versioned history, applied uniformly across text and images.',
  },
  {
    icon: UserCheck,
    title: 'Human-in-the-Loop Queue',
    desc: 'Dedicated Moderator Workbench to review borderline cases, override AI decisions, and log feedback for calibration.',
  },
  {
    icon: Globe2,
    title: 'Multilingual Script Awareness',
    desc: 'Automatically detects English, Hindi, Telugu, and Romanized Hinglish/Tenglish code-mixing with transparent model coverage notes.',
  },
];

export default function LandingPage() {
  const { user } = useAuth();

  return (
    <div className="min-h-screen bg-[#F7F5F0] text-zinc-900">
      {/* Top Navbar */}
      <header className="sticky top-0 z-40 border-b border-[#E6E2DA] bg-[#FAF8F4]/90 backdrop-blur-md">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-3.5 sm:px-6 lg:px-8">
          <Link to="/" className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-teal-700 text-white shadow-sm">
              <ShieldCheck className="h-5 w-5" />
            </div>
            <div>
              <span className="block text-base font-extrabold tracking-tight text-zinc-900">
                SafeText
              </span>
              <span className="block text-[11px] font-medium text-teal-700">
                Human Trust Studio
              </span>
            </div>
          </Link>

          <div className="flex items-center gap-2.5">
            {user ? (
              <Link to="/dashboard" className="btn-primary">
                Open Workspace <ArrowRight className="h-4 w-4" />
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

      {/* Editorial Hero */}
      <section className="border-b border-[#E6E2DA] bg-white">
        <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8 lg:py-20">
          <div className="grid items-center gap-12 lg:grid-cols-12">
            <div className="lg:col-span-6">
              <span className="inline-flex items-center gap-2 rounded-full border border-teal-200 bg-teal-50 px-3.5 py-1 text-xs font-bold text-teal-800">
                Explainable Text & Image Moderation
              </span>
              <h1 className="mt-5 text-4xl font-extrabold tracking-tight text-zinc-900 sm:text-5xl leading-[1.12]">
                Content safety teams and users can{' '}
                <span className="font-serif italic font-normal text-teal-700">
                  clearly understand.
                </span>
              </h1>
              <p className="mt-5 max-w-xl text-base leading-relaxed text-zinc-600">
                No black-box blocks. SafeText scores text and images across 6 toxicity dimensions,
                explains every sentence in plain English, highlights visual risk regions, and
                offers respectful rewrites in one calm workspace.
              </p>

              <div className="mt-8 flex flex-wrap gap-3">
                <Link
                  to={user ? '/analyze' : '/register'}
                  className="btn-primary px-6 py-3 text-sm"
                >
                  Open Moderation Studio <ArrowRight className="h-4 w-4" />
                </Link>
                <Link to="/login" className="btn-secondary px-6 py-3 text-sm">
                  Try 1-Click Demo Roles
                </Link>
              </div>

              <div className="mt-8 flex flex-wrap gap-6 text-xs font-semibold text-zinc-600">
                <span className="inline-flex items-center gap-1.5">
                  <CheckCircle2 className="h-4 w-4 text-emerald-600" /> Sentence-Level XAI
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <CheckCircle2 className="h-4 w-4 text-teal-700" /> Image & OCR Vision
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <CheckCircle2 className="h-4 w-4 text-amber-600" /> Respectful AI Rewrites
                </span>
              </div>
            </div>

            {/* Humanized Live Walkthrough Card */}
            <div className="lg:col-span-6">
              <div className="rounded-3xl border border-[#E6E2DA] bg-[#FAF9F6] p-6 shadow-elevated space-y-4">
                <div className="flex items-center justify-between border-b border-[#E6E2DA] pb-3.5">
                  <span className="text-xs font-bold uppercase tracking-wider text-zinc-500">
                    Humanized Decision Preview
                  </span>
                  <span className="rounded-full border border-amber-300 bg-amber-50 px-3 py-0.5 text-xs font-bold text-amber-800">
                    Flagged • Needs Review
                  </span>
                </div>

                <div className="rounded-2xl border border-[#E6E2DA] bg-white p-4">
                  <p className="text-[11px] font-bold uppercase tracking-wider text-zinc-400">
                    Reading View
                  </p>
                  <p className="mt-2 text-base leading-7 text-zinc-900">
                    I appreciate your effort on the draft.{' '}
                    <span className="rounded bg-amber-100 px-1 border-b-2 border-amber-500 font-medium">
                      However,
                    </span>{' '}
                    this section feels{' '}
                    <span className="rounded bg-rose-100 px-1 border-b-2 border-rose-500 font-bold text-rose-950">
                      completely idiotic
                    </span>{' '}
                    and unhelpful.
                  </p>
                </div>

                <div className="rounded-2xl border border-teal-200 bg-[#F0FDFA] p-4">
                  <p className="text-[11px] font-bold uppercase tracking-wider text-teal-800">
                    Plain-English Explanation
                  </p>
                  <p className="mt-1 text-sm text-zinc-800">
                    Sentence 1 is respectful (0.1% risk). Sentence 2 triggered{' '}
                    <strong>Insult (94%)</strong> mainly because of the phrase{' '}
                    <strong>“completely idiotic”</strong>.
                  </p>
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div className="rounded-2xl border border-[#E6E2DA] bg-white p-3.5">
                    <p className="text-xs font-bold text-zinc-900 flex items-center gap-1.5">
                      <ImageIcon className="h-3.5 w-3.5 text-teal-700" /> Image & OCR Scan
                    </p>
                    <p className="mt-1 text-xs text-zinc-600">
                      Reads meme text, marks visual risk boxes, and fuses vision with Detoxify.
                    </p>
                  </div>
                  <div className="rounded-2xl border border-emerald-200 bg-emerald-50/70 p-3.5">
                    <p className="text-xs font-bold text-emerald-900 flex items-center gap-1.5">
                      <Wand2 className="h-3.5 w-3.5 text-emerald-700" /> Kind Rewrite
                    </p>
                    <p className="mt-1 text-xs text-emerald-900/90">
                      “I appreciate your effort—could we revise this section for clarity?”
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Capabilities Grid */}
      <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
        <div className="max-w-2xl">
          <p className="text-xs font-bold uppercase tracking-wider text-teal-700">
            Built for Clarity
          </p>
          <h2 className="mt-2 text-2xl font-extrabold text-zinc-900 sm:text-3xl">
            Everything required for transparent moderation
          </h2>
          <p className="mt-2 text-sm text-zinc-600">
            Powered by Detoxify, ELECTRA, Captum + causal occlusion, Multimodal Vision AI, and
            human moderator oversight.
          </p>
        </div>

        <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {CAPABILITIES.map((item) => {
            const Icon = item.icon;
            return (
              <div key={item.title} className="saas-card-hover p-6">
                <div className="flex h-11 w-11 items-center justify-center rounded-xl border border-teal-200 bg-teal-50 text-teal-700">
                  <Icon className="h-5 w-5" />
                </div>
                <h3 className="mt-4 text-base font-bold text-zinc-900">{item.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-zinc-600">{item.desc}</p>
              </div>
            );
          })}
        </div>
      </section>

      <footer className="border-t border-[#E6E2DA] bg-[#FAF8F4] py-8 text-center text-xs text-zinc-500">
        SafeText AI — Multimodal Explainable Content Moderation & Human Review Platform
      </footer>
    </div>
  );
}
