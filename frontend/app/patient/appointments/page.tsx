"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { apiClient } from "@/lib/api";

type Doctor = {
  id: number;
  full_name: string;
  specialty?: string | null;
};

type Appointment = {
  id: number;
  patient_id: number;
  doctor_id: number;
  case_id: number | null;
  requested_at: string;
  scheduled_at: string | null;
  status: string;
  reason: string | null;
  visit_notes: string | null;
  created_at: string;
};

type CaseItem = {
  id: number;
  chief_complaint: string | null;
  status: string;
  created_at: string;
};

const statusStyles: Record<string, string> = {
  requested: "bg-soft-yellow/50 text-slate-700",
  approved: "bg-pastel-blue/50 text-primary",
  rescheduled: "bg-pastel-blue/50 text-primary",
  completed: "bg-pastel-green/50 text-slate-800",
  cancelled: "bg-surface text-muted",
};

export default function PatientAppointmentsPage() {
  const [doctors, setDoctors] = useState<Doctor[]>([]);
  const [appointments, setAppointments] = useState<Appointment[]>([]);
  const [cases, setCases] = useState<CaseItem[]>([]);

  const [doctorId, setDoctorId] = useState<number | "">("");
  const [caseId, setCaseId] = useState<number | "">("");
  const [requestedAtLocal, setRequestedAtLocal] = useState<string>("");
  const [reason, setReason] = useState<string>("");
  const [submitting, setSubmitting] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const doctorsById = useMemo(() => {
    const m = new Map<number, Doctor>();
    doctors.forEach((d) => m.set(d.id, d));
    return m;
  }, [doctors]);

  useEffect(() => {
    setLoading(true);
    setError(null);
    Promise.all([
      apiClient.get<Doctor[]>("/doctors").then((r) => setDoctors(r.data)).catch(() => setDoctors([])),
      apiClient.get<Appointment[]>("/appointments").then((r) => setAppointments(r.data)).catch(() => setAppointments([])),
      apiClient.get<CaseItem[]>("/cases/patient").then((r) => setCases(r.data)).catch(() => setCases([])),
    ])
      .finally(() => setLoading(false));
  }, []);

  const requestAppointment = async () => {
    setError(null);
    if (doctorId === "") {
      setError("Please choose a doctor.");
      return;
    }
    setSubmitting(true);
    try {
      const requested_date = requestedAtLocal ? new Date(requestedAtLocal).toISOString() : undefined;
      const payload = {
        doctor_id: Number(doctorId),
        case_id: caseId === "" ? undefined : Number(caseId),
        requested_date,
        reason: reason.trim() || undefined,
      };
      const { data } = await apiClient.post<Appointment>("/appointments", payload);
      setAppointments((prev) => [data, ...prev]);
      setDoctorId("");
      setCaseId("");
      setRequestedAtLocal("");
      setReason("");
    } catch (err: unknown) {
      const detail = err && typeof err === "object" && "response" in err
        ? (err as { response?: { data?: { detail?: string } } }).response?.data?.detail
        : null;
      setError(Array.isArray(detail) ? detail[0] : detail || "Request failed.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="mi-card p-5">
        <h3 className="text-sm font-semibold text-slate-900 mb-1">Request an appointment</h3>
        <p className="text-sm text-muted mb-4">
          Educational demo only. Appointment requests are for coordination and do not represent medical advice.
        </p>

        {error && (
          <div className="mb-4 rounded-xl border border-urgency-emergency/30 bg-urgency-emergency/5 px-3 py-2 text-sm text-urgency-emergency">
            {error}
          </div>
        )}

        <div className="grid gap-3 md:grid-cols-2">
          <div>
            <label className="block text-xs text-muted mb-1">Doctor</label>
            <select
              value={doctorId}
              onChange={(e) => setDoctorId(e.target.value ? Number(e.target.value) : "")}
              className="mi-input"
              disabled={loading}
            >
              <option value="">Select a doctor…</option>
              {doctors.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.full_name}{d.specialty ? ` — ${d.specialty}` : ""}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs text-muted mb-1">Preferred date/time (optional)</label>
            <input
              type="datetime-local"
              value={requestedAtLocal}
              onChange={(e) => setRequestedAtLocal(e.target.value)}
              className="mi-input"
              disabled={loading}
            />
          </div>

          <div className="md:col-span-2">
            <label className="block text-xs text-muted mb-1">Link to a case (optional)</label>
            <select
              value={caseId}
              onChange={(e) => setCaseId(e.target.value ? Number(e.target.value) : "")}
              className="mi-input"
              disabled={loading || cases.length === 0}
            >
              <option value="">No linked case</option>
              {cases.map((c) => (
                <option key={c.id} value={c.id}>
                  #{c.id} · {c.status} · {c.chief_complaint || "Case"} ({new Date(c.created_at).toLocaleDateString()})
                </option>
              ))}
            </select>
            {cases.length === 0 && (
              <p className="mt-1 text-xs text-muted">
                No cases found yet. You can still request an appointment, or{" "}
                <Link href="/patient/cases/new" className="text-primary hover:underline">submit a case</Link>.
              </p>
            )}
          </div>

          <div className="md:col-span-2">
            <label className="block text-xs text-muted mb-1">Reason (optional)</label>
            <textarea
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              rows={3}
              placeholder="E.g., follow-up questions about my case analysis, persistent symptoms, scheduling constraints…"
              className="mi-input min-h-[90px]"
              disabled={loading}
            />
          </div>
        </div>

        <div className="mt-4 flex items-center gap-2">
          <button
            type="button"
            onClick={requestAppointment}
            disabled={submitting || loading || doctorId === ""}
            className="mi-btn h-10 px-5 disabled:opacity-60"
          >
            {submitting ? "Requesting…" : "Request appointment"}
          </button>
        </div>
      </div>

      <div className="space-y-3">
        <h3 className="text-sm font-semibold text-slate-900">My appointments</h3>
        {loading ? (
          <div className="mi-card p-5">
            <div className="h-4 w-44 animate-pulse rounded bg-slate-200/70" />
            <div className="mt-4 space-y-2">
              <div className="h-14 animate-pulse rounded-2xl bg-slate-200/60" />
              <div className="h-14 animate-pulse rounded-2xl bg-slate-200/60" />
            </div>
          </div>
        ) : appointments.length === 0 ? (
          <div className="mi-empty">
            No appointments yet.
          </div>
        ) : (
          <ul className="space-y-3">
            {appointments.map((apt) => {
              const d = doctorsById.get(apt.doctor_id);
              return (
                <li
                  key={apt.id}
                  className="mi-card mi-card-hover p-4 flex items-center justify-between flex-wrap gap-2 hover:bg-white"
                >
                  <div>
                    <p className="text-sm font-medium text-slate-800">
                      {d ? `Dr. ${d.full_name}` : `Doctor ID ${apt.doctor_id}`}
                      {apt.scheduled_at && ` · Preferred ${new Date(apt.scheduled_at).toLocaleString()}`}
                    </p>
                    <p className="text-xs text-muted">
                      Requested {new Date(apt.requested_at).toLocaleString()}
                      {apt.case_id ? ` · Linked case #${apt.case_id}` : ""}
                    </p>
                    {apt.reason && (
                      <p className="mt-1 text-xs text-slate-600">
                        <span className="font-medium">Reason:</span> {apt.reason}
                      </p>
                    )}
                    {apt.visit_notes && (
                      <p className="mt-1 text-xs text-slate-600">
                        <span className="font-medium">Doctor notes:</span> {apt.visit_notes}
                      </p>
                    )}
                  </div>
                  <div className="flex items-center gap-2">
                    <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${statusStyles[apt.status] || ""}`}>
                      {apt.status}
                    </span>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </div>
  );
}

