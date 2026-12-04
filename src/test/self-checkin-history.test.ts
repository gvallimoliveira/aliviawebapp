import { describe, expect, it } from "vitest";
import { buildSelfHistory, historySelection, historyWindows, requestHistoryWindow } from "@/lib/selfCheckinHistory";

describe("personal check-in history", () => {
  it.each([7, 15, 30] as const)("modulates accompanied crisis history for %i days without adding self-service readiness", days => {
    const rows = [7, 8, 9, 10].map((pain, i) => ({ checkin_date: `2026-12-0${i + 1}`, pain, readiness: 10, sleep: 10, soreness: 1, stress: 1, fatigue: 1 }));
    const linked = buildSelfHistory(rows, '2026-12-04', days, true, true);
    expect(linked.slice(-4).map(p => p.compositeReadiness)).toEqual([53, 30, 13, 4]);
    expect(linked.slice(-4).map(p => p.pain)).toEqual([7, 8, 9, 10]);
    expect(buildSelfHistory(rows, '2026-12-04', days, true).every(p => !('compositeReadiness' in p))).toBe(true);
  });
  it('only calculates composite readiness for accompanied patients, preserving raw recovery', () => {
    const rows = [{checkin_date: '2026-12-04', readiness: 8, sleep: 8, pain: 3, soreness: 3, fatigue: 3, stress: 3}];
    const linked = buildSelfHistory(rows, '2026-12-04', 7, true, true);
    expect(linked[6].compositeReadiness).toBe(78);
    expect(linked[6].readiness).toBe(8);
    expect(linked[5].compositeReadiness).toBeNull();
    expect(buildSelfHistory(rows, '2026-12-04', 7, true)[6]).not.toHaveProperty('compositeReadiness');
  });
  it('keeps missing composite values blank and uses only answered items', () => {
    const points = buildSelfHistory([{checkin_date: '2026-12-03'}, {checkin_date: '2026-12-04', sleep: 10}], '2026-12-04', 7, true, true);
    expect(points[5].compositeReadiness).toBeNull();
    expect(points[6].compositeReadiness).toBe(100);
  });
  it.each([15, 30] as const)("invites single-purchase users at the %i-day limit without unlocking data", days => {
    expect(requestHistoryWindow(days, false)).toEqual({ days: 7, showUpgrade: true });
  });
  it("keeps the seven-day view without triggering the invitation", () => {
    expect(requestHistoryWindow(7, false)).toEqual({ days: 7, showUpgrade: false });
  });
  it.each([7, 15, 30] as const)("does not invite subscribers when choosing %i days", days => {
    expect(requestHistoryWindow(days, true)).toEqual({ days, showUpgrade: false });
  });
  it("limits single purchase to seven days even with a thirty-day request", () => {
    expect(historyWindows(false)).toEqual([7]);
    const points = buildSelfHistory([{ checkin_date: "2026-11-15", pain: 8 }], "2026-12-04", 30, false);
    expect(points).toHaveLength(7);
    expect(points[0].checkin_date).toBe("2026-11-28");
    expect(points.every(p => p.pain === null)).toBe(true);
  });
  it("offers subscription windows of seven, fifteen and thirty calendar days", () => {
    expect(historyWindows(true)).toEqual([7, 15, 30]);
    expect(buildSelfHistory([], "2026-12-04", 15, true)).toHaveLength(15);
    const points = buildSelfHistory([], "2026-12-04", 30, true);
    expect(points[0].checkin_date).toBe("2026-11-05");
    expect(points[29].checkin_date).toBe("2026-12-04");
  });
  it("leaves skipped days and missing scales null without reversing recovery scores", () => {
    const points = buildSelfHistory([{ checkin_date: "2026-12-02", pain: 6, sleep: 8 }, { checkin_date: "2026-12-04", pain: 4, sleep: 9 }], "2026-12-04", 7, true);
    expect(points[4].pain).toBe(6);
    expect(points[4].sleep).toBe(8);
    expect(points[5].pain).toBeNull();
    expect(points[6].pain).toBe(4);
    expect(points[6].readiness).toBeNull();
  });
  it("selects one scale for single purchase and permits comparisons for subscribers", () => {
    expect(historySelection(["pain"], "sleep", false)).toEqual(["sleep"]);
    expect(historySelection(["pain"], "sleep", true)).toEqual(["pain", "sleep"]);
    expect(historySelection(["pain"], "pain", true)).toEqual(["pain"]);
  });
});