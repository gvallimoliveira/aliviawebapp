import { describe, expect, it } from "vitest";
import { hepSetsSchema, writeHepDosage, readHepDosage, HEP_ISOMETRY_OPTIONS } from "@/lib/hepDosage";
import { parseReps } from "@/lib/hepLoad";

describe("manual HEP dosage", () => {
  it("accepts only integer sets from 1 to 5", () => {
    expect(hepSetsSchema.parse("1")).toBe(1);
    expect(hepSetsSchema.parse("5")).toBe(5);
    for (const value of ["0", "6", "2.5", "bad"]) expect(hepSetsSchema.safeParse(value).success).toBe(false);
  });
  it("accepts repetitions from 1 to 25", () => {
    expect(writeHepDosage("repetitions", "1")).toBe("1");
    expect(writeHepDosage("repetitions", "25")).toBe("25");
    for (const value of ["0", "26", "3.5", "<script>"]) expect(writeHepDosage("repetitions", value)).toBeNull();
  });
  it("accepts every whole second from 5 to 60 and retains the hold-time contract", () => {
    expect(HEP_ISOMETRY_OPTIONS).toHaveLength(56);
    for (let seconds = 5; seconds <= 60; seconds++) {
      expect(writeHepDosage("isometry", String(seconds))).toBe(`${seconds}s`);
      expect(parseReps(`${seconds}s`)).toEqual({ reps: null, hold: seconds });
    }
    for (const value of ["4", "61", "5.5", "bad"]) expect(writeHepDosage("isometry", value)).toBeNull();
  });
  it("reads existing repetitions, ranges and holds without rewriting them", () => {
    expect(readHepDosage("12-15")).toEqual({ mode: "repetitions", value: "12-15" });
    expect(readHepDosage("30s")).toEqual({ mode: "isometry", value: "30" });
    expect(readHepDosage("90s")).toEqual({ mode: "isometry", value: "90" });
    expect(readHepDosage("10")).toEqual({ mode: "repetitions", value: "10" });
  });
});