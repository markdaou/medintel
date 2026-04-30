"use client";

import { useMemo, useState } from "react";

type Suggestion = { symptom: string; why: string };

const KEYWORD_MAP: Array<{ symptom: string; keywords: string[] }> = [
  { symptom: "Cough", keywords: ["cough"] },
  { symptom: "Fever", keywords: ["fever", "temperature", "hot", "chills"] },
  { symptom: "Sore throat", keywords: ["sore throat", "throat pain", "swallow"] },
  { symptom: "Congestion", keywords: ["congestion", "stuffy", "blocked nose"] },
  { symptom: "Runny nose", keywords: ["runny nose", "rhinorrhea"] },
  { symptom: "Shortness of breath", keywords: ["shortness of breath", "sob", "breathless", "can't breathe"] },
  { symptom: "Wheezing", keywords: ["wheeze", "wheezing"] },
  { symptom: "Chest discomfort", keywords: ["chest pain", "chest tightness", "chest discomfort"] },
  { symptom: "Fatigue", keywords: ["fatigue", "tired", "exhausted"] },
  { symptom: "Headache", keywords: ["headache", "head pain"] },
  { symptom: "Loss of smell", keywords: ["loss of smell", "anosmia"] },
  { symptom: "Loss of taste", keywords: ["loss of taste", "ageusia"] },
];

function dispatchCaseAssistantEvent(detail: unknown) {
  if (typeof window === "undefined") return;
  window.dispatchEvent(new CustomEvent("medintel:caseAssistant", { detail }));
}

export function CaseAssistantWidget() {
  const [open, setOpen] = useState(false);
  const [text, setText] = useState("");
  const [severity, setSeverity] = useState(5);

  const suggestions = useMemo((): Suggestion[] => {
    const t = (text || "").toLowerCase();
    if (!t.trim()) return [];
    const out: Suggestion[] = [];
    for (const item of KEYWORD_MAP) {
      const hit = item.keywords.find((k) => t.includes(k));
      if (hit) out.push({ symptom: item.symptom, why: `Matched “${hit}”.` });
    }
    return out;
  }, [text]);

  return (
    <div className="fixed bottom-4 left-4 z-50">
      {!open ? (
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="mi-btn-secondary h-10 px-4 shadow-soft-xl"
        >
          Case assistant
        </button>
      ) : (
        <div className="w-[320px] max-w-[calc(100vw-2rem)] rounded-2xl border border-border/70 bg-white/85 p-4 shadow-soft-xl backdrop-blur">
          <div className="mb-3 flex items-center justify-between gap-2">
            <div className="text-sm font-semibold text-slate-900">Case assistant</div>
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="rounded-lg px-2 py-1 text-xs font-semibold text-muted hover:bg-surface"
            >
              Close
            </button>
          </div>

          <p className="text-[11px] text-muted">
            This helper runs locally in the browser (no external API calls). Paste a symptom description and apply quick
            suggestions to the case form.
          </p>

          <textarea
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder="Example: fever and dry cough for 3 days, shortness of breath when walking…"
            className="mi-input mt-3 min-h-[86px]"
          />

          <div className="mt-3">
            <div className="flex items-center justify-between">
              <div className="text-xs font-semibold text-slate-900">Suggested severity (0–10)</div>
              <span className="mi-badge">{severity}</span>
            </div>
            <input
              type="range"
              min={0}
              max={10}
              value={severity}
              onChange={(e) => setSeverity(Number(e.target.value))}
              className="mt-2 w-full"
            />
          </div>

          <div className="mt-3 flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => dispatchCaseAssistantEvent({ type: "setChiefComplaint", text })}
              className="mi-btn-secondary h-9 px-3 text-xs"
            >
              Use as chief complaint
            </button>
          </div>

          {suggestions.length > 0 && (
            <div className="mt-3">
              <div className="text-xs font-semibold text-slate-900">Suggestions</div>
              <div className="mt-2 space-y-2">
                {suggestions.slice(0, 8).map((s) => (
                  <div key={s.symptom} className="rounded-xl border border-border/70 bg-white/70 p-3">
                    <div className="flex items-center justify-between gap-2">
                      <div className="text-xs font-semibold text-slate-900">{s.symptom}</div>
                      <button
                        type="button"
                        onClick={() =>
                          dispatchCaseAssistantEvent({
                            type: "addSymptom",
                            symptom: s.symptom,
                            severity,
                          })
                        }
                        className="mi-btn h-8 px-3 text-xs"
                      >
                        Add
                      </button>
                    </div>
                    <div className="mt-1 text-[11px] text-muted">{s.why}</div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

