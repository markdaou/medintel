"use client";

import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { apiClient } from "@/lib/api";
import { formatDateLb, formatDateTimeLb } from "@/lib/datetimeLb";

type CaseDetail = {
  id: number;
  patient_id: number;
  assigned_doctor_id: number | null;
  status: string;
  urgency: string | null;
  chief_complaint: string | null;
  symptom_keywords: string[];
  symptom_free_text: string | null;
  severity: number;
  duration_days: number | null;
  progression: string | null;
  lifestyle_factors: string[];
  existing_conditions_mentioned: string[];
  timeline_events: Array<{ label?: string; day_offset?: number }> | null;
  canonical_text: string | null;
  rule_based_flags: string[] | null;
  ml_urgency_score: number | null;
  hypotheses: Array<{
    name: string;
    confidence?: string;
    supporting_symptoms?: string[];
    contradicting_symptoms?: string[];
    similar_case_ids?: number[];
  }> | null;
  risk_factors: string[] | null;
  next_steps: string[] | null;
  ai_confidence: number | null;
  explainability: {
    narrative_summary?: string;
    red_flags?: string[];
    symptoms_that_mattered_most?: string[];
    why_top_conditions?: string[];
    why_urgency_assigned?: string[];
    model_limitations?: string;
    safety_disclaimer?: string;
    reasoning_backend?: string;
    llm_reasoning?: {
      diagnoses?: Array<{ name: string; supporting_cases?: number[]; reasoning?: string }>;
      tests?: string[];
      uncertainty?: string;
      notes?: string;
    };
    parallel_heuristic_view?: {
      diagnoses?: Array<{ name: string; supporting_cases?: number[]; reasoning?: string }>;
      tests?: string[];
      uncertainty?: string;
      notes?: string;
    };
    heuristic_validation?: {
      heuristic_hypotheses?: string[];
      llm_hypotheses?: string[];
      inconsistency_flags?: string[];
      label_overlap_notes?: string[];
      rule_trace_preview?: string[];
      urgency_from_rules?: string;
    };
  } | null;
  final_assessment: string | null;
  follow_up_plan: string | null;
  closed_at: string | null;
  created_at: string;
  prescriptions: Array<{ name: string; dosage: string | null; duration: string | null }>;
  doctor_notes: Array<{ note_text: string; created_at: string }>;
  similar_cases?: Array<{
    id: number;
    canonical_text: string | null;
    chief_complaint?: string | null;
    summary_line?: string | null;
    symptom_tags?: string[];
    similarity_note?: string | null;
    distance: number | null;
    created_at: string;
    urgency: string | null;
    status: string;
  }>;
};

const urgencyClass: Record<string, string> = {
  LOW: "text-urgency-low",
  MEDIUM: "text-urgency-medium",
  HIGH: "text-urgency-high",
  EMERGENCY: "text-urgency-emergency",
};

