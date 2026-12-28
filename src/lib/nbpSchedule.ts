/**
 * Daily 09:00 Europe/Warsaw synchronization schedule helper for NBP FX rates.
 *
 * Ensures both the server `/api/nbp` cache and the client `LiveNbpTicker`
 * automatically roll over and refresh EUR/USD/CHF/GBP rates every day at 09:00 Warsaw time.
 */

const WARSAW_TZ = "Europe/Warsaw";
const SYNC_HOUR = 9;

interface WarsawParts {
  year: number;
  month: number;
  day: number;
  hour: number;
  minute: number;
  second: number;
}

function getWarsawParts(now: Date): WarsawParts {
  const fmt = new Intl.DateTimeFormat("en-GB", {
    timeZone: WARSAW_TZ,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: false,
  });
  const parts = fmt.formatToParts(now);
  const pick = (type: string) =>
    Number(parts.find((p) => p.type === type)?.value ?? "0");
  const hourRaw = pick("hour");
  return {
    year: pick("year"),
    month: pick("month"),
    day: pick("day"),
    hour: hourRaw === 24 ? 0 : hourRaw,
    minute: pick("minute"),
    second: pick("second"),
  };
}

function formatYmd(year: number, month: number, day: number): string {
  return `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}

/**
 * Returns the active daily 09:00 Europe/Warsaw sync slot key:
 * - At or after 09:00 Warsaw time: `YYYY-MM-DD@09:00`
 * - Before 09:00 Warsaw time: `<previous-day>@09:00`
 */
export function getWarsawDaily9AmSlotKey(now: Date = new Date()): string {
  const p = getWarsawParts(now);
  if (p.hour >= SYNC_HOUR) {
    return `${formatYmd(p.year, p.month, p.day)}@09:00`;
  }
  const prevUtc = new Date(Date.UTC(p.year, p.month - 1, p.day - 1));
  return `${formatYmd(
    prevUtc.getUTCFullYear(),
    prevUtc.getUTCMonth() + 1,
    prevUtc.getUTCDate()
  )}@09:00`;
}

/**
 * Returns milliseconds remaining until the next 09:00:05 Europe/Warsaw sync point
 * (minimum 5 seconds, maximum 24 hours + 5 seconds).
 */
export function getMsUntilNextWarsaw9Am(now: Date = new Date()): number {
  const p = getWarsawParts(now);
  const secondsSinceMidnight = p.hour * 3600 + p.minute * 60 + p.second;
  const targetSeconds = SYNC_HOUR * 3600 + 5; // 09:00:05
  let deltaSec = targetSeconds - secondsSinceMidnight;
  if (deltaSec <= 0) {
    deltaSec += 24 * 3600;
  }
  return Math.max(5_000, deltaSec * 1000);
}
