/**
 * Lebanon uses IANA zone Asia/Beirut (EET/EEST). (+961 is the phone country code, not the TZ.)
 */
import { formatInTimeZone, fromZonedTime } from "date-fns-tz";

export const LB_TZ = "Asia/Beirut";

function toD(v: string | Date | null | undefined): Date | null {
  if (v == null || v === "") return null;
  const d = typeof v === "string" ? new Date(v) : v;
  return Number.isNaN(d.getTime()) ? null : d;
}

/** Calendar date + clock in Beirut → UTC instant (for API payloads). */
export function beirut12hWallToUtcIso(
  dateYmd: string,
  hour12: number,
  minute: number,
  isPm: boolean,
): string {
  const ds = dateYmd.trim();
  if (!ds) throw new Error("Date required");
  const h12 = Math.min(12, Math.max(1, Math.round(hour12)));
  const mm = Math.min(59, Math.max(0, Math.round(minute)));
  let hh24: number;
  if (h12 === 12) {
    hh24 = isPm ? 12 : 0;
  } else {
    hh24 = isPm ? h12 + 12 : h12;
  }
  const wall = `${ds}T${String(hh24).padStart(2, "0")}:${String(mm).padStart(2, "0")}:00`;
  return fromZonedTime(wall, LB_TZ).toISOString();
}

export type Beirut12hParts = {
  dateYmd: string;
  hour12: number;
  minute: number;
  isPm: boolean;
};

/** Default form values: current wall time in Beirut + offset. */
export function defaultBeirut12hParts(offsetMs = 3_600_000): Beirut12hParts {
  const iso = new Date(Date.now() + offsetMs).toISOString();
  return (
    utcIsoToBeirut12hParts(iso) ?? {
      dateYmd: formatInTimeZone(new Date(), LB_TZ, "yyyy-MM-dd"),
      hour12: 9,
      minute: 0,
      isPm: false,
    }
  );
}

/** UTC / ISO instant → Beirut wall-clock parts for 12h form controls. */
export function utcIsoToBeirut12hParts(iso: string | Date | null | undefined): Beirut12hParts | null {
  const d = toD(iso);
  if (!d) return null;
  const dateYmd = formatInTimeZone(d, LB_TZ, "yyyy-MM-dd");
  const hour24 = Number(formatInTimeZone(d, LB_TZ, "H"));
  const minute = Number(formatInTimeZone(d, LB_TZ, "m"));
  const isPm = hour24 >= 12;
  let hour12 = hour24 % 12;
  if (hour12 === 0) hour12 = 12;
  return { dateYmd, hour12, minute, isPm };
}

/** e.g. 04 May 2026, 02:30 PM (Beirut, 12-hour clock) */
export function formatDateTimeLb(iso: string | Date | null | undefined): string {
  const d = toD(iso);
  if (!d) return "";
  return formatInTimeZone(d, LB_TZ, "dd MMM yyyy, hh:mm a");
}

/** e.g. 04 May 2026 */
export function formatDateLb(iso: string | Date | null | undefined): string {
  const d = toD(iso);
  if (!d) return "";
  return formatInTimeZone(d, LB_TZ, "dd MMM yyyy");
}

/**
 * @deprecated Prefer `beirut12hWallToUtcIso` + `BeirutWallClockFields`.
 * Interpret datetime-local string (no offset) as Asia/Beirut wall time → UTC ISO for the API.
 */
export function beirutDatetimeLocalToUtcIso(ymdTHm: string): string {
  const compact = ymdTHm.trim().replace(/\s+/, "T");
  return fromZonedTime(compact, LB_TZ).toISOString();
}

/** Combine HTML date + 24h `type="time"` (HH:mm) as Lebanon wall time → UTC ISO. */
export function beirutDateAndTimeToUtcIso(dateStr: string, timeStr: string): string | null {
  const ds = dateStr.trim();
  if (!ds) return null;
  const tr = timeStr.trim() || "09:00";
  return fromZonedTime(`${ds}T${tr}`, LB_TZ).toISOString();
}
