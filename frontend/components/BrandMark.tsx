"use client";

import Image from "next/image";
import Link from "next/link";
import { useMemo, useState } from "react";

type Props = {
  href?: string;
  size?: "sm" | "md" | "lg" | "xl";
  className?: string;
};

const LOGO_SRC = "/media/medintel-logo.png";

export function BrandMark({
  href = "/",
  size = "lg",
  className = "",
}: Props) {
  const [imgOk, setImgOk] = useState(true);

  const dims = useMemo(() => {
    if (size === "sm") return { w: 140, h: 34 };
    if (size === "md") return { w: 170, h: 40 };
    if (size === "xl") return { w: 240, h: 54 };
    return { w: 200, h: 46 };
  }, [size]);

  return (
    <Link
      href={href}
      className={`group inline-flex items-center rounded-xl px-2 py-1 transition-colors hover:bg-white/40 ${className}`}
      aria-label="MedIntel home"
    >
      <span className="relative" style={{ width: dims.w, height: dims.h }}>
        {imgOk ? (
          <Image
            src={LOGO_SRC}
            alt="MedIntel"
            fill
            sizes="(max-width: 768px) 160px, 240px"
            className="object-contain"
            onError={() => setImgOk(false)}
            priority
          />
        ) : (
          <span className="inline-flex h-full w-full items-center justify-center rounded-lg bg-white text-sm font-semibold tracking-tight text-primary ring-1 ring-border">
            MedIntel
          </span>
        )}
      </span>
    </Link>
  );
}

