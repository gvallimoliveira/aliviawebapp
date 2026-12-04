import { addIsoDays, readinessScore } from "@/lib/periodization";
import { SELF_CHECKIN_KEYS, type SelfCheckinKey } from "@/lib/selfCheckin";

export type HistoryWindow = 7 | 15 | 30;
export type SelfHistoryRow = { checkin_date: string; compositeReadiness?: number | null } & Partial<Record<SelfCheckinKey, number | null>>;
export const historyWindows = (subscription: boolean): HistoryWindow[] => subscription ? [7, 15, 30] : [7];
export function requestHistoryWindow(days: HistoryWindow, subscription: boolean) {
  const locked = !historyWindows(subscription).includes(days);
  return { days: locked ? 7 as const : days, showUpgrade: locked };
}
export const historySelection = (keys: SelfCheckinKey[], key: SelfCheckinKey, subscription: boolean): SelfCheckinKey[] => {
  if (!subscription) return [key];
  return keys.includes(key) ? (keys.length === 1 ? keys : keys.filter(k => k !== key)) : [...keys, key];
};
/** Calendar slots, including unanswered days; never interpolate missing responses. */
export function buildSelfHistory(rows: SelfHistoryRow[], today: string, days: HistoryWindow, subscription: boolean, accompanied = false) {
  const window = historyWindows(subscription).includes(days) ? days : 7;
  const byDay = new Map(rows.map(row => [row.checkin_date, row]));
  return Array.from({ length: window }, (_, i) => {
    const date = addIsoDays(today, i - window + 1);
    const source = byDay.get(date);
    const point: SelfHistoryRow = { checkin_date: date };
    for (const key of SELF_CHECKIN_KEYS) {
      const value = source?.[key];
      point[key] = typeof value === "number" && Number.isFinite(value) && value >= 1 && value <= 10 ? value : null;
    }
    // No composite calculation for self-service; raw PSR stays distinct.
    if (accompanied) point.compositeReadiness = source ? readinessScore(source) : null;
    return point;
  });
}