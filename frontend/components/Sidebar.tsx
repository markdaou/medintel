"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

type NavItem = { href: string; label: string };

export function PatientSidebar() {
  const path = usePathname();
  const nav: NavItem[] = [
    { href: "/patient/dashboard", label: "Dashboard" },
    { href: "/patient/cases/new", label: "New Case" },
    { href: "/patient/history", label: "My Medical History" },
    { href: "/patient/appointments", label: "Appointments" },
    { href: "/patient/profile", label: "Profile" },
  ];
  return (
    <aside className="w-60 shrink-0">
      <div className="mi-card p-3">
        <div className="px-2 pb-2 text-[11px] font-semibold text-slate-900">Patient workspace</div>
        <nav className="space-y-1 text-sm">
        {nav.map(({ href, label }) => (
          <Link
            key={href}
            href={href}
            className={`block rounded-lg px-3 py-2 transition-colors ${
              path === href
                ? "bg-primary-soft text-primary font-semibold"
                : "text-slate-700 hover:bg-white/60"
            }`}
          >
            {label}
          </Link>
        ))}
        </nav>
      </div>
    </aside>
  );
}

export function DoctorSidebar() {
  const path = usePathname();
  const nav: NavItem[] = [
    { href: "/doctor/dashboard", label: "Dashboard" },
    { href: "/doctor/appointments", label: "Appointments" },
    { href: "/doctor/profile", label: "Profile" },
  ];
  return (
    <aside className="w-60 shrink-0">
      <div className="mi-card p-3">
        <div className="px-2 pb-2 text-[11px] font-semibold text-slate-900">Doctor workspace</div>
        <nav className="space-y-1 text-sm">
        {nav.map(({ href, label }) => (
          <Link
            key={href}
            href={href}
            className={`block rounded-lg px-3 py-2 transition-colors ${
              path === href
                ? "bg-primary-soft text-primary font-semibold"
                : "text-slate-700 hover:bg-white/60"
            }`}
          >
            {label}
          </Link>
        ))}
        </nav>
      </div>
    </aside>
  );
}
