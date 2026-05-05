"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { apiClient } from "@/lib/api";
import { formatDateLb } from "@/lib/datetimeLb";

type CaseItem = {
  id: number;
  patient_id: number;
  assigned_doctor_id: number | null;
  chief_complaint: string | null;
  status: string;
  urgency: string | null;
  severity: number;
  created_at: string;
};

const urgencyStyles: Record<string, string> = {
  LOW: "bg-urgency-low/20 text-urgency-low",
  MEDIUM: "bg-urgency-medium/20 text-urgency-medium",
  HIGH: "bg-urgency-high/20 text-urgency-high",
  EMERGENCY: "bg-urgency-emergency/20 text-urgency-emergency",
};

export default function DoctorDashboardPage() {
  const [cases, setCases] = useState<CaseItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [urgencyFilter, setUrgencyFilter] = useState<string>("");
  const [statusFilter, setStatusFilter] = useState<string>("");
  const [assignmentFilter, setAssignmentFilter] = useState<"unassigned" | "mine" | "all">("all");
  const [claimingId, setClaimingId] = useState<number | null>(null);

  useEffect(() => {
    setLoading(true);
    const params = new URLSearchParams();
    if (urgencyFilter) params.set("urgency", urgencyFilter);
    if (statusFilter) params.set("status", statusFilter);
    params.set("assignment", assignmentFilter);
    apiClient
      .get<CaseItem[]>(`/cases?${params.toString()}`)
      .then(({ data }) => setCases(data))
      .catch(() => setCases([]))
      .finally(() => setLoading(false));
  }, [urgencyFilter, statusFilter, assignmentFilter]);

  const claimCase = async (caseId: number) => {
    setClaimingId(caseId);
    try {
      await apiClient.patch(`/cases/${caseId}/claim`);
      const params = new URLSearchParams();
      if (urgencyFilter) params.set("urgency", urgencyFilter);
      if (statusFilter) params.set("status", statusFilter);
      params.set("assignment", assignmentFilter);
      const { data } = await apiClient.get<CaseItem[]>(`/cases?${params.toString()}`);
      setCases(data);
    } finally {
      setClaimingId(null);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h3 className="text-sm font-semibold text-slate-900">Case queue</h3>
          <p className="mt-1 text-sm text-muted">
            Filter by assignment, urgency, and status. Claim unassigned cases to begin review.
          </p>
        </div>
      </div>

      <div className="mi-card p-4">
        <div className="flex flex-wrap gap-2">
        <select
          value={assignmentFilter}
          onChange={(e) => setAssignmentFilter(e.target.value as "unassigned" | "mine" | "all")}
          className="h-9 rounded-xl border border-border bg-white/70 px-3 text-sm text-slate-900 outline-none focus:border-primary focus:ring-4 focus:ring-primary/10"
        >
          <option value="all">All cases</option>
          <option value="unassigned">Unassigned</option>
          <option value="mine">Mine</option>
        </select>
        <select
          value={urgencyFilter}
          onChange={(e) => setUrgencyFilter(e.target.value)}
          className="h-9 rounded-xl border border-border bg-white/70 px-3 text-sm text-slate-900 outline-none focus:border-primary focus:ring-4 focus:ring-primary/10"
        >
          <option value="">All urgency</option>
          <option value="LOW">LOW</option>
          <option value="MEDIUM">MEDIUM</option>
          <option value="HIGH">HIGH</option>
          <option value="EMERGENCY">EMERGENCY</option>
        </select>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="h-9 rounded-xl border border-border bg-white/70 px-3 text-sm text-slate-900 outline-none focus:border-primary focus:ring-4 focus:ring-primary/10"
        >
          <option value="">All status</option>
          <option value="open">Open</option>
          <option value="reviewed">Reviewed</option>
          <option value="closed">Closed</option>
        </select>
      </div>
        <div className="mt-3 flex flex-wrap gap-2 text-[11px] text-muted">
          <span className="mi-badge">Tip: sort by urgency to surface unassigned high-acuity airway cases.</span>
        </div>
      </div>

      {loading ? (
        <div className="mi-card p-5">
          <div className="h-4 w-44 animate-pulse rounded bg-slate-200/70" />
          <div className="mt-4 space-y-2">
            <div className="h-14 animate-pulse rounded-2xl bg-slate-200/60" />
            <div className="h-14 animate-pulse rounded-2xl bg-slate-200/60" />
            <div className="h-14 animate-pulse rounded-2xl bg-slate-200/60" />
          </div>
        </div>
      ) : cases.length === 0 ? (
        <div className="mi-empty">
          No cases match the filters.
        </div>
      ) : (
        <ul className="space-y-2">
          {cases.map((c) => {
            const isUnassigned = c.assigned_doctor_id == null;
            return (
              <li
                key={c.id}
                className="mi-card mi-card-hover flex items-center justify-between gap-3 px-4 py-3 text-sm hover:bg-white"
              >
                <Link
                  href={`/doctor/cases/${c.id}`}
                  className="min-w-0 flex-1"
                >
                  <div className="flex items-center justify-between gap-3">
                    <span className="min-w-0 truncate font-semibold text-slate-900">
                      {c.chief_complaint || `Case #${c.id}`}
                    </span>
                    <span className="shrink-0 text-xs text-muted">{formatDateLb(c.created_at)}</span>
                  </div>
                  <div className="mt-1 flex flex-wrap items-center gap-2 text-xs">
                    {c.urgency && (
                      <span className={`rounded-full px-2 py-0.5 font-medium ${urgencyStyles[c.urgency] || ""}`}>
                        {c.urgency}
                      </span>
                    )}
                    <span className="text-muted">Severity {c.severity}/10</span>
                    <span className="text-muted">Status: {c.status}</span>
                    <span className="text-muted">{isUnassigned ? "Unassigned" : "Assigned"}</span>
                  </div>
                </Link>

                {isUnassigned && (
                  <button
                    type="button"
                    onClick={() => claimCase(c.id)}
                    disabled={claimingId === c.id}
                    className="mi-btn shrink-0 h-9 px-3 text-xs disabled:opacity-60"
                  >
                    {claimingId === c.id ? "Claiming…" : "Claim"}
                  </button>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
