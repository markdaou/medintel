"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

import { BeirutWallClockFields } from "@/components/BeirutWallClockFields";
import { apiClient, formatApiError } from "@/lib/api";
import {
  beirut12hWallToUtcIso,
  defaultBeirut12hParts,
  formatDateTimeLb,
  utcIsoToBeirut12hParts,
} from "@/lib/datetimeLb";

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

const statusStyles: Record<string, string> = {
  requested: "bg-soft-yellow/50 text-slate-700",
  alternate_proposed: "bg-soft-yellow-dark/35 text-slate-800",
  approved: "bg-pastel-blue/50 text-primary",
  rescheduled: "bg-pastel-blue/50 text-primary",
  completed: "bg-pastel-green/50 text-slate-800",
  cancelled: "bg-surface text-muted",
};

function openProposeEditor(
  apt: Appointment,
  setProposeForId: (id: number) => void,
  setProposeDate: (v: string) => void,
  setProposeHour12: (v: number) => void,
  setProposeMinute: (v: number) => void,
  setProposeIsPm: (v: boolean) => void,
  setProposeNote: (v: string) => void,
  clearError: () => void,
) {
  setProposeForId(apt.id);
  clearError();
  const baseIso =
    apt.proposed_scheduled_at || apt.scheduled_at || new Date(Date.now() + 3_600_000).toISOString();
  const p = utcIsoToBeirut12hParts(baseIso) ?? defaultBeirut12hParts();
  setProposeDate(p.dateYmd);
  setProposeHour12(p.hour12);
  setProposeMinute(p.minute);
  setProposeIsPm(p.isPm);
  setProposeNote(apt.alternate_message || "");
}

