import Link from "next/link";

export default function LandingPage() {
  return (
    <div className="mi-page">
      <div className="grid items-center gap-10 md:grid-cols-[1.25fr,0.9fr]">
        <section className="space-y-6">
        <h1 className="text-4xl font-semibold tracking-tight text-slate-900 md:text-5xl">
          Respiratory triage, made clear.
        </h1>
        <p className="max-w-xl text-sm leading-relaxed text-muted">
          MedIntel helps patients describe symptoms consistently and helps clinicians review cases faster with structured
          intake, safety checks, and a clear urgency snapshot. It supports clinical workflow — it does not diagnose or
          prescribe.
        </p>
        <div className="flex flex-wrap gap-3 text-sm">
          <Link
            href="/auth/login"
            className="mi-btn"
          >
            Sign in to MedIntel
          </Link>
          <Link
            href="/auth/register"
            className="mi-btn-secondary"
          >
            Create account
          </Link>
        </div>
        <div className="grid gap-3 text-xs text-muted md:grid-cols-3">
          <div className="mi-card mi-card-hover p-4">
            <div className="text-[11px] font-semibold text-slate-900">Structured intake</div>
            <p className="mt-1">
              Collect the right details (symptoms, onset, risk factors) in a clean flow that patients can complete.
            </p>
          </div>
          <div className="mi-card mi-card-hover p-4">
            <div className="text-[11px] font-semibold text-slate-900">Clear urgency snapshot</div>
            <p className="mt-1">
              Highlight red flags and next-step guidance so clinicians can prioritize safely and consistently.
            </p>
          </div>
          <div className="mi-card mi-card-hover p-4">
            <div className="text-[11px] font-semibold text-slate-900">Patient + clinician workflow</div>
            <p className="mt-1">Patients submit cases; clinicians review, document, and close the loop.</p>
          </div>
        </div>
      </section>
        <section className="space-y-4">
          <div className="mi-card p-5 shadow-soft-xl">
            <div className="mb-4 flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-900">Triage snapshot</span>
              <span className="mi-badge bg-primary-soft text-primary border-primary/10">Example</span>
            </div>
            <div className="space-y-3 text-xs">
              <div className="flex items-center justify-between">
                <span className="text-muted">Urgency (example)</span>
                <span className="rounded-full bg-urgency-medium/20 px-2 py-0.5 text-[11px] font-semibold text-urgency-medium">
                  MEDIUM
                </span>
              </div>

              <div className="space-y-1">
                <div className="text-muted">What’s captured</div>
                <div className="rounded-2xl border border-border/60 bg-white/60 p-3">
                  <div className="flex justify-between gap-3 text-[12px]">
                    <span className="font-semibold text-slate-900">Symptoms & timeline</span>
                    <span className="text-muted">complete</span>
                  </div>
                  <div className="mt-2 flex justify-between gap-3 text-[12px]">
                    <span className="font-semibold text-slate-900">Risk factors & vitals (if available)</span>
                    <span className="text-muted">optional</span>
                  </div>
                </div>
              </div>

              <div className="rounded-2xl border border-border/60 bg-white/50 p-3 text-[11px] text-muted">
                Patients can describe symptoms in plain language; the case is summarized for faster clinician review.
              </div>
            </div>
          </div>

          <div className="mi-card p-5">
            <div className="text-xs font-semibold text-slate-900">Built for real clinic workflows</div>
            <ul className="mt-3 space-y-2 text-xs text-muted">
              <li>
                <span className="font-medium text-slate-900">Role-based views</span> — patients see their case details and
                next steps; clinicians see the full review toolkit.
              </li>
              <li>
                <span className="font-medium text-slate-900">Fast review</span> — clear structure, consistent fields, and a
                clean dashboard.
              </li>
              <li>
                <span className="font-medium text-slate-900">Safety-forward copy</span> — no diagnosis or prescriptions.
              </li>
            </ul>
          </div>
        </section>
      </div>
    </div>
  );
}