export default function DoctorCaseAnalysisPage() {
  const params = useParams();
  const router = useRouter();
  const id = Number(params.id);
  const [caseData, setCaseData] = useState<CaseDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [noteText, setNoteText] = useState("");
  const [addingNote, setAddingNote] = useState(false);
  const [showCloseForm, setShowCloseForm] = useState(false);
  const [finalAssessment, setFinalAssessment] = useState("");
  const [followUpPlan, setFollowUpPlan] = useState("");
  const [prescriptions, setPrescriptions] = useState<Array<{ name: string; dosage: string; duration: string }>>([
    { name: "", dosage: "", duration: "" },
  ]);
  const [closing, setClosing] = useState(false);
  const [claiming, setClaiming] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);

  useEffect(() => {
    if (!id) return;
    apiClient
      .get<CaseDetail>(`/cases/${id}`)
      .then(({ data }) => setCaseData(data))
      .catch(() => setCaseData(null))
      .finally(() => setLoading(false));
  }, [id]);

  const addNote = async () => {
    if (!noteText.trim()) return;
    setActionError(null);
    setAddingNote(true);
    try {
      const { data } = await apiClient.post(`/cases/${id}/notes`, { note_text: noteText.trim() });
      setCaseData(data);
      setNoteText("");
    } catch (e: unknown) {
      const detail = e && typeof e === "object" && "response" in e
        ? (e as { response?: { data?: { detail?: string } } }).response?.data?.detail
        : null;
      setActionError(Array.isArray(detail) ? detail[0] : detail || "Failed to add note.");
    } finally {
      setAddingNote(false);
    }
  };

  const claimCase = async () => {
    setActionError(null);
    setClaiming(true);
    try {
      const { data } = await apiClient.patch<CaseDetail>(`/cases/${id}/claim`);
      setCaseData(data);
    } catch (e: unknown) {
      const detail = e && typeof e === "object" && "response" in e
        ? (e as { response?: { data?: { detail?: string } } }).response?.data?.detail
        : null;
      setActionError(Array.isArray(detail) ? detail[0] : detail || "Failed to claim case.");
    } finally {
      setClaiming(false);
    }
  };

  const closeCase = async () => {
    if (!finalAssessment.trim() || !followUpPlan.trim()) return;
    setActionError(null);
    setClosing(true);
    try {
      const payload = {
        final_assessment: finalAssessment.trim(),
        follow_up_plan: followUpPlan.trim(),
        prescriptions: prescriptions
          .filter((p) => p.name.trim())
          .map((p) => ({ name: p.name.trim(), dosage: p.dosage.trim() || null, duration: p.duration.trim() || null })),
      };
      await apiClient.post(`/cases/${id}/close`, payload);
      const { data } = await apiClient.get<CaseDetail>(`/cases/${id}`);
      setCaseData(data);
      setShowCloseForm(false);
    } catch (e: unknown) {
      const detail = e && typeof e === "object" && "response" in e
        ? (e as { response?: { data?: { detail?: string } } }).response?.data?.detail
        : null;
      setActionError(Array.isArray(detail) ? detail[0] : detail || "Failed to close case.");
    } finally {
      setClosing(false);
    }
  };

  if (loading) {
    return (
      <div className="mi-card p-6">
        <div className="h-4 w-48 animate-pulse rounded bg-slate-200/70" />
        <div className="mt-4 space-y-2">
          <div className="h-14 animate-pulse rounded-2xl bg-slate-200/60" />
          <div className="h-14 animate-pulse rounded-2xl bg-slate-200/60" />
          <div className="h-14 animate-pulse rounded-2xl bg-slate-200/60" />
        </div>
      </div>
    );
  }
  if (!caseData) {
    return <div className="mi-empty">Case not found.</div>;
  }

  const isClosed = caseData.status === "closed";
  const isUnassigned = caseData.assigned_doctor_id == null;

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <button
          type="button"
          onClick={() => router.push("/doctor/dashboard")}
          className="text-sm text-primary hover:underline"
        >
          ← Dashboard
        </button>
        <div className="flex flex-wrap items-center gap-2">
          <span className="mi-badge border-primary/30 bg-primary-soft/60 font-semibold text-primary">
            Case #{caseData.id}
          </span>
          {isUnassigned && (
            <span className="mi-badge bg-soft-yellow/40 border-soft-yellow-dark/40 text-slate-800">
              Unassigned
            </span>
          )}
          <span className={`mi-badge ${caseData.urgency ? urgencyClass[caseData.urgency] : ""}`}>
            Urgency: {caseData.urgency || "—"}
          </span>
          {isUnassigned && (
            <button
              type="button"
              onClick={claimCase}
              disabled={claiming}
              className="mi-btn h-9 px-3 text-xs disabled:opacity-60"
            >
              {claiming ? "Claiming…" : "Claim"}
            </button>
          )}
        </div>
      </div>

      {actionError && (
        <div className="rounded-xl border border-urgency-emergency/30 bg-urgency-emergency/5 px-3 py-2 text-sm text-urgency-emergency">
          {actionError}
        </div>
      )}

      {/* Patient summary */}
      <div className="mi-card p-5">
        <div className="flex flex-wrap items-center gap-2 mb-2">
          <h3 className="text-sm font-semibold text-slate-900">Patient summary</h3>
          <span className="mi-badge">
            Status: {caseData.status}
          </span>
        </div>
        <p className="text-sm text-slate-700">{caseData.chief_complaint || "—"}</p>
        {caseData.symptom_keywords?.length > 0 && (
          <p className="mt-2 text-xs text-muted">Symptoms: {caseData.symptom_keywords.join(", ")}</p>
        )}
        {caseData.symptom_free_text && (
          <p className="mt-1 text-xs text-slate-600">{caseData.symptom_free_text}</p>
        )}
        <p className="mt-2 text-xs text-muted">
          Severity {caseData.severity}/10
          {caseData.duration_days != null && ` · ${caseData.duration_days} days`}
          {caseData.progression && ` · ${caseData.progression}`}
        </p>
        {caseData.lifestyle_factors?.length > 0 && (
          <p className="mt-1 text-xs text-muted">Lifestyle: {caseData.lifestyle_factors.join(", ")}</p>
        )}
        {caseData.existing_conditions_mentioned?.length > 0 && (
          <p className="mt-1 text-xs text-muted">Conditions: {caseData.existing_conditions_mentioned.join(", ")}</p>
        )}
      </div>

      {/* Symptoms timeline */}
      {caseData.timeline_events && caseData.timeline_events.length > 0 && (
        <div className="mi-card p-5">
          <h3 className="text-sm font-semibold text-slate-900 mb-2">Symptoms timeline</h3>
          <ul className="space-y-1 text-sm">
            {caseData.timeline_events.map((ev, i) => (
              <li key={i}>
                {ev.label ?? "Event"} (day {ev.day_offset ?? "?"})
              </li>
            ))}
          </ul>
        </div>
      )}

      {/* Urgency & risk factors */}
      <div className="mi-card p-5">
        <h3 className="text-sm font-semibold text-slate-900 mb-2">Urgency & risk factors</h3>
        <p className="text-sm">
          Urgency: <span className={caseData.urgency ? urgencyClass[caseData.urgency] : ""}>{caseData.urgency || "—"}</span>
          {caseData.ml_urgency_score != null && (
            <span className="ml-2 text-xs text-muted">ML score: {(caseData.ml_urgency_score * 100).toFixed(0)}%</span>
          )}
        </p>
        {caseData.rule_based_flags?.length ? (
          <ul className="mt-2 list-disc list-inside text-xs text-slate-600">
            {caseData.rule_based_flags.map((f, i) => (
              <li key={i}>{f}</li>
            ))}
          </ul>
        ) : null}
        {caseData.risk_factors?.length ? (
          <p className="mt-2 text-xs text-slate-600">Risk factors: {caseData.risk_factors.join("; ")}</p>
        ) : null}
      </div>

      {/* Possible conditions */}
      {caseData.hypotheses && caseData.hypotheses.length > 0 && (
        <div className="mi-card p-5">
          <h3 className="text-sm font-semibold text-slate-900 mb-2">Possible conditions (ranked)</h3>
          <ul className="space-y-2">
            {caseData.hypotheses.map((h, i) => (
              <li key={i} className="text-sm">
                <span className="font-medium">{h.name}</span>
                {h.confidence && <span className="ml-2 text-xs text-muted">({h.confidence})</span>}
                {h.supporting_symptoms?.length ? (
                  <p className="text-xs text-muted mt-0.5">Supporting: {h.supporting_symptoms.join(", ")}</p>
                ) : null}
                {h.contradicting_symptoms?.length ? (
                  <p className="text-xs text-muted">Contradicting: {h.contradicting_symptoms.join(", ")}</p>
                ) : null}
              </li>
            ))}
          </ul>
          <p className="mt-2 text-[11px] text-muted">For decision support only. Not a diagnosis.</p>
        </div>
      )}

      {/* Recommended next steps */}
      {caseData.next_steps && caseData.next_steps.length > 0 && (
        <div className="rounded-2xl border border-pastel-green-dark/40 bg-pastel-green/25 p-5">
          <h3 className="text-sm font-semibold text-slate-900 mb-2">Recommended next steps</h3>
          <ul className="list-disc list-inside text-sm text-slate-700">
            {caseData.next_steps.map((s, i) => (
              <li key={i}>{s}</li>
            ))}
          </ul>
        </div>
      )}

      {/* AI confidence & explainability */}
      <div className="mi-card p-5 space-y-2">
        <h3 className="text-sm font-semibold text-slate-900 mb-2">AI confidence & explainability (local-first)</h3>
        {caseData.ai_confidence != null && (
          <p className="text-sm text-slate-700">Heuristic confidence score: {(caseData.ai_confidence * 100).toFixed(0)}%</p>
        )}
        {caseData.explainability?.narrative_summary && (
          <p className="mt-2 text-xs text-muted">{caseData.explainability.narrative_summary}</p>
        )}
        {caseData.explainability?.red_flags?.length ? (
          <div>
            <p className="text-[11px] font-medium text-slate-800">Red-flag phrases / rules</p>
            <ul className="list-disc list-inside text-[11px] text-muted">
              {caseData.explainability.red_flags.map((r, i) => (
                <li key={i}>{r}</li>
              ))}
            </ul>
          </div>
        ) : null}
        {caseData.explainability?.why_urgency_assigned?.length ? (
          <div>
            <p className="text-[11px] font-medium text-slate-800">Why urgency was assigned</p>
            <ul className="list-disc list-inside text-[11px] text-muted">
              {caseData.explainability.why_urgency_assigned.map((r, i) => (
                <li key={i}>{r}</li>
              ))}
            </ul>
          </div>
        ) : null}
        {caseData.explainability?.why_top_conditions?.length ? (
          <div>
            <p className="text-[11px] font-medium text-slate-800">Why top hypotheses ranked</p>
            <ul className="list-disc list-inside text-[11px] text-muted">
              {caseData.explainability.why_top_conditions.map((r, i) => (
                <li key={i}>{r}</li>
              ))}
            </ul>
          </div>
        ) : null}
        {caseData.explainability?.symptoms_that_mattered_most?.length ? (
          <p className="mt-1 text-xs text-muted">
            Symptoms that mattered most: {caseData.explainability.symptoms_that_mattered_most.join(", ")}
          </p>
        ) : null}
        {caseData.explainability?.safety_disclaimer && (
          <p className="text-[11px] text-urgency-high/90 font-medium">{caseData.explainability.safety_disclaimer}</p>
        )}
        {caseData.explainability?.model_limitations && (
          <p className="mt-2 text-[11px] text-muted">{caseData.explainability.model_limitations}</p>
        )}

        {caseData.explainability?.reasoning_backend && (
          <p className="mt-3 rounded-xl border border-primary/15 bg-primary-soft/40 px-3 py-2 text-[11px] font-medium text-primary">
            Reasoning path: {caseData.explainability.reasoning_backend.replace(/_/g, " ")}
          </p>
        )}

        {caseData.explainability?.llm_reasoning?.diagnoses &&
          caseData.explainability.llm_reasoning.diagnoses.length > 0 && (
            <div className="mt-4 rounded-2xl border border-border/70 bg-white/65 p-4">
              <h4 className="text-xs font-semibold uppercase tracking-wide text-slate-800">
                Structured reasoning (embedded memory only)
              </h4>
              <ul className="mt-2 space-y-3 text-[11px] text-slate-700">
                {caseData.explainability.llm_reasoning.diagnoses.map((d, i) => (
                  <li key={i} className="rounded-xl border border-border/55 bg-background/90 px-3 py-2">
                    <p className="font-semibold text-slate-900">
                      {i + 1}. {d.name}{" "}
                      {Array.isArray(d.supporting_cases) && d.supporting_cases.length ? (
                        <span className="font-normal text-muted">
                          · cases{" "}
                          {d.supporting_cases.map((id) => (
                            <span key={id}>#{id} </span>
                          ))}
                        </span>
                      ) : null}
                    </p>
                    {d.reasoning && <p className="mt-1 text-muted leading-relaxed">{d.reasoning}</p>}
                  </li>
                ))}
              </ul>
              {caseData.explainability.llm_reasoning.uncertainty && (
                <p className="mt-3 text-[11px] text-muted italic">
                  Uncertainty note: {caseData.explainability.llm_reasoning.uncertainty}
                </p>
              )}
              {caseData.explainability.llm_reasoning.notes && (
                <p className="mt-1 text-[11px] text-muted">{caseData.explainability.llm_reasoning.notes}</p>
              )}
              {caseData.explainability.llm_reasoning.tests?.length ? (
                <div className="mt-3">
                  <p className="text-[11px] font-medium text-slate-800">Suggested evaluations / precautions</p>
                  <ul className="mt-1 list-disc list-inside text-[11px] text-muted">
                    {caseData.explainability.llm_reasoning.tests.slice(0, 12).map((t, j) => (
                      <li key={j}>{t}</li>
                    ))}
                  </ul>
                </div>
              ) : null}
            </div>
          )}

        {caseData.explainability?.heuristic_validation?.inconsistency_flags?.length ? (
          <div className="mt-4 rounded-2xl border border-soft-yellow-dark/50 bg-soft-yellow/25 px-4 py-3">
            <p className="text-[11px] font-semibold text-slate-900">Heuristic ↔ model cross-check</p>
            <ul className="mt-2 list-disc list-inside text-[11px] text-slate-700">
              {caseData.explainability.heuristic_validation.inconsistency_flags.map((fl, idx) => (
                <li key={idx}>{fl}</li>
              ))}
            </ul>
          </div>
        ) : null}
      </div>

      {caseData.similar_cases && caseData.similar_cases.length > 0 && (
        <div className="mi-card p-5">
          <h3 className="text-sm font-semibold text-slate-900 mb-2">Similar cases (retrieval)</h3>
          <p className="text-[11px] text-muted mb-3">
            Educational decision-support only. Similarity is based on text embeddings and may not reflect clinical similarity.
          </p>
          <ul className="space-y-2 text-sm">
            {caseData.similar_cases.map((sc) => (
              <li key={sc.id} className="rounded-2xl border border-border/70 bg-white/70 px-4 py-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-semibold text-slate-900">Case #{sc.id}</span>
                  <span className="text-xs text-muted">
                    {sc.distance != null ? `distance ${sc.distance.toFixed(4)}` : "distance —"}
                  </span>
                </div>
                {sc.chief_complaint && (
                  <p className="mt-2 text-xs font-medium text-slate-800">{sc.chief_complaint}</p>
                )}
                {sc.summary_line && (
                  <p className="mt-1 text-xs text-slate-600 whitespace-pre-wrap">{sc.summary_line}</p>
                )}
                {sc.symptom_tags && sc.symptom_tags.length > 0 && (
                  <p className="mt-1 text-[11px] text-muted">Symptoms: {sc.symptom_tags.join(", ")}</p>
                )}
                {sc.similarity_note && <p className="mt-1 text-[10px] text-muted italic">{sc.similarity_note}</p>}
                <div className="mt-1 flex flex-wrap gap-2 text-[11px] text-muted">
                  {sc.urgency && <span>Urgency: {sc.urgency}</span>}
                  <span>Status: {sc.status}</span>
                  <span>Created {formatDateLb(sc.created_at)}</span>
                </div>
              </li>
            ))}
          </ul>
        </div>
      )}

      {/* Doctor notes */}
      <div className="mi-card p-5">
        <h3 className="text-sm font-semibold text-slate-900 mb-2">Follow-up notes</h3>
        {caseData.doctor_notes?.length ? (
          <ul className="space-y-2 mb-4">
            {caseData.doctor_notes.map((n, i) => (
              <li key={i} className="text-sm text-slate-700 border-l-2 border-pastel-blue pl-3">
                {n.note_text}
                <span className="block text-xs text-muted">{formatDateTimeLb(n.created_at)}</span>
              </li>
            ))}
          </ul>
        ) : null}
        {!isClosed && (
          <div>
            <div className="flex gap-2">
              <textarea
                value={noteText}
                onChange={(e) => setNoteText(e.target.value)}
                placeholder={isUnassigned ? "Claim the case to add notes…" : "Add a note..."}
                className="mi-input flex-1 min-h-[70px] disabled:opacity-60"
                rows={2}
                disabled={isUnassigned}
              />
              <button
                type="button"
                onClick={addNote}
                disabled={isUnassigned || addingNote || !noteText.trim()}
                className="mi-btn h-10 px-4 disabled:opacity-60"
              >
                Add note
              </button>
            </div>
            {isUnassigned && (
              <p className="mt-1 text-xs text-muted">This case is unassigned. Claim it to add notes or close it.</p>
            )}
          </div>
        )}
      </div>

      {/* Case closure */}
      {isClosed ? (
        <div className="rounded-2xl border border-pastel-green-dark/40 bg-pastel-green/25 p-5">
          <h3 className="text-sm font-semibold text-slate-900 mb-2">Case closed</h3>
          {caseData.final_assessment && (
            <p className="text-sm text-slate-700 whitespace-pre-wrap">{caseData.final_assessment}</p>
          )}
          {caseData.prescriptions?.length ? (
            <ul className="mt-2 text-sm">
              {caseData.prescriptions.map((p, i) => (
                <li key={i}>{p.name} {p.dosage && `— ${p.dosage}`} {p.duration && `· ${p.duration}`}</li>
              ))}
            </ul>
          ) : null}
          {caseData.follow_up_plan && (
            <p className="mt-2 text-sm text-slate-700 whitespace-pre-wrap">{caseData.follow_up_plan}</p>
          )}
          <p className="mt-2 text-xs text-muted">Closed {caseData.closed_at ? formatDateTimeLb(caseData.closed_at) : ""}</p>
        </div>
      ) : (
        <>
          {!showCloseForm ? (
            <button
              type="button"
              onClick={() => setShowCloseForm(true)}
              disabled={isUnassigned}
              className="mi-btn h-10 px-5 disabled:opacity-60"
            >
              Close case
            </button>
          ) : (
            <div className="mi-card p-5 space-y-4">
              <h3 className="text-sm font-semibold text-slate-900">Close case</h3>
              <div>
                <label className="block text-xs text-muted mb-1">Final assessment</label>
                <textarea
                  value={finalAssessment}
                  onChange={(e) => setFinalAssessment(e.target.value)}
                  className="mi-input min-h-[120px]"
                  rows={4}
                  required
                />
              </div>
              <div>
                <label className="block text-xs text-muted mb-1">Follow-up plan</label>
                <textarea
                  value={followUpPlan}
                  onChange={(e) => setFollowUpPlan(e.target.value)}
                  className="mi-input min-h-[100px]"
                  rows={3}
                  required
                />
              </div>
              <div>
                <label className="block text-xs text-muted mb-1">
                  Prescriptions — <span className="font-medium text-slate-800">doctor-entered only</span> (never
                  AI-generated)
                </label>
                <p className="text-[10px] text-muted mb-2">Leave blank when no medications apply at closure.</p>
                {prescriptions.map((p, i) => (
                  <div key={i} className="flex gap-2 mb-2">
                    <input
                      value={p.name}
                      onChange={(e) => {
                        const next = [...prescriptions];
                        next[i] = { ...next[i], name: e.target.value };
                        setPrescriptions(next);
                      }}
                      placeholder="Medication name"
                      className="mi-input flex-1"
                    />
                    <input
                      value={p.dosage}
                      onChange={(e) => {
                        const next = [...prescriptions];
                        next[i] = { ...next[i], dosage: e.target.value };
                        setPrescriptions(next);
                      }}
                      placeholder="Dosage"
                      className="mi-input w-32"
                    />
                    <input
                      value={p.duration}
                      onChange={(e) => {
                        const next = [...prescriptions];
                        next[i] = { ...next[i], duration: e.target.value };
                        setPrescriptions(next);
                      }}
                      placeholder="Duration"
                      className="mi-input w-32"
                    />
                  </div>
                ))}
                <button
                  type="button"
                  onClick={() => setPrescriptions([...prescriptions, { name: "", dosage: "", duration: "" }])}
                  className="text-xs text-primary hover:underline"
                >
                  + Add prescription
                </button>
              </div>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setShowCloseForm(false)}
                  className="mi-btn-secondary h-10 px-4"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={closeCase}
                  disabled={closing || !finalAssessment.trim() || !followUpPlan.trim()}
                  className="mi-btn h-10 px-5 disabled:opacity-60"
                >
                  {closing ? "Closing..." : "Mark case closed"}
                </button>
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}
