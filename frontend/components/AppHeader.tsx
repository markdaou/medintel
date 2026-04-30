"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";

import { BrandMark } from "@/components/BrandMark";
import { apiClient, clearAuthToken, getAuthToken, getCurrentRole } from "@/lib/api";

type Props = {
  rightSlot?: React.ReactNode;
};

function HeaderLink({ href, label }: { href: string; label: string }) {
  const path = usePathname();
  const active = path === href;
  return (
    <Link
      href={href}
      className={[
        "rounded-lg px-3 py-2 text-sm font-medium transition-colors",
        active ? "bg-primary-soft text-primary" : "text-slate-700 hover:bg-white/50",
      ].join(" ")}
    >
      {label}
    </Link>
  );
}

export function AppHeader({ rightSlot }: Props) {
  const [role, setRole] = useState<ReturnType<typeof getCurrentRole>>(() => getCurrentRole());
  const router = useRouter();

  const logout = () => {
    clearAuthToken();
    setRole(null);
    router.push("/");
  };

  useEffect(() => {
    let cancelled = false;
    const token = getAuthToken();
    if (!token) {
      setRole(null);
      return;
    }
    (async () => {
      try {
        const { data } = await apiClient.get<{ role: "doctor" | "patient" }>("/auth/me");
        if (cancelled) return;
        setRole(data.role);
        window.localStorage.setItem("medintel_role", data.role);
      } catch {
        if (cancelled) return;
        clearAuthToken();
        setRole(null);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  return (
    <header className="sticky top-0 z-40 border-b border-border/80 bg-white/70 backdrop-blur supports-[backdrop-filter]:bg-white/60">
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-4">
        <div className="flex items-center gap-3">
          <BrandMark size="xl" />
          <nav className="hidden items-center gap-1 md:flex">
            <HeaderLink href="/" label="About MedIntel" />
            {!role ? (
              <>
                <HeaderLink href="/auth/login" label="Sign in" />
                <HeaderLink href="/auth/register" label="Create account" />
              </>
            ) : role === "doctor" ? (
              <HeaderLink href="/doctor/dashboard" label="Doctor dashboard" />
            ) : (
              <HeaderLink href="/patient/dashboard" label="My dashboard" />
            )}
          </nav>
        </div>

        <div className="flex items-center gap-2">
          {rightSlot}
          {role && (
            <>
              <span className="hidden rounded-full bg-surface px-2 py-1 text-[11px] font-medium text-slate-700 md:inline">
                Signed in as <span className="capitalize">{role}</span>
              </span>
              <button type="button" onClick={logout} className="mi-btn-secondary h-9 px-3 text-sm">
                Logout
              </button>
            </>
          )}
        </div>
      </div>
    </header>
  );
}

