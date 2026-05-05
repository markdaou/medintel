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

export default function PatientDashboardPage() {
  const [cases, setCases] = useState<CaseItem[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    apiClient
      .get<CaseItem[]>("/cases/patient")
      .then(({ data }) => setCases(data))
      .catch(() => setCases([]))
      .finally(() => setLoading(false));
  }, []);

  const lastCase = cases[0];
  const openCount = cases.filter((c) => c.status === "open").length;
  const reviewedCount = cases.filter((c) => c.status === "reviewed").length;
  const closedCount = cases.filter((c) => c.status === "closed").length;

  return (
    <div className="space-y-6">
      <div className="mi-card mi-card-hover p-5">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h3 className="text-sm font-semibold text-slate-900">Summary</h3>
            <p className="mt-1 text-sm text-muted">
          {lastCase
            ? `Last case: ${lastCase.chief_complaint || "Case #" + lastCase.id} (${formatDateLb(lastCase.created_at)})`
            : "No cases yet. Submit a new case to get started."}
            </p>
          </div>
          <Link href="/patient/cases/new" className="mi-btn h-9 px-4">
            New case
          </Link>
        </div>

        <div className="mt-4 flex flex-wrap gap-2">
          <span className="mi-badge bg-primary-soft text-primary border-primary/10">Open: {openCount}</span>
          <span className="mi-badge bg-soft-yellow/40 text-slate-800 border-soft-yellow-dark/40">Reviewed: {reviewedCount}</span>
          <span className="mi-badge bg-pastel-green/30 text-slate-900 border-pastel-green-dark/30">Closed: {closedCount}</span>
        </div>
      </div>

      <div className="flex items-center justify-between">
        <h3 className="text-sm font-semibold text-slate-900">Recent cases</h3>
        <Link href="/patient/history" className="text-sm font-medium text-primary hover:underline">
          View all
        </Link>
      </div>

      {loading ? (
        <div className="mi-card p-5">
          <div className="h-4 w-40 animate-pulse rounded bg-slate-200/70" />
          <div className="mt-3 h-3 w-64 animate-pulse rounded bg-slate-200/70" />
          <div className="mt-6 space-y-2">
            <div className="h-12 animate-pulse rounded-xl bg-slate-200/60" />
            <div className="h-12 animate-pulse rounded-xl bg-slate-200/60" />
            <div className="h-12 animate-pulse rounded-xl bg-slate-200/60" />
          </div>
        </div>
      ) : cases.length === 0 ? (
        <div className="mi-empty">
          No cases yet. Submit a new case to see AI-assisted analysis and triage.
        </div>
      ) : (
        <ul className="space-y-2">
          {cases.slice(0, 10).map((c) => (
            <li key={c.id}>
              <Link
                href={`/patient/history/${c.id}`}
                className="mi-card mi-card-hover flex items-center justify-between gap-3 px-4 py-3 text-sm hover:bg-white"
              >
                <span className="min-w-0 truncate font-medium text-slate-900">
                  {c.chief_complaint || `Case #${c.id}`}
                </span>
                <div className="flex items-center gap-2">
                  {c.urgency && (
                    <span className="mi-badge">{c.urgency}</span>
                  )}
                  <StatusBadge status={c.status} />
                </div>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
