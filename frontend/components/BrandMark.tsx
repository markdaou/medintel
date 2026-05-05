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
    if (size === "sm") return { w: 160, h: 38 };
    if (size === "md") return { w: 190, h: 44 };
    // Header slot stays layout-compact; visual size comes from CSS scale below.
    if (size === "xl") return { w: 288, h: 56 };
    return { w: 220, h: 52 };
  }, [size]);

  const sizeClass = useMemo(() => {
    if (size === "sm") return "w-[160px] h-[38px]";
    if (size === "md") return "w-[190px] h-[44px]";
    // Scale up inside fixed layout box so the header bar height is unchanged but the logo reads much larger.
    if (size === "xl") return "h-[42px] w-[168px] sm:h-[48px] sm:w-[188px] md:h-[54px] md:w-[216px]";
    return "w-[220px] h-[52px]";
  }, [size]);

  const headerScale =
    size === "xl"
      ? "origin-left scale-[2.92] sm:scale-[3.06] md:scale-[3.22]"
      : "";

  return (
    <Link
      href={href}
      className={`group inline-flex items-center overflow-visible transition-opacity hover:opacity-90 ${className}`}
      aria-label="MedIntel home"
    >
      <span
        className={`relative overflow-visible ${headerScale} ${sizeClass}`}
        style={{ maxWidth: size === "xl" ? undefined : dims.w, maxHeight: size === "xl" ? undefined : dims.h }}
      >
        {imgOk ? (
          <Image
            src={LOGO_SRC}
            alt="MedIntel"
            fill
            sizes="(max-width: 768px) 420px, 520px"
            className="object-contain object-left"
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
