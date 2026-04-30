import "../tailwind.css";
import type { ReactNode } from "react";

import { AppHeader } from "@/components/AppHeader";
import { CaseAssistantWidget } from "@/components/CaseAssistantWidget";

export const metadata = {
  title: "MedIntel",
  description:
    "Respiratory triage support with structured intake and clinician review. Not a medical device.",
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
          <main className="flex-1">
            <div className="mx-auto max-w-6xl px-4 py-10">{children}</div>
          </main>
          <CaseAssistantWidget />
          <footer className="border-t border-border/70 bg-white/50">
            <div className="mx-auto max-w-6xl px-4 py-6 text-[11px] text-muted">
              MedIntel is educational decision support within the adult respiratory niche only. It is not a diagnosis
              tool, not a treatment generator, and does not produce prescriptions or dosages.
            </div>
          </footer>
        </div>
      </body>
    </html>
  );
}
