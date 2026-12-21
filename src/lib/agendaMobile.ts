// Pure helpers for the one-day Agenda shown on phones. Presentation only: they never
// change what is fetched for other screens, occupancy, pricing or attendance.
import { addDays, format, startOfWeek } from "date-fns";
import { toMinutes } from "@/lib/appointmentTime";

/** Monday-first week holding the date. */
export function weekOf(date: Date): Date[] {
  const monday = startOfWeek(date, { weekStartsOn: 1 });
  return Array.from({ length: 7 }, (_, i) => addDays(monday, i));
}

export type DayMarker = "care" | "commitment";
type MarkerRow = { appointment_date: string; status?: string | null; service_type?: string | null };

/** One marker per day: care wins over personal commitments; cancelled rows mark nothing. */
export function dayMarkers<T extends MarkerRow>(rows: T[], isVisible: (row: T) => boolean = () => true): Map<string, DayMarker> {
  const out = new Map<string, DayMarker>();
  for (const row of rows) {
    if (row.status === "cancelled" || !isVisible(row)) continue;
    if (row.service_type === "compromisso") {
      if (!out.has(row.appointment_date)) out.set(row.appointment_date, "commitment");
    } else out.set(row.appointment_date, "care");
  }
  return out;
}

export const SWIPE_MIN_PX = 60;
export const SWIPE_MAX_MS = 600;

/**
 * Day change for a finger movement over the grid: +1 next day, -1 previous, 0 none.
 * Strict on purpose, because the same surface scrolls vertically and lifts cards on long press.
 */
export function swipeDayStep(dx: number, dy: number, elapsedMs: number): -1 | 0 | 1 {
  if (elapsedMs > SWIPE_MAX_MS) return 0;
  if (Math.abs(dx) < SWIPE_MIN_PX || Math.abs(dx) < 2 * Math.abs(dy)) return 0;
  return dx < 0 ? 1 : -1;
}

/** Offset of the current-time line inside its hour row, or null when the row is another hour. */
export function nowLineTop(now: Date, slot: string, rowPx: number): number | null {
  if (parseInt(slot.slice(0, 2), 10) !== now.getHours()) return null;
  return Math.round((now.getMinutes() / 60) * rowPx);
}

/** Hour row the day opens on: an hour before now for today, else the first appointment; null keeps the top. */
export function initialScrollSlot(slots: string[], dayTimes: (string | null | undefined)[], isToday: boolean, now: Date): string | null {
  if (!slots.length) return null;
  const hours = slots.map((s) => parseInt(s.slice(0, 2), 10));
  const pick = (hour: number) => {
    const clamped = Math.min(Math.max(hour, hours[0]), hours[hours.length - 1]);
    return slots[hours.indexOf(clamped)] ?? null;
  };
  if (isToday) return pick(now.getHours() - 1);
  const starts = dayTimes.map((t) => toMinutes(t)).filter((m): m is number => m != null);
  if (!starts.length) return null;
  return pick(Math.floor(Math.min(...starts) / 60));
}

export const dayKey = (date: Date) => format(date, "yyyy-MM-dd");
