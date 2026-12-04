import { describe, it, expect } from "vitest";
import { dailyConduct } from "@/lib/dailyConduct";
const base = { sessions: [], ceiling: 150, maxHr: 180, today: "2026-10-07" };
describe("dailyConduct", () => {
  it("prioriza segurança quando FC passou do teto", () => {
    const r = dailyConduct({ ...base, entries: [{ session_date: "2026-10-06", duration_min: 40, rpe: 6, hr_max: 165 }], checkins: [] });
    expect(r.headline.tone).toBe("stop");
  });
  it("com só 1 check-in bom já orienta", () => {
    const r = dailyConduct({ ...base, entries: [], checkins: [{ checkin_date: "2026-10-07", readiness: 9, sleep: 8 }] });
    expect(r.headline.tone).toBe("go");
  });
  it("detecta nota subestimada", () => {
    const r = dailyConduct({ ...base, entries: [{ session_date: "2026-10-07", duration_min: 40, rpe: 3, hr_avg: 155 }], checkins: [{ checkin_date: "2026-10-07", readiness: 8 }] });
    expect([r.headline, ...r.others].some((i) => i.action.includes("subestimada"))).toBe(true);
  });
  const actions = (checkin: Record<string, number>) => {
    const r = dailyConduct({ ...base, entries: [], checkins: [{ checkin_date: "2026-10-07", readiness: 9, ...checkin }] });
    return { tone: r.headline.tone, all: [r.headline, ...r.others].map((i) => i.action).join(" | ") };
  };
  it("sono: abaixo de 4 é dia de recuperação, 4 ou 5 só movimento leve, 6 ou mais libera", () => {
    expect(actions({ sleep: 3 })).toMatchObject({ tone: "reduce", all: expect.stringContaining("Dia de recuperação") });
    for (const sleep of [4, 5]) expect(actions({ sleep })).toMatchObject({ tone: "reduce", all: expect.stringContaining("Apenas movimento leve") });
    expect(actions({ sleep: 6 }).tone).toBe("go");
  });
  it("dor muscular: acima de 7 só movimentação, 6 a 7 menos séries, abaixo de 6 libera", () => {
    expect(actions({ sleep: 8, soreness: 8 }).all).toContain("Dia só de movimentação");
    for (const soreness of [6, 7]) expect(actions({ sleep: 8, soreness }).all).toContain("menos séries");
    expect(actions({ sleep: 8, soreness: 5 }).tone).toBe("go");
  });
  it("dor alta da região tratada continua soberana sobre sono e dor muscular", () => {
    const r = dailyConduct({ ...base, entries: [], checkins: [{ checkin_date: "2026-10-07", pain: 8, sleep: 3, soreness: 9 }] });
    expect(r.headline.tone).toBe("stop");
    expect(r.headline.action).toContain("Proteja a região tratada");
  });
  it("sono e dor muscular de ontem não decidem hoje", () => {
    const r = dailyConduct({ ...base, entries: [], checkins: [{ checkin_date: "2026-10-06", readiness: 9, sleep: 2, soreness: 9 }] });
    expect([r.headline, ...r.others].some((i) => /recuperação: adie|só de movimentação/.test(i.action))).toBe(false);
  });
  it("sem check-in pede check-in", () => {
    const r = dailyConduct({ ...base, entries: [{ session_date: "2026-10-01", duration_min: 50, rpe: 5 }], checkins: [] });
    expect(r.headline.action).toMatch(/check-in/);
  });
});
