"use client";

import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { apiClient } from "@/lib/api";
import { formatDateTimeLb } from "@/lib/datetimeLb";

type CaseDetail = {
  id: number;
  status: string;
  urgency: string | null;
  chief_complaint: string | null;
  symptom_keywords: string[];
  symptom_free_text: string | null;
  severity: number;
  duration_days: number | null;
  progression: string | null;
  final_assessment: string | null;
  follow_up_plan: string | null;
  hypotheses: Array<{ name: string; confidence?: string }> | null;
  risk_factors: string[] | null;
  next_steps: string[] | null;
  ai_confidence: number | null;
  explainability: {
    narrative_summary?: string;
    symptoms_that_mattered_most?: string[];
    red_flags?: string[];
    why_top_conditions?: string[];
    why_urgency_assigned?: string[];
    model_limitations?: string;
    safety_disclaimer?: string;
  } | null;
  created_at: string;
  closed_at: string | null;
  prescriptions: Array<{ name: string; dosage: string | null; duration: string | null; notes: string | null }>;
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

export default function CaseDetailPage() {
  const params = useParams();
  const router = useRouter();
  const id = Number(params.id);
  const [caseData, setCaseData] = useState<CaseDetail | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!id) return;
    apiClient
      .get<CaseDetail>(`/cases/${id}`)
      .then(({ data }) => setCaseData(data))
      .catch(() => setCaseData(null))
      .finally(() => setLoading(false));
  }, [id]);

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

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <button
          type="button"
          onClick={() => router.back()}
          className="text-sm text-primary hover:underline"
        >
          ← Back
        </button>
        <div className="flex flex-wrap items-center gap-2">
          <span className="mi-badge border-primary/30 bg-primary-soft/60 font-semibold text-primary">
            Case #{caseData.id}
          </span>
          <span className={`mi-badge ${caseData.urgency ? urgencyClass[caseData.urgency] : ""}`}>
            Urgency: {caseData.urgency || "—"}
          </span>
        </div>
      </div>

      <div className="mi-card p-5">
        <h3 className="text-sm font-semibold text-slate-900 mb-2">Chief complaint</h3>
        <p className="text-sm text-slate-700">{caseData.chief_complaint || "—"}</p>
        {caseData.symptom_keywords?.length > 0 && (
          <p className="mt-2 text-xs text-muted">Symptoms: {caseData.symptom_keywords.join(", ")}</p>
        )}
        {caseData.symptom_free_text && (
          <p className="mt-1 text-xs text-slate-600">{caseData.symptom_free_text}</p>
        )}
        <p className="mt-2 text-xs text-muted">
          Severity {caseData.severity}/10
          {caseData.duration_days != null && ` · Duration ${caseData.duration_days} days`}
          {caseData.progression && ` · ${caseData.progression}`}
        </p>
        <p className="mt-1 text-xs text-muted">
          Status: {caseData.status}
          {" · "}Submitted {formatDateTimeLb(caseData.created_at)}
          {caseData.closed_at && ` · Closed ${formatDateTimeLb(caseData.closed_at)}`}
        </p>
      </div>

      {caseData.risk_factors && caseData.risk_factors.length > 0 && (
        <div className="mi-card p-5">
          <h3 className="text-sm font-semibold text-slate-900 mb-2">Risk factors noted</h3>
          <ul className="list-disc list-inside text-sm text-slate-700">
            {caseData.risk_factors.map((r, i) => (
              <li key={i}>{r}</li>
            ))}
          </ul>
        </div>
      )}

      {caseData.next_steps && caseData.next_steps.length > 0 && (
        <div className="mi-card p-5">
          <h3 className="text-sm font-semibold text-slate-900 mb-2">Recommended next steps</h3>
          <ul className="list-disc list-inside text-sm text-slate-700">
            {caseData.next_steps.map((s, i) => (
              <li key={i}>{s}</li>
            ))}
          </ul>
        </div>
      )}

      {caseData.doctor_notes && caseData.doctor_notes.length > 0 && (
        <div className="mi-card p-5">
          <h3 className="text-sm font-semibold text-slate-900 mb-2">Doctor notes</h3>
          <ul className="space-y-2">
            {caseData.doctor_notes.map((n, i) => (
              <li key={i} className="text-sm text-slate-700 border-l-2 border-pastel-blue pl-3">
                {n.note_text}
                <span className="block text-xs text-muted">
                  {formatDateTimeLb(n.created_at)}
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}

      {caseData.final_assessment && (
        <div className="rounded-2xl border border-pastel-green-dark/40 bg-pastel-green/25 p-5">
          <h3 className="text-sm font-semibold text-slate-900 mb-2">Final assessment</h3>
          <p className="text-sm text-slate-700 whitespace-pre-wrap">{caseData.final_assessment}</p>
        </div>
      )}

      {caseData.prescriptions && caseData.prescriptions.length > 0 && (
        <div className="mi-card p-5">
          <h3 className="text-sm font-semibold text-slate-900 mb-2">Prescriptions (doctor-entered)</h3>
          <p className="text-[10px] text-muted mb-2">The decision-support engine does not generate medications.</p>
          <ul className="space-y-2">
            {caseData.prescriptions.map((p, i) => (
              <li key={i} className="text-sm text-slate-700">
                <span className="font-medium">{p.name}</span>
                {p.dosage && <span className="text-muted"> — {p.dosage}</span>}
                {p.duration && <span className="text-muted"> · {p.duration}</span>}
                {p.notes && <span className="block text-xs text-muted">{p.notes}</span>}
              </li>
            ))}
          </ul>
        </div>
      )}

      {caseData.follow_up_plan && (
        <div className="mi-card p-5">
          <h3 className="text-sm font-semibold text-slate-900 mb-2">Follow-up plan</h3>
          <p className="text-sm text-slate-700 whitespace-pre-wrap">{caseData.follow_up_plan}</p>
        </div>
      )}

      {caseData.explainability && (
        <div className="mi-card p-5 space-y-2">
          <h3 className="text-sm font-semibold text-slate-900 mb-2">Triage guidance</h3>
          {caseData.explainability.narrative_summary && (
            <p className="text-xs text-muted">{caseData.explainability.narrative_summary}</p>
          )}
          {caseData.explainability.why_urgency_assigned && caseData.explainability.why_urgency_assigned.length > 0 && (
            <div>
              <p className="text-[11px] font-medium text-slate-800">Why this urgency</p>
              <ul className="list-disc list-inside text-[11px] text-muted">
                {caseData.explainability.why_urgency_assigned.map((x, i) => (
                  <li key={i}>{x}</li>
                ))}
              </ul>
            </div>
          )}
          {caseData.explainability.safety_disclaimer && (
            <p className="text-[11px] text-urgency-high/90 font-medium">{caseData.explainability.safety_disclaimer}</p>
          )}
          {caseData.explainability.model_limitations && (
            <p className="text-[11px] text-muted">{caseData.explainability.model_limitations}</p>
          )}
        </div>
      )}
    </div>
  );
}
