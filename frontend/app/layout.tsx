import "../tailwind.css";
import type { ReactNode } from "react";

import { AppHeader } from "@/components/AppHeader";

export const metadata = {
  title: "MedIntel",
  description:
    "Structured adult respiratory intake, triage scaffolding, and clinician review workflows. Not a medical device.",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body className="min-h-screen bg-background text-slate-800 antialiased">
        <div className="pointer-events-none fixed inset-0 -z-10 overflow-hidden">
          <div className="absolute -left-40 -top-48 h-[520px] w-[520px] rounded-full bg-pastel-blue/35 blur-3xl" />
          <div className="absolute -right-40 top-24 h-[520px] w-[520px] rounded-full bg-primary-soft/60 blur-3xl" />
          <div className="absolute left-1/3 top-[520px] h-[520px] w-[520px] rounded-full bg-pastel-green/25 blur-3xl" />
        </div>

        <div className="flex min-h-screen flex-col">
          <AppHeader />
          <main className="flex-1 pt-[92px]">
            <div className="mx-auto max-w-6xl px-4 py-10">{children}</div>
          </main>
          <footer className="border-t border-border/70 bg-white/50">
            <div className="mx-auto max-w-6xl px-4 py-6 text-[11px] text-muted">
              MedIntel provides decision-support tooling within adult respiratory workflows only. It is not a diagnosis
              substitute, automated treatment planner, or source of prescriptions or dosing guidance.
              <span className="mt-2 block text-[10px] text-muted/90">
                Dates and times use Lebanon local time (Asia/Beirut, UTC+2 / UTC+3 with daylight saving).
              </span>
            </div>
          </footer>
        </div>
      </body>
    </html>
  );
}
