"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";

import { BrandMark } from "@/components/BrandMark";
import { apiClient, clearAuthToken, getAuthToken, getCurrentRole, type UserMe } from "@/lib/api";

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
  const [me, setMe] = useState<UserMe | null>(null);
  const router = useRouter();

  const logout = () => {
    clearAuthToken();
    setRole(null);
    setMe(null);
    router.push("/");
  };

  const pathname = usePathname();

  useEffect(() => {
    let cancelled = false;
    const syncFromServer = async () => {
      const token = getAuthToken();
      if (!token) {
        setRole(null);
        setMe(null);
        return;
      }
      try {
        const { data } = await apiClient.get<UserMe>("/auth/me");
        if (cancelled) return;
        setRole(data.role);
        setMe(data);
        window.localStorage.setItem("medintel_role", data.role);
      } catch {
        if (cancelled) return;
        clearAuthToken();
        setRole(null);
        setMe(null);
      }
    };

    // Re-sync when navigating (e.g. after login sets token client-side) and on explicit auth-change events.
    void syncFromServer();

    const onAuthEvent = () => {
      void syncFromServer();
    };
    window.addEventListener("medintel-auth-change", onAuthEvent);
    return () => {
      cancelled = true;
      window.removeEventListener("medintel-auth-change", onAuthEvent);
    };
  }, [pathname]);

  return (
    <header className="fixed inset-x-0 top-0 z-50 overflow-visible border-b border-border/80 bg-white/85 shadow-sm backdrop-blur supports-[backdrop-filter]:bg-white/75">
      <div className="mx-auto flex h-[74px] max-w-6xl items-center justify-between gap-2 overflow-visible px-3 sm:h-[82px] sm:gap-4 sm:px-4">
        <div className="flex min-w-0 items-center gap-2 overflow-visible sm:gap-3">
          <BrandMark size="xl" className="relative z-[2] shrink-0" />
          <nav className="relative z-[3] hidden items-center gap-1 md:flex">
            {!role ? (
              <>
                <HeaderLink href="/" label="About MedIntel" />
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

        <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
          {rightSlot}
          {role && (
            <>
              <span className="hidden max-w-[34vw] truncate rounded-full border border-border/70 bg-surface px-2.5 py-1 text-[10px] font-medium text-slate-700 sm:inline lg:px-3 lg:text-[11px]">
                {role === "doctor" ? "Logged in as Dr." : "Logged in as Patient"} {me?.full_name || ""}
              </span>
              <span className="inline max-w-[44vw] truncate rounded-full border border-border/70 bg-surface px-2 py-1 text-[10px] font-medium text-slate-700 sm:hidden">
                {role === "doctor" ? "Logged in as Dr." : "Logged in as Patient"} {me?.full_name || ""}
              </span>
              <button type="button" onClick={logout} className="mi-btn-secondary h-8 px-2.5 text-xs sm:h-9 sm:px-3 sm:text-sm">
                Log out
              </button>
            </>
          )}
        </div>
      </div>
    </header>
  );
}