export default function DoctorAppointmentsPage() {
  const init = defaultBeirut12hParts();
  const [appointments, setAppointments] = useState<Appointment[]>([]);
  const [loading, setLoading] = useState(true);
  const [proposeForId, setProposeForId] = useState<number | null>(null);
  const [proposeDate, setProposeDate] = useState(init.dateYmd);
  const [proposeHour12, setProposeHour12] = useState(init.hour12);
  const [proposeMinute, setProposeMinute] = useState(init.minute);
  const [proposeIsPm, setProposeIsPm] = useState(init.isPm);
  const [proposeNote, setProposeNote] = useState("");
  const [proposeBusy, setProposeBusy] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);

  useEffect(() => {
    apiClient
      .get<Appointment[]>("/appointments")
      .then(({ data }) => setAppointments(data))
      .catch(() => setAppointments([]))
      .finally(() => setLoading(false));
  }, []);

  const refreshSlice = async (aptId: number) => {
    try {
      const { data } = await apiClient.get<Appointment[]>("/appointments");
      const next = data.find((a) => a.id === aptId);
      if (next) {
        setAppointments((prev) => prev.map((a) => (a.id === aptId ? next : a)));
      } else {
        setAppointments(data);
      }
    } catch {
      // ignore
    }
  };

  const updateStatus = async (aptId: number, status: string) => {
    setActionError(null);
    try {
      const { data } = await apiClient.patch(`/appointments/${aptId}`, { status });
      setAppointments((prev) => prev.map((a) => (a.id === aptId ? data : a)));
    } catch (err: unknown) {
      setActionError(formatApiError(err));
    }
  };

  const submitAlternate = async (aptId: number) => {
    setActionError(null);
    setProposeBusy(true);
    try {
      if (!proposeDate.trim()) {
        setActionError("Pick a date for the suggestion.");
        return;
      }
      let proposed_scheduled_at: string;
      try {
        proposed_scheduled_at = beirut12hWallToUtcIso(proposeDate, proposeHour12, proposeMinute, proposeIsPm);
      } catch {
        setActionError("Pick a valid date and time for the suggestion.");
        return;
      }
      const payload = {
        proposed_scheduled_at,
        alternate_message: proposeNote.trim() || undefined,
      };
      const { data } = await apiClient.post<Appointment>(`/appointments/${aptId}/propose-alternate`, payload);
      setAppointments((prev) => prev.map((a) => (a.id === aptId ? data : a)));
      setProposeForId(null);
      setProposeNote("");
    } catch (err: unknown) {
      setActionError(formatApiError(err));
    } finally {
      setProposeBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h3 className="text-sm font-semibold tracking-tight text-slate-900 bg-gradient-to-r from-slate-900 via-primary to-blue-950/90 bg-clip-text text-transparent">
          Appointments
        </h3>
        <p className="mt-1 text-sm text-muted">Review requests, approve slots, or suggest a nearby time.</p>
      </div>

      {actionError && (
        <div className="rounded-xl border border-urgency-emergency/30 bg-urgency-emergency/5 px-3 py-2 text-sm text-urgency-emergency">
          {actionError}
        </div>
      )}

      {loading ? (
        <div className="mi-card p-5">
          <div className="h-4 w-44 animate-pulse rounded bg-slate-200/70" />
          <div className="mt-4 space-y-2">
            <div className="h-14 animate-pulse rounded-2xl bg-slate-200/60" />
            <div className="h-14 animate-pulse rounded-2xl bg-slate-200/60" />
          </div>
        </div>
      ) : appointments.length === 0 ? (
        <div className="mi-empty mi-hover-lift">No appointments.</div>
      ) : (
        <ul className="space-y-3">
          {appointments.map((apt) => (
            <li
              key={apt.id}
              className="mi-card mi-card-hover mi-hover-lift mi-soft-border-glow p-4 flex flex-col gap-3 lg:flex-row lg:flex-wrap lg:items-start lg:justify-between"
            >
              <div className="min-w-0">
                <p className="text-sm font-medium text-slate-800">
                  Request logged {formatDateTimeLb(apt.requested_at)}
                  {apt.scheduled_at && ` · Patient preferred ${formatDateTimeLb(apt.scheduled_at)}`}
                </p>
                {apt.case_id ? (
                  <p className="mt-1.5 text-xs leading-snug text-slate-700">
                    <Link
                      href={`/doctor/cases/${apt.case_id}`}
                      className="inline font-semibold text-primary hover:underline"
                    >
                      Case #{apt.case_id}
                    </Link>
                    {apt.case_chief_complaint ? (
                      <span className="text-slate-600"> · {apt.case_chief_complaint}</span>
                    ) : null}
                  </p>
                ) : null}
                <p className="text-xs text-muted">
                  Patient ID {apt.patient_id}
                  {!apt.case_id ? " · No case linked" : ""}
                </p>
                {apt.reason && (
                  <p className="mt-1 text-xs text-slate-600">
                    <span className="font-medium">Reason:</span> {apt.reason}
                  </p>
                )}
                {apt.visit_notes && <p className="mt-1 text-xs text-slate-600">{apt.visit_notes}</p>}
                {apt.status === "alternate_proposed" && apt.proposed_scheduled_at && (
                  <p className="mt-2 text-[11px] font-medium text-primary">
                    Alternate offered: {formatDateTimeLb(apt.proposed_scheduled_at)}
                    {apt.alternate_message ? ` — “${apt.alternate_message}”` : ""}
                  </p>
                )}
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${statusStyles[apt.status] || ""}`}>
                  {apt.status.replace(/_/g, " ")}
                </span>
                {apt.status === "requested" && (
                  <>
                    <button
                      type="button"
                      onClick={() => updateStatus(apt.id, "approved")}
                      className="mi-btn mi-btn-accent mi-pressable h-9 px-3 text-xs"
                    >
                      Approve
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        openProposeEditor(
                          apt,
                          setProposeForId,
                          setProposeDate,
                          setProposeHour12,
                          setProposeMinute,
                          setProposeIsPm,
                          setProposeNote,
                          () => setActionError(null),
                        )
                      }
                      className="mi-btn-secondary mi-pressable h-9 border-primary/25 px-3 text-xs text-primary"
                    >
                      Suggest another time
                    </button>
                    <button
                      type="button"
                      onClick={() => updateStatus(apt.id, "cancelled")}
                      className="mi-btn-secondary mi-pressable h-9 px-3 text-xs"
                    >
                      Decline
                    </button>
                  </>
                )}
                {apt.status === "alternate_proposed" && (
                  <>
                    <span className="text-[11px] text-muted whitespace-normal max-w-[15rem] sm:max-w-none">
                      Waiting for the patient to accept.
                    </span>
                    <button
                      type="button"
                      className="mi-btn-secondary mi-pressable h-9 px-3 text-xs text-primary border-primary/20"
                      onClick={() =>
                        openProposeEditor(
                          apt,
                          setProposeForId,
                          setProposeDate,
                          setProposeHour12,
                          setProposeMinute,
                          setProposeIsPm,
                          setProposeNote,
                          () => setActionError(null),
                        )
                      }
                    >
                      Change proposed time
                    </button>
                    <button
                      type="button"
                      className="mi-btn-secondary mi-pressable h-9 px-3 text-xs text-muted"
                      onClick={() => void refreshSlice(apt.id)}
                    >
                      Refresh
                    </button>
                  </>
                )}
                {apt.status === "approved" && apt.scheduled_at && (
                  <span className="text-[11px] font-medium text-pastel-green-dark">
                    Confirmed {formatDateTimeLb(apt.scheduled_at)}
                  </span>
                )}
              </div>

              {proposeForId === apt.id && (
                <div className="w-full rounded-2xl border border-primary/20 bg-primary-soft/25 p-4">
                  <p className="text-xs font-semibold text-primary">Suggest a nearby slot</p>
                  <p className="mt-0.5 text-[11px] text-muted">
                    Sends an updated proposal to the patient. They must accept before it is confirmed.
                  </p>
                  <div className="mt-2 grid gap-3 lg:grid-cols-[1fr_auto] lg:items-end">
                    <div className="space-y-2">
                      <label className="text-[11px] text-muted">
                        Alternate date &amp; time (12-hour, Asia/Beirut)
                      </label>
                      <BeirutWallClockFields
                        dateValue={proposeDate}
                        onDateChange={setProposeDate}
                        hour12={proposeHour12}
                        onHour12={setProposeHour12}
                        minute={proposeMinute}
                        onMinute={setProposeMinute}
                        isPm={proposeIsPm}
                        onIsPm={setProposeIsPm}
                        disabled={proposeBusy}
                        compact
                      />
                    </div>
                    <button
                      type="button"
                      disabled={proposeBusy}
                      className="mi-btn mi-btn-accent mi-pressable h-10 text-xs lg:h-[42px] lg:self-end"
                      onClick={() => void submitAlternate(apt.id)}
                    >
                      {proposeBusy ? "Sending…" : "Send to patient"}
                    </button>
                  </div>
                  <textarea
                    value={proposeNote}
                    onChange={(e) => setProposeNote(e.target.value)}
                    placeholder="Optional short note why this slot works…"
                    className="mi-input mi-focus-ring mt-3 min-h-[64px] text-sm"
                  />
                  <button
                    type="button"
                    className="mt-2 text-xs text-muted underline"
                    onClick={() => setProposeForId(null)}
                  >
                    Cancel
                  </button>
                </div>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
