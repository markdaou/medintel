"use client";

import { useEffect, useState } from "react";
import { apiClient } from "@/lib/api";

type Profile = {
  id: number;
  user_id: number;
  date_of_birth: string | null;
  height_cm: number | null;
  weight_kg: number | null;
  chronic_conditions: string[];
  allergies: string[];
};

export default function PatientProfilePage() {
  const [profile, setProfile] = useState<Profile | null>(null);
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState(false);
  const [dob, setDob] = useState("");
  const [height, setHeight] = useState("");
  const [weight, setWeight] = useState("");
  const [chronic, setChronic] = useState("");
  const [allergies, setAllergies] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    apiClient
      .get<Profile>("/profile/patient")
      .then(({ data }) => {
        setProfile(data);
        setDob(data.date_of_birth ? data.date_of_birth.slice(0, 10) : "");
        setHeight(data.height_cm != null ? String(data.height_cm) : "");
        setWeight(data.weight_kg != null ? String(data.weight_kg) : "");
        setChronic(data.chronic_conditions?.join(", ") || "");
        setAllergies(data.allergies?.join(", ") || "");
      })
      .catch(() => setProfile(null))
      .finally(() => setLoading(false));
  }, []);

  const handleSave = async () => {
    if (!profile) return;
    setSaving(true);
    try {
      const { data } = await apiClient.put("/profile/patient", {
        date_of_birth: dob || undefined,
        height_cm: height ? Number(height) : undefined,
        weight_kg: weight ? Number(weight) : undefined,
        chronic_conditions: chronic.split(",").map((s) => s.trim()).filter(Boolean),
        allergies: allergies.split(",").map((s) => s.trim()).filter(Boolean),
      });
      setProfile(data);
      setEditable(false);
    } finally {
      setSaving(false);
    }
  };

  function setEditable(v: boolean) {
    setEditing(v);
    if (!v && profile) {
      setDob(profile.date_of_birth ? String(profile.date_of_birth).slice(0, 10) : "");
      setHeight(profile.height_cm != null ? String(profile.height_cm) : "");
      setWeight(profile.weight_kg != null ? String(profile.weight_kg) : "");
      setChronic(profile.chronic_conditions?.join(", ") || "");
      setAllergies(profile.allergies?.join(", ") || "");
    }
  }

  if (loading) {
    return (
      <div className="mi-card p-6">
        <div className="h-4 w-40 animate-pulse rounded bg-slate-200/70" />
        <div className="mt-4 space-y-2">
          <div className="h-12 animate-pulse rounded-2xl bg-slate-200/60" />
          <div className="h-12 animate-pulse rounded-2xl bg-slate-200/60" />
          <div className="h-12 animate-pulse rounded-2xl bg-slate-200/60" />
        </div>
      </div>
    );
  }
  if (!profile) return <div className="mi-empty">Profile not found.</div>;

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h3 className="text-sm font-semibold text-slate-900">Profile</h3>
          <p className="mt-1 text-sm text-muted">Basic context to support respiratory triage discussions.</p>
        </div>
        {!editing ? (
          <button
            type="button"
            onClick={() => setEditable(true)}
            className="mi-btn-secondary h-9 px-3 text-sm"
          >
            Edit
          </button>
        ) : (
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => setEditable(false)}
              className="mi-btn-secondary h-9 px-3 text-sm"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleSave}
              disabled={saving}
              className="mi-btn h-9 px-4 text-sm disabled:opacity-60"
            >
              {saving ? "Saving..." : "Save"}
            </button>
          </div>
        )}
      </div>

      <div className="mi-card p-5 space-y-4">
        <div>
          <label className="block text-xs text-muted mb-1">Date of birth</label>
          {editing ? (
            <input
              type="date"
              value={dob}
              onChange={(e) => setDob(e.target.value)}
              className="mi-input max-w-xs"
            />
          ) : (
            <p className="text-sm text-slate-800">{profile.date_of_birth ? String(profile.date_of_birth).slice(0, 10) : "—"}</p>
          )}
        </div>
        <div>
          <label className="block text-xs text-muted mb-1">Height (cm)</label>
          {editing ? (
            <input
              type="number"
              min={0}
              max={300}
              value={height}
              onChange={(e) => setHeight(e.target.value)}
              className="mi-input max-w-xs"
            />
          ) : (
            <p className="text-sm text-slate-800">{profile.height_cm ?? "—"}</p>
          )}
        </div>
        <div>
          <label className="block text-xs text-muted mb-1">Weight (kg)</label>
          {editing ? (
            <input
              type="number"
              min={0}
              max={500}
              value={weight}
              onChange={(e) => setWeight(e.target.value)}
              className="mi-input max-w-xs"
            />
          ) : (
            <p className="text-sm text-slate-800">{profile.weight_kg ?? "—"}</p>
          )}
        </div>
        <div>
          <label className="block text-xs text-muted mb-1">Chronic conditions</label>
          {editing ? (
            <input
              type="text"
              value={chronic}
              onChange={(e) => setChronic(e.target.value)}
              placeholder="Comma-separated"
              className="mi-input"
            />
          ) : (
            <p className="text-sm text-slate-800">
              {profile.chronic_conditions?.length ? profile.chronic_conditions.join(", ") : "—"}
            </p>
          )}
        </div>
        <div>
          <label className="block text-xs text-muted mb-1">Allergies</label>
          {editing ? (
            <input
              type="text"
              value={allergies}
              onChange={(e) => setAllergies(e.target.value)}
              placeholder="Comma-separated"
              className="mi-input"
            />
          ) : (
            <p className="text-sm text-slate-800">
              {profile.allergies?.length ? profile.allergies.join(", ") : "—"}
            </p>
          )}
        </div>
      </div>
      <p className="text-[11px] text-muted">
        Editable only by you. Your assigned doctor can view this for clinical context.
      </p>
    </div>
  );
}
