"use client";

import { useCallback, useEffect, useMemo, useState } from "react";

type Phase = {
  key: "in" | "hold" | "out";
  label: string;
  hint: string;
  ms: number;
};

const PHASES: Phase[] = [
  {
    key: "in",
    label: "Breathe in",
    hint: "Through your nose · slow and steady",
    ms: 4000,
  },
  {
    key: "hold",
    label: "Hold",
    hint: "Gentle pause — stay relaxed",
    ms: 2500,
  },
  {
    key: "out",
    label: "Breathe out",
    hint: "Unwind · slower than your inhale",
    ms: 5500,
  },
];

/** progressRatio = remaining / duration → high at phase start */
function phaseScale(phase: Phase, progressRatio: number): number {
  const t = Math.max(0, Math.min(1, progressRatio));
  switch (phase.key) {
    case "in":
      return 0.72 + (1 - t) * (1.08 - 0.72);
    case "hold":
      return 1.08;
    case "out":
      return 1.08 - (1 - t) * (1.08 - 0.74);
    default:
      return 0.9;
  }
}

const STEP_LABELS: Record<Phase["key"], string> = {
  in: "In",
  hold: "Hold",
  out: "Out",
};

export function LandingBreathingExercise() {
  const [running, setRunning] = useState(false);
  const [phaseIdx, setPhaseIdx] = useState(0);
  const [remainMs, setRemainMs] = useState(0);

  const phase = PHASES[phaseIdx % PHASES.length];
  const duration = phase.ms;

  const totalCycleSec = useMemo(() => Math.round(PHASES.reduce((s, p) => s + p.ms, 0) / 1000), []);

  const stop = useCallback(() => {
    setRunning(false);
    setPhaseIdx(0);
    setRemainMs(0);
  }, []);

  const start = useCallback(() => {
    setPhaseIdx(0);
    setRemainMs(PHASES[0].ms);
    setRunning(true);
  }, []);

  useEffect(() => {
    if (!running) return;

    const dur = PHASES[phaseIdx].ms;
    setRemainMs(dur);
    const startTs = Date.now();

    const iv = window.setInterval(() => {
      const left = Math.max(0, dur - (Date.now() - startTs));
      setRemainMs(left);
      if (left <= 15) {
        clearInterval(iv);
        setPhaseIdx((i) => (i + 1) % PHASES.length);
      }
    }, 40);

    return () => clearInterval(iv);
  }, [running, phaseIdx]);

  const progressRatio = duration > 0 ? remainMs / duration : 0;
  const scale = running ? phaseScale(phase, progressRatio) : 0.88;
  const secLeft = running ? Math.max(1, Math.ceil(remainMs / 1000)) : 0;

  const ringProgress =
    phase.key === "hold" ? 1 : phase.key === "in" ? progressRatio : 1 - progressRatio;

  const activeStepNum = PHASES.findIndex((p) => p.key === phase.key) + 1;

  const orbBg = !running
    ? "linear-gradient(155deg, #cbd5e1 0%, #e2e8f0 100%)"
    : phase.key === "out"
      ? "linear-gradient(155deg, #1d4ed8 0%, #2563eb 48%, #60a5fa 100%)"
      : phase.key === "hold"
        ? "linear-gradient(145deg, #60a5fa 0%, #93c5fd 52%, #bfdbfe 100%)"
        : "linear-gradient(155deg, #3b82f6 6%, #60a5fa 48%, #93c5fd 100%)";

  return (
    <div
      className="mi-rise mi-soft-border-glow mi-card relative isolate overflow-hidden border-white/70 bg-gradient-to-br from-white/[0.88] via-primary-soft/30 to-pastel-blue/25 shadow-soft-xl backdrop-blur-xl"
      style={{ animationDelay: "120ms" }}
    >
      <div className="pointer-events-none absolute -right-24 -top-28 h-[200px] w-[200px] rounded-full bg-primary/12 blur-3xl" />
      <div className="pointer-events-none absolute -bottom-28 -left-20 h-[190px] w-[190px] rounded-full bg-pastel-green/25 blur-3xl" />

      <div className="relative border-b border-border/55 bg-white/40 px-[1.125rem] py-4 backdrop-blur-[2px]">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-primary">Mini lung break</p>
            <p className="mt-2 text-[15px] font-semibold leading-snug tracking-tight text-slate-800 sm:text-[16px]">
              A quick breathing rhythm to settle your chest—relaxing pause, not a medical lung check.
            </p>
          </div>
          <span className="inline-flex shrink-0 items-center rounded-full border border-primary/20 bg-white/65 px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wide text-primary backdrop-blur">
            {running ? `Cue ${activeStepNum}/3` : `${totalCycleSec}s loop`}
          </span>
        </div>
      </div>

      <div className="relative flex flex-col items-center px-[1.125rem] pb-7 pt-5">
        <span className="sr-only" aria-live="polite">
          {running ? `${phase.label}, ${secLeft} seconds remaining` : "Breathing exercise stopped."}
        </span>

        <div className="mb-5 flex gap-2 sm:gap-3" aria-hidden>
          {PHASES.map((p) => {
            const on = running && phase.key === p.key;
            return (
              <div
                key={p.key}
                className={[
                  "rounded-full px-3 py-1 text-[10px] font-bold uppercase tracking-[0.14em] transition-colors duration-300",
                  on ? "bg-primary text-white shadow-md" : running ? "bg-white/55 text-muted" : "bg-white/40 text-muted",
                ].join(" ")}
              >
                {STEP_LABELS[p.key]}
              </div>
            );
          })}
        </div>

        <div className="relative mx-auto mb-8 flex h-[232px] w-[232px] max-w-[min(100%,280px)] items-center justify-center sm:h-[252px] sm:w-[252px]">
          <svg className="absolute inset-0 h-full w-full -rotate-90" viewBox="0 0 100 100" aria-hidden>
            <circle
              cx="50"
              cy="50"
              r="44"
              fill="none"
              className="text-border"
              stroke="currentColor"
              strokeWidth="3"
              opacity={0.45}
            />
            <circle
              cx="50"
              cy="50"
              r="44"
              fill="none"
              className="text-primary transition-[stroke-dashoffset] duration-100 ease-linear"
              stroke="currentColor"
              strokeWidth="3"
              strokeLinecap="round"
              strokeDasharray={276}
              strokeDashoffset={276 * (1 - 0.1 - ringProgress * 0.9)}
              opacity={running ? 1 : 0.35}
            />
          </svg>

          <div
            className={`relative flex h-[142px] w-[142px] items-center justify-center rounded-full bg-slate-200 transition-[transform,box-shadow] ease-out duration-700 sm:h-[150px] sm:w-[150px] ${
              running ? "shadow-[0_28px_60px_-32px_rgba(37,99,235,0.55)]" : "shadow-inner"
            }`}
            style={{
              transform: `scale(${scale})`,
              transitionDuration: `${Math.min(900, Math.max(duration * 0.2, 200))}ms`,
              backgroundImage: orbBg,
            }}
          >
            <div className="flex flex-col items-center justify-center px-3 text-center">
              {running ? (
                <>
                  <p className="text-xl font-semibold tracking-tight text-white drop-shadow-sm sm:text-[22px]">
                    {phase.label}
                  </p>
                  <p className="mt-1 font-mono text-[32px] font-bold tabular-nums text-white/95 drop-shadow-sm sm:text-[38px]">
                    {secLeft}
                  </p>
                  <p className="mt-2 max-w-[11rem] text-[11px] font-medium leading-snug text-white/92">{phase.hint}</p>
                </>
              ) : (
                <>
                  <p className="text-sm font-semibold text-slate-600">Ready?</p>
                  <p className="mt-2 text-[11px] leading-relaxed text-slate-500">Tap start for in → hold → out</p>
                </>
              )}
            </div>
          </div>
        </div>

        <div className="flex flex-col items-center gap-4">
          {!running ? (
            <button
              type="button"
              onClick={start}
              className="mi-btn mi-btn-accent mi-pressable h-11 min-w-[216px] px-8 text-sm font-semibold shadow-lg"
            >
              Start breathing exercise
            </button>
          ) : (
            <div className="flex flex-col items-center gap-2">
              <p className="text-center text-[12px] text-slate-600">
                Cycle repeats automatically — stop whenever you&apos;re done.
              </p>
              <button
                type="button"
                onClick={stop}
                className="mi-btn-secondary mi-pressable h-10 min-w-[132px] border-primary/25 px-5 text-sm font-medium text-primary"
              >
                Stop
              </button>
            </div>
          )}
        </div>

        <p className="mx-auto mt-8 max-w-md text-center text-[10.5px] leading-relaxed text-muted">
          For relaxation and focus only—not a pulmonary function assessment, symptom checker, or medical advice.
        </p>
      </div>
    </div>
  );
}
