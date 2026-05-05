"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { apiClient, getAuthToken, getCurrentRole, setAuthToken } from "@/lib/api";

type Role = "doctor" | "patient";

export default function LoginPage() {
  const router = useRouter();
  const [role, setRole] = useState<Role | null>(null);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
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
    if (!role) return;
    setError(null);
    setLoading(true);
    try {
      const { data } = await apiClient.post<{ access_token: string; role: Role }>("/auth/login", {
        role,
        email: email.trim(),
        password,
      });
      setAuthToken(data.access_token, data.role);
      router.push(data.role === "doctor" ? "/doctor/dashboard" : "/patient/dashboard");
    } catch (err: unknown) {
      const detail = err && typeof err === "object" && "response" in err
        ? (err as { response?: { data?: { detail?: string } } }).response?.data?.detail
        : null;
      setError(detail || "Unable to sign in. Please check your credentials.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="mx-auto w-full max-w-md">
      <div className="mi-card p-6 md:p-7">
        <h1 className="mb-2 text-2xl font-semibold tracking-tight text-slate-900">Sign in</h1>
        <p className="mb-6 text-sm leading-relaxed text-muted">
          Choose your role, then sign in to continue to your dashboard.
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

        {role && (
          <>
            <div className="space-y-1 text-sm">
              <label className="block text-muted" htmlFor="email">
                Email
              </label>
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
            <div className="space-y-1 text-sm">
              <label className="block text-muted" htmlFor="password">
                Password
              </label>
              <input
                id="password"
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                autoComplete="current-password"
                className="mi-input"
              />
            </div>
          </>
        )}

        {error && (
          <div className="rounded-xl border border-urgency-emergency/30 bg-urgency-emergency/5 px-3 py-2 text-sm text-urgency-emergency">
            {error}
          </div>
        )}
        <button
          type="submit"
          disabled={loading || !role}
          className="mi-btn w-full"
        >
          {loading ? "Signing in..." : "Sign in"}
        </button>
        </form>

        <div className="mt-6 text-sm">
          <Link href="/auth/register" className="font-medium text-primary hover:underline">
            Create an account
          </Link>
        </div>
      </div>
    </div>
  );
}
