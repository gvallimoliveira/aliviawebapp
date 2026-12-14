import { describe, expect, it } from "vitest";
import { painScoreStepAnswered, withUnmeasuredPain } from "@/lib/anamnesisPainScore";
import { effortAnswered, selfCheckinAnswers } from "@/lib/selfCheckin";
import { readinessScore } from "@/lib/periodization";

describe("an untouched scale never becomes a recorded value", () => {
  it("keeps the self-assessment pain step open until a score is chosen", () => {
    expect(painScoreStepAnswered({ painScore: 5, chiefComplaints: ["a"] }, false)).toBe(false);
    expect(painScoreStepAnswered({ painScore: 5, chiefComplaints: ["a"] }, true)).toBe(true);
  });
  it("accepts an explicit zero as no pain", () => {
    expect(painScoreStepAnswered({ painScore: 0, chiefComplaints: ["a"] }, true)).toBe(true);
  });
  it("requires a score for every region in the per-region mode", () => {
    const base = { painScore: 4, painScoreMode: "per_region" as const, chiefComplaints: ["a", "b"] };
    expect(painScoreStepAnswered({ ...base, painScoresPerRegion: { a: 4 } }, true)).toBe(false);
    expect(painScoreStepAnswered({ ...base, painScoresPerRegion: { a: 4, b: 0 } }, false)).toBe(true);
  });
  it("leaves pain blank when the reassessment did not ask the scale", () => {
    expect(withUnmeasuredPain({ painScore: 5 }, { asked: false, answered: false }).painScore).toBeNull();
    expect(withUnmeasuredPain({ painScore: 7 }, { asked: true, answered: true }).painScore).toBe(7);
  });
  it("stores unanswered check-in scales as blank, not 5", () => {
    expect(selfCheckinAnswers({ pain: 3, sleep: 8 })).toEqual({ pain: 3, soreness: null, sleep: 8, stress: null, fatigue: null, readiness: null });
  });
  it("computes readiness only from answered scales", () => {
    expect(readinessScore({ pain: 1, sleep: 10 })).toBe(100);
    expect(readinessScore({})).toBeNull();
  });
  it("treats effort as answered only after a choice, zero included", () => {
    expect(effortAnswered(null)).toBe(false);
    expect(effortAnswered(undefined)).toBe(false);
    expect(effortAnswered(0)).toBe(true);
    expect(effortAnswered(7)).toBe(true);
  });
});
