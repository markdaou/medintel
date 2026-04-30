"use client";

import { useEffect, useState } from "react";

import { apiClient } from "@/lib/api";

type Me = {
  id: number;
  email: string;
  full_name: string;
  role: "doctor" | "patient";
};

type DoctorProfile = {
  id: number;
  user_id: number;
  specialty: string | null;
  organization: string | null;
};

export default function DoctorProfilePage() {
  const [me, setMe] = useState<Me | null>(null);
  const [profile, setProfile] = useState<DoctorProfile | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([apiClient.get<Me>("/auth/me"), apiClient.get<DoctorProfile>("/profile/doctor")])
      .then(([meRes, pRes]) => {
        setMe(meRes.data);
        setProfile(pRes.data);
      })
      .catch(() => {
        setMe(null);
        setProfile(null);
      })
      .finally(() => setLoading(false));
  }, []);

  if (loading) {
    return (
      <div className="mi-card p-6">
        <div className="h-4 w-40 animate-pulse rounded bg-slate-200/70" />
        <div className="mt-4 space-y-2">
          <div className="h-12 animate-pulse rounded-2xl bg-slate-200/60" />
          <div className="h-12 animate-pulse rounded-2xl bg-slate-200/60" />
        </div>
      </div>
    );
  }

  if (!me || !profile) return <div className="mi-empty">Profile not found.</div>;

  return (
    <div className="space-y-6">
      <div>
        <h3 className="text-sm font-semibold text-slate-900">Doctor profile</h3>
        <p className="mt-1 text-sm text-muted">Your clinician details for the MedIntel workspace.</p>
      </div>

      <div className="mi-card p-5 space-y-4">
        <div>
          <div className="text-xs text-muted mb-1">Display name</div>
          <div className="text-sm text-slate-900 font-semibold">Dr. {me.full_name}</div>
        </div>
        <div>
          <div className="text-xs text-muted mb-1">Company / Hospital</div>
          <div className="text-sm text-slate-800">{profile.organization || "—"}</div>
        </div>
        <div>
          <div className="text-xs text-muted mb-1">Specialty</div>
          <div className="text-sm text-slate-800">{profile.specialty || "—"}</div>
        </div>
      </div>
    </div>
  );
}

