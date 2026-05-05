"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";

import { BeirutWallClockFields } from "@/components/BeirutWallClockFields";
import { apiClient, formatApiError } from "@/lib/api";
import { beirut12hWallToUtcIso, formatDateLb, formatDateTimeLb } from "@/lib/datetimeLb";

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
  proposed_scheduled_at?: string | null;
  alternate_message?: string | null;
  status: string;
  reason: string | null;
  visit_notes: string | null;
  created_at: string;
  case_chief_complaint?: string | null;
};

type CaseItem = {
  id: number;
  chief_complaint: string | null;
  status: string;
  created_at: string;
};

const statusStyles: Record<string, string> = {
  requested: "bg-soft-yellow/50 text-slate-700",
  alternate_proposed: "bg-soft-yellow-dark/35 text-slate-800",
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
  const [prefDate, setPrefDate] = useState("");
  const [prefHour12, setPrefHour12] = useState(9);
  const [prefMinute, setPrefMinute] = useState(0);
  const [prefIsPm, setPrefIsPm] = useState(false);
  const [reason, setReason] = useState<string>("");
  const [submitting, setSubmitting] = useState(false);
  const [acceptingId, setAcceptingId] = useState<number | null>(null);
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
    if (!prefDate.trim()) {
      setError("Please choose a preferred appointment date.");
      return;
    }
    let requested_date: string;
    try {
      requested_date = beirut12hWallToUtcIso(prefDate, prefHour12, prefMinute, prefIsPm);
    } catch {
      setError("Date or time looks invalid.");
      return;
    }

    setSubmitting(true);
    try {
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
      setPrefDate("");
      setPrefHour12(9);
      setPrefMinute(0);
      setPrefIsPm(false);
      setReason("");
    } catch (err: unknown) {
      setError(formatApiError(err));
    } finally {
      setSubmitting(false);
    }
  };

  const acceptAlternate = async (aptId: number) => {
    setAcceptingId(aptId);
    setError(null);
    try {
      const { data } = await apiClient.post<Appointment>(`/appointments/${aptId}/accept-alternate`, {});
      setAppointments((prev) => prev.map((a) => (a.id === aptId ? data : a)));
    } catch (err: unknown) {
      setError(formatApiError(err));
    } finally {
      setAcceptingId(null);
    }
  };

  return (
    <div className="space-y-6">
      <div className="mi-card mi-soft-border-glow p-5">
        <h3 className="text-sm font-semibold text-slate-900 mb-1 bg-gradient-to-r from-slate-900 via-primary to-blue-950/90 bg-clip-text text-transparent">
          Request an appointment
        </h3>
        <p className="text-sm text-muted mb-4">
          Requests facilitate scheduling coordination only; they do not imply medical authorization or urgency decisions.
          Preferred date and time use 12-hour clock and Asia/Beirut (Lebanon).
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
              className="mi-input mi-focus-ring transition-shadow hover:shadow-sm"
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
            <label className="block text-xs text-muted mb-1">Preferred date</label>
            <input
              type="date"
              value={prefDate}
              onChange={(e) => setPrefDate(e.target.value)}
              className="mi-input mi-focus-ring transition-shadow hover:shadow-sm"
              disabled={loading}
            />
          </div>

          <div>
            <label className="block text-xs text-muted mb-1">Preferred time (12-hour, Asia/Beirut)</label>
            <BeirutWallClockFields
              includeDate={false}
              dateValue={prefDate}
              onDateChange={setPrefDate}
              hour12={prefHour12}
              onHour12={setPrefHour12}
              minute={prefMinute}
              onMinute={setPrefMinute}
              isPm={prefIsPm}
              onIsPm={setPrefIsPm}
              disabled={loading}
            />
          </div>

          <div className="md:col-span-2">
            <label className="block text-xs text-muted mb-1">Link to a case (optional)</label>
            <select
              value={caseId}
              onChange={(e) => setCaseId(e.target.value ? Number(e.target.value) : "")}
              className="mi-input mi-focus-ring transition-shadow hover:shadow-sm"
              disabled={loading || cases.length === 0}
            >
              <option value="">No linked case</option>
              {cases.map((c) => (
                <option key={c.id} value={c.id}>
                  #{c.id} · {c.status} · {c.chief_complaint || "Case"} ({formatDateLb(c.created_at)})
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
              className="mi-input mi-focus-ring min-h-[90px] transition-shadow hover:shadow-sm"
              disabled={loading}
            />
          </div>
        </div>

        <div className="mt-4 flex items-center gap-2">
          <button
            type="button"
            onClick={requestAppointment}
            disabled={submitting || loading || doctorId === ""}
            className="mi-btn mi-btn-accent mi-pressable h-10 px-5 disabled:opacity-60"
          >
            {submitting ? "Requesting…" : "Request appointment"}
          </button>
        </div>
      </div>

      <div className="space-y-3">
        <h3 className="text-sm font-semibold tracking-tight text-slate-900">My appointments</h3>
        {loading ? (
          <div className="mi-card p-5">
            <div className="h-4 w-44 animate-pulse rounded bg-slate-200/70" />
            <div className="mt-4 space-y-2">
              <div className="h-14 animate-pulse rounded-2xl bg-slate-200/60" />
              <div className="h-14 animate-pulse rounded-2xl bg-slate-200/60" />
            </div>
          </div>
        ) : appointments.length === 0 ? (
          <div className="mi-empty mi-hover-lift">
            No appointments yet.
          </div>
        ) : (
          <ul className="space-y-3">
            {appointments.map((apt) => {
              const d = doctorsById.get(apt.doctor_id);
              return (
                <li
                  key={apt.id}
                  className="mi-card mi-card-hover mi-hover-lift mi-soft-border-glow p-4 flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between"
                >
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-slate-800">
                      {d ? `Dr. ${d.full_name}` : `Doctor ID ${apt.doctor_id}`}
                    </p>
                    {apt.case_id ? (
                      <p className="mt-1 text-xs font-semibold text-primary">
                        <Link href={`/patient/history/${apt.case_id}`} className="hover:underline">
                          Case #{apt.case_id}
                        </Link>
                        {apt.case_chief_complaint ? (
                          <span className="font-normal text-slate-600"> · {apt.case_chief_complaint}</span>
                        ) : null}
                      </p>
                    ) : null}
                    <p className="text-xs font-medium text-slate-700">
                      Preferred slot:{" "}
                      <span className="text-primary">
                        {apt.scheduled_at ? formatDateTimeLb(apt.scheduled_at) : "(not scheduled yet)"}
                      </span>
                    </p>
                    {apt.status === "alternate_proposed" && apt.proposed_scheduled_at && (
                      <div className="mt-2 rounded-xl border border-primary/25 bg-primary-soft/40 px-3 py-2 text-[11px] text-slate-800">
                        <p className="font-semibold text-primary">Doctor suggested another time</p>
                        <p className="mt-1">{formatDateTimeLb(apt.proposed_scheduled_at)}</p>
                        {apt.alternate_message && <p className="mt-1 text-muted italic">&ldquo;{apt.alternate_message}&rdquo;</p>}
                      </div>
                    )}
                    <p className="text-xs text-muted">
                      Requested {formatDateTimeLb(apt.requested_at)}
                      {!apt.case_id ? " · No case linked" : ""}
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
                  <div className="flex shrink-0 flex-wrap items-center gap-2">
                    <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${statusStyles[apt.status] || ""}`}>
                      {apt.status.replace(/_/g, " ")}
                    </span>
                    {apt.status === "alternate_proposed" && apt.proposed_scheduled_at && (
                      <button
                        type="button"
                        disabled={acceptingId === apt.id}
                        onClick={() => acceptAlternate(apt.id)}
                        className="mi-btn mi-btn-accent mi-pressable h-9 px-3 text-xs disabled:opacity-60"
                      >
                        {acceptingId === apt.id ? "Confirming…" : "Accept proposed time"}
                      </button>
                    )}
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
