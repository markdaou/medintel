"use client";

type Props = {
  /** When false, only hour / minute / AM–PM (pair with a separate date field). */
  includeDate?: boolean;
  dateLabel?: string;
  dateValue: string;
  onDateChange: (value: string) => void;
  hour12: number;
  onHour12: (value: number) => void;
  minute: number;
  onMinute: (value: number) => void;
  isPm: boolean;
  onIsPm: (value: boolean) => void;
  disabled?: boolean;
  compact?: boolean;
};

export function BeirutWallClockFields({
  includeDate = true,
  dateLabel = "Date (Asia/Beirut)",
  dateValue,
  onDateChange,
  hour12,
  onHour12,
  minute,
  onMinute,
  isPm,
  onIsPm,
  disabled = false,
  compact = false,
}: Props) {
  const grid = compact
    ? "flex flex-wrap items-end gap-2"
    : includeDate
      ? "grid gap-2 sm:grid-cols-2 lg:grid-cols-[minmax(0,1fr)_auto_auto_auto] lg:items-end"
      : "flex flex-wrap items-end gap-2";

  return (
    <div className={grid}>
      {includeDate ? (
        <div className={compact ? "min-w-[10rem] flex-1" : ""}>
          <label className="block text-[11px] text-muted mb-1">{dateLabel}</label>
          <input
            type="date"
            value={dateValue}
            onChange={(e) => onDateChange(e.target.value)}
            disabled={disabled}
            className="mi-input mi-focus-ring w-full text-sm"
          />
        </div>
      ) : null}
      <div>
        <label className="block text-[11px] text-muted mb-1">Hour</label>
        <select
          value={hour12}
          onChange={(e) => onHour12(Number(e.target.value))}
          disabled={disabled}
          className="mi-input mi-focus-ring w-full text-sm min-w-[4.5rem]"
        >
          {Array.from({ length: 12 }, (_, i) => i + 1).map((h) => (
            <option key={h} value={h}>
              {h}
            </option>
          ))}
        </select>
      </div>
      <div>
        <label className="block text-[11px] text-muted mb-1">Min</label>
        <input
          type="number"
          min={0}
          max={59}
          value={minute}
          onChange={(e) => {
            const n = Number(e.target.value);
            if (Number.isNaN(n)) return;
            onMinute(Math.min(59, Math.max(0, Math.round(n))));
          }}
          disabled={disabled}
          className="mi-input mi-focus-ring w-full text-sm min-w-[3.5rem]"
        />
      </div>
      <div>
        <label className="block text-[11px] text-muted mb-1">&nbsp;</label>
        <select
          value={isPm ? "pm" : "am"}
          onChange={(e) => onIsPm(e.target.value === "pm")}
          disabled={disabled}
          className="mi-input mi-focus-ring w-full text-sm min-w-[5.5rem]"
        >
          <option value="am">AM</option>
          <option value="pm">PM</option>
        </select>
      </div>
    </div>
  );
}
