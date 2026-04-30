"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { DoctorSidebar } from "@/components/Sidebar";
import { bootstrapSession, getCurrentRole } from "@/lib/api";

export default function DoctorLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const router = useRouter();
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let cancel = false;
    (async () => {
      const role = getCurrentRole();
      if (role !== "doctor") {
        router.replace("/auth/login");
        return;
      }
      const ok = await bootstrapSession("doctor");
      if (cancel) return;
      if (!ok) {
        router.replace("/auth/login");
        return;
      }
      setReady(true);
    })();
    return () => {
      cancel = true;
    };
  }, [router]);

  if (!ready) {
    return (
      <div className="mx-auto max-w-6xl">
        <div className="mi-card p-6">
          <p className="text-sm text-muted">Verifying session…</p>
        </div>
      </div>
    );
  }

  return (
    <div className="flex min-h-[70vh] gap-6">
      <DoctorSidebar />
      <div className="flex-1 min-w-0">
        <div className="space-y-6">{children}</div>
      </div>
    </div>
  );
}
