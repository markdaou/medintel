"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { apiClient } from "@/lib/api";
import { formatDateLb } from "@/lib/datetimeLb";

type CaseItem = {
  id: number;
  status: string;
  urgency: string | null;
  chief_complaint: string | null;
  severity: number;
  created_at: string;
};

function StatusBadge({ status }: { status: string }) {
  const styles: Record<string, string> = {
    open: "bg-pastel-blue text-primary",
    reviewed: "bg-soft-yellow text-slate-700",
    closed: "bg-pastel-green text-slate-800",
  };
  return (
    <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${styles[status] || "bg-surface"}`}>
      {status}
    </span>
  );
}

export default function PatientHistoryPage() {
  const [cases, setCases] = useState<CaseItem[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    apiClient
      .get<CaseItem[]>("/cases/patient")
      .then(({ data }) => setCases(data))
      .catch(() => setCases([]))
      .finally(() => setLoading(false));
  }, []);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h3 className="text-sm font-semibold text-slate-900">My case history</h3>
          <p className="mt-1 text-sm text-muted">Your submitted respiratory triage cases, newest first.</p>
        </div>
        <Link href="/patient/cases/new" className="mi-btn h-9 px-4">
          New case
        </Link>
      </div>
      {loading ? (
        <div className="mi-card p-5">
          <div className="h-4 w-40 animate-pulse rounded bg-slate-200/70" />
          <div className="mt-4 space-y-2">
            <div className="h-12 animate-pulse rounded-2xl bg-slate-200/60" />
            <div className="h-12 animate-pulse rounded-2xl bg-slate-200/60" />
            <div className="h-12 animate-pulse rounded-2xl bg-slate-200/60" />
          </div>
        </div>
      ) : cases.length === 0 ? (
        <div className="mi-empty">
          No cases yet. Submit a new case from the Dashboard or New Case.
        </div>
      ) : (
        <ul className="space-y-2">
          {cases.map((c) => (
            <li key={c.id}>
              <Link
                href={`/patient/history/${c.id}`}
                className="mi-card mi-card-hover flex items-center justify-between gap-3 px-4 py-3 text-sm hover:bg-white"
              >
                <span className="min-w-0 truncate font-semibold text-slate-900">
                  {c.chief_complaint || `Case #${c.id}`}
                </span>
                <div className="flex items-center gap-2">
                  {c.urgency && (
                    <span className="mi-badge">{c.urgency}</span>
                  )}
                  <StatusBadge status={c.status} />
                  <span className="text-xs text-muted">
                    {formatDateLb(c.created_at)}
                  </span>
                </div>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
