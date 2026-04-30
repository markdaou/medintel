"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { apiClient } from "@/lib/api";

const RESPIRATORY_SYMPTOMS = [
  "Cough",
  "Sore throat",
  "Fever",
  "Congestion",
  "Fatigue",
  "Headache",
  "Shortness of breath",
  "Wheezing",
  "Chest discomfort",
  "Loss of smell",
  "Loss of taste",
  "Runny nose",
];

const LIFESTYLE_OPTIONS = ["Smoking", "Alcohol use", "Exercise", "Diet", "Stress", "Sleep issues", "None"];

const AGE_RANGES = ["18-29", "30-39", "40-49", "50-59", "60-69", "70+"];

const STEPS = ["Complaint & symptoms", "Demographics & course", "Context & submit"];

export default function NewCasePage() {
  const router = useRouter();
  const [step, setStep] = useState(0);
  const [chiefComplaint, setChiefComplaint] = useState("");
  const [symptomKeywords, setSymptomKeywords] = useState<string[]>([]);
  const [symptomSeverity, setSymptomSeverity] = useState<Record<string, number>>({});
  const [symptomFreeText, setSymptomFreeText] = useState("");
  const [severity, setSeverity] = useState(5);
  const [durationDays, setDurationDays] = useState<number | "">("");
  const [progression, setProgression] = useState("");
  const [ageRange, setAgeRange] = useState<string>("");
  const [sex, setSex] = useState<"male" | "female" | "other" | "">("");
  const [lifestyleFactors, setLifestyleFactors] = useState<string[]>([]);
  const [existingConditions, setExistingConditions] = useState("");
  const [timelineLabel, setTimelineLabel] = useState("");
  const [timelineDay, setTimelineDay] = useState<number | "">("");
  const [aiSuggestion, setAiSuggestion] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    function onAssistantEvent(e: Event) {
      const ce = e as CustomEvent;
      const detail = ce.detail as any;
      if (!detail || typeof detail !== "object") return;
      if (detail.type === "setChiefComplaint" && typeof detail.text === "string") {
        setChiefComplaint(detail.text);
      }
      if (detail.type === "addSymptom" && typeof detail.symptom === "string") {
        const s = detail.symptom;
        setSymptomKeywords((prev) => (prev.includes(s) ? prev : [...prev, s]));
        const sev = typeof detail.severity === "number" ? detail.severity : 5;
        setSymptomSeverity((prev) => ({ ...prev, [s]: Math.max(0, Math.min(10, sev)) }));
      }
    }
    window.addEventListener("medintel:caseAssistant", onAssistantEvent as EventListener);
    return () => window.removeEventListener("medintel:caseAssistant", onAssistantEvent as EventListener);
  }, []);

  const toggleSymptom = (s: string) => {
    setSymptomKeywords((prev) => (prev.includes(s) ? prev.filter((x) => x !== s) : [...prev, s]));
    setSymptomSeverity((prev) => {
      if (s in prev) {
        const next = { ...prev };
        delete next[s];
        return next;
      }
      return { ...prev, [s]: 5 };
    });
  };
  const toggleLifestyle = (s: string) => {
    setLifestyleFactors((prev) => (prev.includes(s) ? prev.filter((x) => x !== s) : [...prev, s]));
  };

  const normalizedChiefComplaint = chiefComplaint.trim().replace(/\s+/g, " ");

  const suggestMissing = () => {
    const tips: string[] = [];
    if (!chiefComplaint.trim()) tips.push("Add a chief complaint.");
    if (symptomKeywords.length === 0 && !symptomFreeText.trim()) tips.push("Select or describe respiratory symptoms.");
    if (step >= 1 && !ageRange) tips.push("Age range helps tailor triage heuristics in this demo.");
    if (step >= 1 && durationDays === "" && !progression.trim()) tips.push("Duration and progression improve triage context.");
    setAiSuggestion(tips.length ? tips.join(" ") : null);
  };

  const handleSubmit = async () => {
    setError(null);
    setLoading(true);
    try {
      const timeline =
        timelineLabel.trim() && timelineDay !== ""
          ? [{ label: timelineLabel.trim(), day_offset: Number(timelineDay) }]
          : [];
      const severityLines =
        symptomKeywords.length > 0
          ? `\n\nSymptom severity (0–10):\n${symptomKeywords
              .map((s) => `- ${s}: ${symptomSeverity[s] ?? 5}/10`)
              .join("\n")}`
          : "";
      const freeText = (symptomFreeText.trim() || "") + severityLines;
      const { data } = await apiClient.post("/cases/submit", {
        chief_complaint: normalizedChiefComplaint || "No chief complaint provided",
        symptom_keywords: symptomKeywords,
        symptom_free_text: freeText.trim() || undefined,
        severity: Number(severity),
        duration_days: durationDays === "" ? undefined : Number(durationDays),
        progression: progression.trim() || undefined,
        lifestyle_factors: lifestyleFactors,
        existing_conditions_mentioned: existingConditions
          .split(",")
          .map((s) => s.trim())
          .filter(Boolean),
        timeline_events: timeline,
        has_attachments: false,
        age_range: ageRange || undefined,
        sex: sex || undefined,
      });
      router.push(`/patient/history/${data.id}`);
    } catch (err: unknown) {
      const detail =
        err && typeof err === "object" && "response" in err
          ? (err as { response?: { data?: { detail?: string } } }).response?.data?.detail
          : null;
      setError(Array.isArray(detail) ? detail[0] : detail || "Submission failed.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="mi-card p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h3 className="text-sm font-semibold text-slate-900">New respiratory case</h3>
            <p className="mt-1 text-sm text-muted">
              Scoped to adult respiratory / flu-like complaints. Decision-support only — not diagnosis or treatment.
            </p>
          </div>
          <span className="mi-badge">Step {step + 1} / {STEPS.length}</span>
        </div>

        <div className="mt-4 flex flex-wrap gap-2">
        {STEPS.map((label, i) => (
          <button
            key={label}
            type="button"
            onClick={() => setStep(i)}
            className={`rounded-xl px-3 py-2 text-xs font-semibold transition-colors ${
              step === i ? "bg-primary-soft text-primary border border-primary/10" : "bg-white/50 text-slate-700 hover:bg-white/70 border border-border/60"
            }`}
          >
            {label}
          </button>
        ))}
        </div>
      </div>

      <div className="mi-card p-6">
        {step === 0 && (
          <>
            <h3 className="text-sm font-semibold text-slate-900 mb-2">Chief complaint</h3>
            <textarea
              value={chiefComplaint}
              onChange={(e) => setChiefComplaint(e.target.value)}
              placeholder="e.g. Cough and fever for three days, worse at night."
              className="mi-input mb-4 min-h-[90px]"
              rows={3}
            />
            <h3 className="text-sm font-semibold text-slate-900 mb-2">Respiratory symptom checklist</h3>
            <div className="mb-4 flex flex-wrap gap-2">
              {RESPIRATORY_SYMPTOMS.map((s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => toggleSymptom(s)}
                  className={`rounded-full px-3 py-1.5 text-xs font-semibold transition-colors ${
                    symptomKeywords.includes(s)
                      ? "bg-pastel-green/40 text-slate-900 border border-pastel-green-dark/40"
                      : "bg-white/60 text-slate-700 hover:bg-white border border-border/60"
                  }`}
                >
                  {s}
                </button>
              ))}
            </div>
            {symptomKeywords.length > 0 && (
              <div className="mb-4 rounded-2xl border border-border/60 bg-white/60 p-4">
                <div className="text-xs font-semibold text-slate-900">Rate your symptoms (0–10)</div>
                <div className="mt-3 space-y-3">
                  {symptomKeywords.map((s) => (
                    <div key={s} className="grid gap-2 sm:grid-cols-[160px,1fr,44px] sm:items-center">
                      <div className="text-xs font-medium text-slate-800">{s}</div>
                      <input
                        type="range"
                        min={0}
                        max={10}
                        value={symptomSeverity[s] ?? 5}
                        onChange={(e) =>
                          setSymptomSeverity((prev) => ({ ...prev, [s]: Number(e.target.value) }))
                        }
                      />
                      <span className="mi-badge justify-self-start sm:justify-self-end">{symptomSeverity[s] ?? 5}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}
            <textarea
              value={symptomFreeText}
              onChange={(e) => setSymptomFreeText(e.target.value)}
              placeholder="Free text: cough dry vs productive, wheeze, chest tightness, sick contacts, etc."
              className="mi-input min-h-[90px]"
              rows={3}
            />
          </>
        )}

        {step === 1 && (
          <>
            <h3 className="text-sm font-semibold text-slate-900 mb-2">Overall severity (1–10)</h3>
            <div className="mb-4 flex items-center gap-3">
              <input
                type="range"
                min={1}
                max={10}
                value={severity}
                onChange={(e) => setSeverity(Number(e.target.value))}
                className="flex-1"
              />
              <span className="mi-badge">{severity}</span>
            </div>
            <h3 className="text-sm font-semibold text-slate-900 mb-2">Age range (optional)</h3>
            <select
              value={ageRange}
              onChange={(e) => setAgeRange(e.target.value)}
              className="mb-4 w-full max-w-sm rounded-xl border border-border bg-white/70 px-3 py-2 text-sm outline-none focus:border-primary focus:ring-4 focus:ring-primary/10"
            >
              <option value="">Prefer not to say</option>
              {AGE_RANGES.map((a) => (
                <option key={a} value={a}>
                  {a}
                </option>
              ))}
            </select>
            <h3 className="text-sm font-semibold text-slate-900 mb-2">Sex (optional)</h3>
            <select
              value={sex}
              onChange={(e) => setSex(e.target.value as "male" | "female" | "other" | "")}
              className="mb-4 w-full max-w-sm rounded-xl border border-border bg-white/70 px-3 py-2 text-sm outline-none focus:border-primary focus:ring-4 focus:ring-primary/10"
            >
              <option value="">Prefer not to say</option>
              <option value="male">Male</option>
              <option value="female">Female</option>
              <option value="other">Other / prefer not to specify</option>
            </select>
            <h3 className="text-sm font-semibold text-slate-900 mb-2">Duration (days)</h3>
            <input
              type="number"
              min={0}
              value={durationDays}
              onChange={(e) => setDurationDays(e.target.value === "" ? "" : Number(e.target.value))}
              placeholder="e.g. 3"
              className="mi-input mb-4 max-w-xs"
            />
            <h3 className="text-sm font-semibold text-slate-900 mb-2">Progression</h3>
            <textarea
              value={progression}
              onChange={(e) => setProgression(e.target.value)}
              placeholder="Getting better, worse, or stable? New wheeze, fever spike, etc."
              className="mi-input mb-4 min-h-[70px]"
              rows={2}
            />
            <h3 className="text-sm font-semibold text-slate-900 mb-2">Optional timeline event</h3>
            <div className="flex flex-wrap gap-2 mb-2">
              <input
                type="text"
                value={timelineLabel}
                onChange={(e) => setTimelineLabel(e.target.value)}
                placeholder="Label (e.g. fever started)"
                className="mi-input flex-1 min-w-[160px]"
              />
              <input
                type="number"
                value={timelineDay}
                onChange={(e) => setTimelineDay(e.target.value === "" ? "" : Number(e.target.value))}
                placeholder="Day offset"
                className="mi-input w-40"
              />
            </div>
            <p className="text-[11px] text-muted">
              Example: “Fever started”, day offset -2 (two days ago).
            </p>
          </>
        )}

        {step === 2 && (
          <>
            <h3 className="text-sm font-semibold text-slate-900 mb-2">Lifestyle / exposures</h3>
            <div className="mb-4 flex flex-wrap gap-2">
              {LIFESTYLE_OPTIONS.map((s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => toggleLifestyle(s)}
                  className={`rounded-full px-3 py-1.5 text-xs font-semibold transition-colors ${
                    lifestyleFactors.includes(s)
                      ? "bg-pastel-green/40 text-slate-900 border border-pastel-green-dark/40"
                      : "bg-white/60 text-slate-700 hover:bg-white border border-border/60"
                  }`}
                >
                  {s}
                </button>
              ))}
            </div>
            <h3 className="text-sm font-semibold text-slate-900 mb-2">Conditions (comma-separated)</h3>
            <input
              type="text"
              value={existingConditions}
              onChange={(e) => setExistingConditions(e.target.value)}
              placeholder="e.g. Asthma, seasonal allergies"
              className="mi-input"
            />
            <p className="mt-2 text-[11px] text-muted">
              Keep it brief — this improves the demo’s local rule explanations.
            </p>
          </>
        )}

        {aiSuggestion && (
          <div className="mt-4 mi-alert mi-alert-warn">
            Intake tips: {aiSuggestion}
          </div>
        )}

        <div className="mt-6 flex justify-between">
          <button
            type="button"
            onClick={() => suggestMissing()}
            className="mi-btn-secondary h-10 px-4"
          >
            Suggest missing info
          </button>
          {step < STEPS.length - 1 ? (
            <button
              type="button"
              onClick={() => setStep(step + 1)}
              className="mi-btn h-10 px-5"
            >
              Next
            </button>
          ) : (
            <button
              type="button"
              onClick={handleSubmit}
              disabled={loading || !normalizedChiefComplaint}
              className="mi-btn h-10 px-5"
            >
              {loading ? "Submitting..." : "Submit case"}
            </button>
          )}
        </div>
      </div>

      {error && (
        <div className="rounded-xl border border-urgency-emergency/30 bg-urgency-emergency/5 px-3 py-2 text-sm text-urgency-emergency">
          {error}
        </div>
      )}
    </div>
  );
}
