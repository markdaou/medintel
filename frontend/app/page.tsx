"use client";

import Link from "next/link";
import { useEffect } from "react";

import { clearAuthToken } from "@/lib/api";
import { LandingBreathingExercise } from "@/components/LandingBreathingExercise";

export default function LandingPage() {
  useEffect(() => {
    // Explicit product default: typing localhost:3000 always starts logged out on About MedIntel.
    clearAuthToken();
  }, []);

  return (
    <div className="mi-page pb-6">
      {/* Local only: soft motion wrappers (no deps). */}
      <div className="pointer-events-none absolute inset-x-0 top-[-6rem] isolate h-[440px] max-w-none overflow-visible opacity-95">
        <div className="mi-hero-orb-a absolute left-[-10%] top-[-2rem] h-[320px] w-[320px] rounded-full bg-pastel-blue/40 blur-3xl" />
        <div className="mi-hero-orb-b absolute right-[-8%] top-[4rem] h-[280px] w-[280px] rounded-full bg-primary-soft/50 blur-3xl" />
      </div>

      <div className="relative grid items-start gap-12 lg:items-stretch lg:grid-cols-[minmax(0,1.08fr)_minmax(0,0.92fr)] lg:gap-14 lg:gap-y-16">
        <section className="relative flex flex-col space-y-8 lg:h-full lg:min-h-0">
          <div
            className="mi-rise inline-flex max-w-full flex-wrap items-center gap-2 rounded-full border border-primary/15 bg-white/65 px-3.5 py-1.5 text-[11px] font-semibold uppercase tracking-[0.18em] text-primary"
            style={{ animationDelay: "0ms" }}
          >
            Structured intake · Adult respiratory focus · Decision support only
          </div>

          <div className="space-y-5">
            <h1
              className="mi-rise text-[2.125rem] font-semibold tracking-[-0.03em] text-slate-900 sm:text-[2.5rem] md:text-[2.85rem] md:leading-[1.12]"
              style={{ animationDelay: "65ms" }}
            >
              <span className="bg-gradient-to-r from-slate-900 via-primary to-blue-950/90 bg-clip-text text-transparent">
                Clarity for respiratory triage workflows.
              </span>
            </h1>
            <p
              className="mi-rise max-w-xl text-[0.955rem] leading-relaxed text-slate-600 sm:text-[0.975rem]"
              style={{ animationDelay: "115ms" }}
            >
              MedIntel turns patient-reported airway symptoms into a consistent intake narrative, urgency snapshot, and
              review-ready outline—without diagnosing, prescribing, or replacing clinician judgment.
            </p>
          </div>

          <div className="mi-rise flex flex-wrap gap-3" style={{ animationDelay: "165ms" }}>
            <Link
              href="/auth/login"
              className="mi-btn mi-btn-accent h-11 px-6 shadow-soft-xl transition-[transform,box-shadow] hover:shadow-lg active:translate-y-[0.5px]"
            >
              Sign in
            </Link>
            <Link
              href="/auth/register"
              className="mi-btn-secondary mi-soft-border-glow h-11 border-white/70 bg-white/70 px-6 shadow-sm backdrop-blur transition-[transform,box-shadow] hover:bg-white hover:border-primary/20"
            >
              Create account
            </Link>
          </div>

          <div className="grid gap-4 sm:grid-cols-3">
            {[
              {
                title: "Consistent narratives",
                body: "Guided pulmonary intake aligns language so teams spend less time re-asking fundamentals.",
                ring: "ring-primary/10 bg-primary-soft",
              },
              {
                title: "Triage at a glance",
                body: "Severity, timeline, and red-flag scaffolding surface what needs attention first—in context.",
                ring: "ring-pastel-green-dark/25 bg-pastel-green/30",
              },
              {
                title: "Responsible AI guardrails",
                body: "Findings reference your curated case corpus; uncertainty stays visible by design.",
                ring: "ring-border/65 bg-gradient-to-br from-pastel-blue/40 to-white/85",
              },
            ].map((card, idx) => (
              <article
                key={card.title}
                className="mi-rise mi-card mi-soft-border-glow border-white/65 group mi-hover-lift p-[1.125rem] duration-300 hover:border-primary/25 hover:shadow-md"
                style={{ animationDelay: `${220 + idx * 65}ms` }}
              >
                <div
                  className={`mb-3 inline-flex h-9 w-9 items-center justify-center rounded-xl ${card.ring} text-xs font-bold text-primary ring-1`}
                >
                  {idx + 1}
                </div>
                <h2 className="text-sm font-semibold tracking-tight text-slate-900 group-hover:bg-gradient-to-r group-hover:from-slate-900 group-hover:via-primary group-hover:to-blue-950/90 group-hover:bg-clip-text group-hover:text-transparent">
                  {card.title}
                </h2>
                <p className="mt-2 text-[12px] leading-relaxed text-slate-600">{card.body}</p>
              </article>
            ))}
          </div>

          {/* Pushes Operational focus toward the bottom on large screens so it lines up with the guardrails panel. */}
          <div className="hidden min-h-[1.25rem] flex-1 lg:block" aria-hidden />

          <article
            className="mi-rise shrink-0 mi-soft-border-glow mi-card overflow-hidden border-primary/18 bg-gradient-to-br from-white/95 via-white/88 to-primary-soft/50 p-[1.35rem] sm:p-7"
            style={{ animationDelay: "445ms" }}
          >
            <div className="pointer-events-none absolute -right-20 -top-24 h-40 w-40 rounded-full bg-primary/14 blur-3xl" />
            <div className="relative grid gap-6 md:grid-cols-[minmax(0,0.92fr)_minmax(0,1.08fr)] md:gap-10">
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-primary">Operational focus</p>
                <h2 className="mt-2 text-lg font-semibold tracking-tight text-slate-900 sm:text-xl">
                  Built for busy pulmonary and primary workflows
                </h2>
                <p className="mt-2 text-sm leading-relaxed text-slate-600">
                  From intake coherence to clinician handoff artifacts, everything stays within the airway niche you
                  already standardize upstream—minimal noise, disciplined language, and repeatable review paths.
                </p>
              </div>
              <ul className="grid gap-2.5 text-[12px] text-slate-700">
                {[
                  "Role-aware workspaces keep patients submitting and clinicians reviewing without cross-talk.",
                  "Explainable rules + embedding retrieval stay internal to cases you steward.",
                  "No medication names, dosing, or diagnoses generated—clinical closure stays yours.",
                ].map((t) => (
                  <li
                    key={t}
                    className="rounded-2xl border border-white/60 bg-white/45 px-3.5 py-2.5 backdrop-blur transition-colors hover:bg-white/80"
                  >
                    {t}
                  </li>
                ))}
              </ul>
            </div>
          </article>
        </section>

        <aside className="relative flex flex-col gap-5 lg:h-full lg:min-h-0 lg:self-stretch lg:sticky lg:top-[104px]">
          <div className="shrink-0">
            <LandingBreathingExercise />
          </div>

          <div className="hidden min-h-[1.25rem] flex-1 lg:block" aria-hidden />

          <div
            className="mi-rise shrink-0 mi-hover-lift mi-card border-white/60 bg-white/55 p-[1.1rem]"
            style={{ animationDelay: "205ms" }}
          >
            <p className="text-sm font-semibold text-slate-900">Trusted guardrails stay on</p>
            <dl className="mt-4 space-y-3 text-[11.5px] text-slate-600">
              <div className="rounded-2xl border border-border/65 bg-white/70 p-[0.9rem] backdrop-blur">
                <dt className="font-semibold text-slate-900">Role separation</dt>
                <dd className="mt-1">Patients author cases; clinicians own review, closures, and follow-up wording.</dd>
              </div>
              <div className="rounded-2xl border border-border/65 bg-white/70 p-[0.9rem] backdrop-blur">
                <dt className="font-semibold text-slate-900">No autonomous prescribing</dt>
                <dd className="mt-1">Treatment plans, medications, or dosages never auto-generate in product surfaces.</dd>
              </div>
              <div className="rounded-2xl border border-border/65 bg-white/70 p-[0.9rem] backdrop-blur">
                <dt className="font-semibold text-slate-900">Case-grounded retrieval</dt>
                <dd className="mt-1">Suggested parallels pull from histories your organization confirms—not public web scraping.</dd>
              </div>
            </dl>
          </div>
        </aside>
      </div>
    </div>
  );
}
