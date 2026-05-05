"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { apiClient, getAuthToken, getCurrentRole, setAuthToken } from "@/lib/api";

type Role = "doctor" | "patient";

export default function RegisterPage() {
  const router = useRouter();
  const [role, setRole] = useState<Role>("patient");
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [age, setAge] = useState("");
  const [heightCm, setHeightCm] = useState("");
  const [weightKg, setWeightKg] = useState("");
  const [organization, setOrganization] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    const token = getAuthToken();
    const currentRole = getCurrentRole();
    if (token && currentRole) {
      router.replace(currentRole === "doctor" ? "/doctor/dashboard" : "/patient/dashboard");
    }
  }, [router]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      await apiClient.post("/auth/register", {
        role,
        first_name: firstName,
        last_name: lastName,
        email: email.trim(),
        password,
        age: role === "patient" && age ? Number(age) : undefined,
        height_cm: role === "patient" && heightCm ? Number(heightCm) : undefined,
        weight_kg: role === "patient" && weightKg ? Number(weightKg) : undefined,
        organization: role === "doctor" ? organization : undefined,
      });
      const { data: login } = await apiClient.post<{ access_token: string; role: Role }>("/auth/login", {
        role,
        email: email.trim(),
        password,
      });
      setAuthToken(login.access_token, login.role);
      router.push(login.role === "doctor" ? "/doctor/dashboard" : "/patient/dashboard");
    } catch (err: unknown) {
      const detail = err && typeof err === "object" && "response" in err
        ? (err as { response?: { data?: { detail?: string } } }).response?.data?.detail
        : null;
      setError(detail || "Registration failed.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="mx-auto w-full max-w-md">
      <div className="mi-card p-6 md:p-7">
        <h1 className="mb-2 text-2xl font-semibold tracking-tight text-slate-900">Create account</h1>
        <p className="mb-6 text-sm leading-relaxed text-muted">
          Create a patient or doctor account to continue.
        </p>

        <form className="space-y-4" onSubmit={handleSubmit}>
        <div className="space-y-2 text-sm">
          <label className="block text-muted">I am a</label>
          <div className="flex gap-3">
            <button
              type="button"
              onClick={() => setRole("patient")}
              className={`flex-1 rounded-lg border px-4 py-2 text-sm font-medium transition-colors ${
                role === "patient"
                  ? "border-primary bg-pastel-blue text-primary"
                  : "border-border bg-background text-muted hover:bg-surface"
              }`}
            >
              Patient
            </button>
            <button
              type="button"
              onClick={() => setRole("doctor")}
              className={`flex-1 rounded-lg border px-4 py-2 text-sm font-medium transition-colors ${
                role === "doctor"
                  ? "border-primary bg-pastel-blue text-primary"
                  : "border-border bg-background text-muted hover:bg-surface"
              }`}
            >
              Doctor
            </button>
          </div>
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <div className="space-y-1 text-sm">
            <label className="block text-muted" htmlFor="firstName">First name</label>
            <input
              id="firstName"
              type="text"
              required
              value={firstName}
              onChange={(e) => setFirstName(e.target.value)}
              autoComplete="given-name"
              className="mi-input"
            />
          </div>
          <div className="space-y-1 text-sm">
            <label className="block text-muted" htmlFor="lastName">Last name</label>
            <input
              id="lastName"
              type="text"
              required
              value={lastName}
              onChange={(e) => setLastName(e.target.value)}
              autoComplete="family-name"
              className="mi-input"
            />
          </div>
        </div>
        <div className="space-y-1 text-sm">
          <label className="block text-muted" htmlFor="email">Email</label>
          <input
            id="email"
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            autoComplete="email"
            className="mi-input"
          />
        </div>
        {role === "patient" ? (
          <div className="grid gap-3 sm:grid-cols-3">
            <div className="space-y-1 text-sm">
              <label className="block text-muted" htmlFor="age">Age</label>
              <input
                id="age"
                type="number"
                min={0}
                max={120}
                required
                value={age}
                onChange={(e) => setAge(e.target.value)}
                className="mi-input"
              />
            </div>
            <div className="space-y-1 text-sm">
              <label className="block text-muted" htmlFor="heightCm">Height (cm)</label>
              <input
                id="heightCm"
                type="number"
                min={0}
                max={300}
                required
                value={heightCm}
                onChange={(e) => setHeightCm(e.target.value)}
                className="mi-input"
              />
            </div>
            <div className="space-y-1 text-sm">
              <label className="block text-muted" htmlFor="weightKg">Weight (kg)</label>
              <input
                id="weightKg"
                type="number"
                min={0}
                max={500}
                required
                value={weightKg}
                onChange={(e) => setWeightKg(e.target.value)}
                className="mi-input"
              />
            </div>
          </div>
        ) : (
          <div className="space-y-1 text-sm">
            <label className="block text-muted" htmlFor="organization">Company / Hospital</label>
            <input
              id="organization"
              type="text"
              required
              value={organization}
              onChange={(e) => setOrganization(e.target.value)}
              autoComplete="organization"
              className="mi-input"
            />
          </div>
        )}
        <div className="space-y-1 text-sm">
          <label className="block text-muted" htmlFor="password">Password</label>
          <input
            id="password"
            type="password"
            required
            minLength={8}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            autoComplete="new-password"
            className="mi-input"
          />
        </div>

        {error && (
          <div className="rounded-xl border border-urgency-emergency/30 bg-urgency-emergency/5 px-3 py-2 text-sm text-urgency-emergency">
            {error}
          </div>
        )}
        <button
          type="submit"
          disabled={loading}
          className="mi-btn w-full"
        >
          {loading ? "Creating account..." : "Create account"}
        </button>
        </form>

        <div className="mt-6 text-sm">
          <Link href="/auth/login" className="font-medium text-primary hover:underline">
            Already have an account? Sign in
          </Link>
        </div>
      </div>
    </div>
  );
}
