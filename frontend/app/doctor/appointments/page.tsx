"use client";

import { useEffect, useState } from "react";
import { apiClient } from "@/lib/api";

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

const statusStyles: Record<string, string> = {
  requested: "bg-soft-yellow/50 text-slate-700",
  approved: "bg-pastel-blue/50 text-primary",
  rescheduled: "bg-pastel-blue/50 text-primary",
  completed: "bg-pastel-green/50 text-slate-800",
  cancelled: "bg-surface text-muted",
};

export default function DoctorAppointmentsPage() {
  const [appointments, setAppointments] = useState<Appointment[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    apiClient
      .get<Appointment[]>("/appointments")
      .then(({ data }) => setAppointments(data))
      .catch(() => setAppointments([]))
      .finally(() => setLoading(false));
  }, []);

  const updateStatus = async (aptId: number, status: string) => {
    try {
      const { data } = await apiClient.patch(`/appointments/${aptId}`, { status });
      setAppointments((prev) => prev.map((a) => (a.id === aptId ? data : a)));
    } catch {
      // ignore
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h3 className="text-sm font-semibold text-slate-900">Appointments</h3>
        <p className="mt-1 text-sm text-muted">Review and update appointment request status.</p>
      </div>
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
          No appointments.
        </div>
      ) : (
        <ul className="space-y-3">
          {appointments.map((apt) => (
            <li
              key={apt.id}
              className="mi-card mi-card-hover p-4 flex items-center justify-between flex-wrap gap-2 hover:bg-white"
            >
              <div>
                <p className="text-sm font-medium text-slate-800">
                  Requested {new Date(apt.requested_at).toLocaleString()}
                  {apt.scheduled_at && ` · Scheduled ${new Date(apt.scheduled_at).toLocaleString()}`}
                </p>
                <p className="text-xs text-muted">
                  Patient ID {apt.patient_id}
                  {apt.case_id && ` · Case #${apt.case_id}`}
                </p>
                {apt.reason && (
                  <p className="mt-1 text-xs text-slate-600">
                    <span className="font-medium">Reason:</span> {apt.reason}
                  </p>
                )}
                {apt.visit_notes && (
                  <p className="mt-1 text-xs text-slate-600">{apt.visit_notes}</p>
                )}
              </div>
              <div className="flex items-center gap-2">
                <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${statusStyles[apt.status] || ""}`}>
                  {apt.status}
                </span>
                {apt.status === "requested" && (
                  <>
                    <button
                      type="button"
                      onClick={() => updateStatus(apt.id, "approved")}
                      className="mi-btn h-9 px-3 text-xs bg-pastel-green/60 text-slate-900 border border-pastel-green-dark/40 shadow-none"
                    >
                      Approve
                    </button>
                    <button
                      type="button"
                      onClick={() => updateStatus(apt.id, "cancelled")}
                      className="mi-btn-secondary h-9 px-3 text-xs"
                    >
                      Cancel
                    </button>
                  </>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
