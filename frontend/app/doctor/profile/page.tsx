"use client";

import { useEffect, useState } from "react";

import { apiClient } from "@/lib/api";

type Me = {
  id: number;
  email: string;
  full_name: string;
  role: "doctor" | "patient";
  avatar_url?: string | null;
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
  const [editing, setEditing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [organization, setOrganization] = useState("");
  const [specialty, setSpecialty] = useState("");
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    Promise.all([apiClient.get<Me>("/auth/me"), apiClient.get<DoctorProfile>("/profile/doctor")])
      .then(([meRes, pRes]) => {
        setMe(meRes.data);
        setProfile(pRes.data);
        setFullName(meRes.data.full_name || "");
        setEmail(meRes.data.email || "");
        setOrganization(pRes.data.organization || "");
        setSpecialty(pRes.data.specialty || "");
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

  const setEditable = (v: boolean) => {
    setEditing(v);
    setError(null);
    if (!v) {
      setFullName(me.full_name || "");
      setEmail(me.email || "");
      setOrganization(profile.organization || "");
      setSpecialty(profile.specialty || "");
    }
  };

  const save = async () => {
    setSaving(true);
    setError(null);
    try {
      const [acctRes, profRes] = await Promise.all([
        apiClient.put<Me>("/profile/account", {
          full_name: fullName.trim(),
          email: email.trim(),
        }),
        apiClient.put<DoctorProfile>("/profile/doctor", {
          organization: organization.trim() || null,
          specialty: specialty.trim() || null,
        }),
      ]);
      setMe(acctRes.data);
      setProfile(profRes.data);
      setEditable(false);
    } catch (err: unknown) {
      const detail =
        err && typeof err === "object" && "response" in err
          ? (err as { response?: { data?: { detail?: string } } }).response?.data?.detail
          : null;
      setError(detail || "Unable to save profile changes.");
    } finally {
      setSaving(false);
    }
  };

  const uploadAvatar = async (file: File) => {
    setUploading(true);
    setError(null);
    try {
      const form = new FormData();
      form.append("file", file);
      const { data } = await apiClient.post<Me>("/profile/avatar", form, {
        headers: { "Content-Type": "multipart/form-data" },
      });
      setMe(data);
    } catch (err: unknown) {
      const detail =
        err && typeof err === "object" && "response" in err
          ? (err as { response?: { data?: { detail?: string } } }).response?.data?.detail
          : null;
      setError(detail || "Unable to upload profile picture.");
    } finally {
      setUploading(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex items-start justify-between gap-4">
        <div>
          <h3 className="text-sm font-semibold text-slate-900">Doctor profile</h3>
          <p className="mt-1 text-sm text-muted">Your clinician details for the MedIntel workspace.</p>
        </div>
        {!editing ? (
          <button type="button" onClick={() => setEditable(true)} className="mi-btn-secondary h-9 px-3 text-sm">
            Edit profile
          </button>
        ) : (
          <div className="flex gap-2">
            <button type="button" onClick={() => setEditable(false)} className="mi-btn-secondary h-9 px-3 text-sm">
              Cancel
            </button>
            <button
              type="button"
              onClick={save}
              disabled={saving}
              className="mi-btn h-9 px-4 text-sm disabled:opacity-60"
            >
              {saving ? "Saving..." : "Save"}
            </button>
          </div>
        )}
      </div>

      <div className="mi-card p-5">
        <div className="flex flex-col items-start gap-5">
          <div className="flex items-start gap-4">
            <div className="h-20 w-20 overflow-hidden rounded-2xl border border-border/70 bg-white/60">
              {me.avatar_url ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={me.avatar_url} alt="Profile" className="h-full w-full object-cover" />
              ) : (
                <div className="flex h-full w-full items-center justify-center text-xs font-semibold text-muted">
                  No photo
                </div>
              )}
            </div>
            <div className="space-y-1">
              <div className="text-xs text-muted">Profile photo</div>
              {editing ? (
                <label className="inline-flex cursor-pointer items-center rounded-lg border border-border/70 bg-white/60 px-3 py-2 text-xs font-semibold text-slate-800 hover:bg-white/80">
                  {uploading ? "Uploading..." : "Upload photo"}
                  <input
                    type="file"
                    accept="image/png,image/jpeg,image/webp"
                    className="hidden"
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (f) void uploadAvatar(f);
                      e.currentTarget.value = "";
                    }}
                    disabled={uploading}
                  />
                </label>
              ) : (
                <div className="text-[11px] text-muted">Edit profile to upload a photo.</div>
              )}
              <div className="text-[11px] text-muted">PNG/JPG/WEBP, max 2MB.</div>
            </div>
          </div>

          <div className="w-full space-y-4">
            <div>
              <div className="text-xs text-muted mb-1">Full name</div>
              {editing ? (
                <input value={fullName} onChange={(e) => setFullName(e.target.value)} className="mi-input" />
              ) : (
                <div className="text-sm text-slate-900 font-semibold">Dr. {me.full_name}</div>
              )}
            </div>
            <div>
              <div className="text-xs text-muted mb-1">Email</div>
              {editing ? (
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="mi-input"
                  autoComplete="email"
                />
              ) : (
                <div className="text-sm text-slate-800">{me.email}</div>
              )}
            </div>
            <div>
              <div className="text-xs text-muted mb-1">Company / Hospital</div>
              {editing ? (
                <input value={organization} onChange={(e) => setOrganization(e.target.value)} className="mi-input" />
              ) : (
                <div className="text-sm text-slate-800">{profile.organization || "—"}</div>
              )}
            </div>
            <div>
              <div className="text-xs text-muted mb-1">Specialty</div>
              {editing ? (
                <input value={specialty} onChange={(e) => setSpecialty(e.target.value)} className="mi-input" />
              ) : (
                <div className="text-sm text-slate-800">{profile.specialty || "—"}</div>
              )}
            </div>
          </div>
        </div>

        {error && (
          <div className="mt-4 rounded-xl border border-urgency-emergency/30 bg-urgency-emergency/5 px-3 py-2 text-sm text-urgency-emergency">
            {error}
          </div>
        )}
      </div>
    </div>
  );
}

