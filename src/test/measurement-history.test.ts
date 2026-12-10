import { describe, it, expect } from "vitest";
import {
  blankRowsFromLatest,
  buildTimeline,
  changeText,
  newDayProblem,
  readEntries,
  sideChange,
  withEntry,
  withoutEntry,
} from "@/lib/measurementHistory";
import { ROM_KIND, STRENGTH_KIND } from "@/components/dashboard/patient-evolution/measurementKinds";

const firstRom = [
  { joint: "Flexão de punho", leftValue: "112.5", rightValue: "68.3" },
  { joint: "Extensão de punho", leftValue: "77.3", rightValue: "50.2" },
];
const assessment = (anamnesis: Record<string, unknown>) => ({
  id: "a1",
  created_at: "2026-10-19T15:00:00Z",
  anamnesis_data: anamnesis,
});

describe("dated measurements between assessments", () => {
  it("a new measurement never changes the one taken at the assessment", () => {
    const before = { chiefComplaint: "Pós-operatório", romTable: firstRom };
    const after = withEntry(before, ROM_KIND, {
      id: "m1",
      date: "2026-12-10",
      rows: [{ joint: "Flexão de punho", leftValue: "112", rightValue: "80" }],
    });
    expect(after.romTable).toEqual(firstRom);
    expect(after.chiefComplaint).toBe("Pós-operatório");
    expect(readEntries(after, ROM_KIND)).toEqual([
      { id: "m1", date: "2026-12-10", rows: [{ joint: "Flexão de punho", leftValue: "112", rightValue: "80" }] },
    ]);
  });

  it("puts the assessment and later measurements on one timeline, oldest first", () => {
    let data: Record<string, unknown> = { romTable: firstRom };
    data = withEntry(data, ROM_KIND, { id: "m2", date: "2026-12-10", rows: [{ joint: "Flexão de punho", leftValue: "", rightValue: "80" }] });
    data = withEntry(data, ROM_KIND, { id: "m1", date: "2026-11-20", rows: [{ joint: "Flexão de punho", leftValue: "", rightValue: "74" }] });
    const points = buildTimeline([assessment(data)], ROM_KIND);
    expect(points.map((p) => [p.kind, p.day])).toEqual([
      ["assessment", "2026-10-19"],
      ["entry", "2026-11-20"],
      ["entry", "2026-12-10"],
    ]);
    expect(points.map((p) => p.rows[0].rightValue)).toEqual(["68.3", "74", "80"]);
  });

  it("editing a dated measurement replaces only that date; removing it keeps the others", () => {
    let data: Record<string, unknown> = { romTable: firstRom };
    data = withEntry(data, ROM_KIND, { id: "m1", date: "2026-11-20", rows: [{ joint: "Flexão de punho", leftValue: "", rightValue: "74" }] });
    data = withEntry(data, ROM_KIND, { id: "m2", date: "2026-12-10", rows: [{ joint: "Flexão de punho", leftValue: "", rightValue: "80" }] });
    data = withEntry(data, ROM_KIND, { id: "m1", date: "2026-11-20", rows: [{ joint: "Flexão de punho", leftValue: "", rightValue: "75" }] });
    expect(readEntries(data, ROM_KIND).map((e) => e.rows[0].rightValue)).toEqual(["75", "80"]);
    data = withoutEntry(data, ROM_KIND, "m1");
    expect(readEntries(data, ROM_KIND).map((e) => e.id)).toEqual(["m2"]);
    expect(data.romTable).toEqual(firstRom);
  });

  it("refuses a measurement without values or with an invalid date", () => {
    expect(() => withEntry({}, ROM_KIND, { id: "m1", date: "2026-12-10", rows: [{ joint: "Flexão de punho", leftValue: "", rightValue: "" }] })).toThrow("empty_measurement");
    expect(() => withEntry({}, ROM_KIND, { id: "m1", date: "10/12/2026", rows: firstRom })).toThrow("invalid_date");
  });

  it("a new measurement starts with the tests of the latest one and no values", () => {
    const blank = blankRowsFromLatest(buildTimeline([assessment({ romTable: firstRom })], ROM_KIND), ROM_KIND);
    expect(blank).toEqual([
      { joint: "Flexão de punho", leftValue: "", rightValue: "" },
      { joint: "Extensão de punho", leftValue: "", rightValue: "" },
    ]);
  });

  it("a single-value test (KEPT) stays single in the new measurement", () => {
    const kept = [{ joint: "Déficit de extensão de joelho (KEPT)", leftValue: "", rightValue: "", singleValue: "5°" }];
    const blank = blankRowsFromLatest(buildTimeline([assessment({ romTable: kept })], ROM_KIND), ROM_KIND);
    expect(blank).toEqual([{ joint: "Déficit de extensão de joelho (KEPT)", leftValue: "", rightValue: "", singleValue: "" }]);
  });

  it("does not accept a future day nor a second measurement on the same day", () => {
    const existing = [{ id: "m1", date: "2026-12-10", rows: firstRom }];
    expect(newDayProblem("2026-12-11", existing, "2026-12-10")).toBe("future");
    expect(newDayProblem("2026-12-10", existing, "2026-12-10")).toBe("duplicate");
    expect(newDayProblem("2026-12-09", existing, "2026-12-10")).toBeNull();
    expect(newDayProblem("", existing, "2026-12-10")).toBe("invalid");
  });

  it("strength follows the same rule and keeps the assessment's dynamometry", () => {
    const first = [{ movement: "Extensão de punho", leftValue: "18", rightValue: "9", unit: "kgf" }];
    const after = withEntry({ strengthTable: first }, STRENGTH_KIND, {
      id: "m1",
      date: "2026-12-10",
      rows: [{ movement: "Extensão de punho", leftValue: "18", rightValue: "12", unit: "kgf" }],
    });
    expect(after.strengthTable).toEqual(first);
    const points = buildTimeline([assessment(after)], STRENGTH_KIND);
    expect(points.map((p) => p.rows[0].rightValue)).toEqual(["9", "12"]);
  });

  it("old records without dated measurements keep working, and broken items are ignored", () => {
    expect(buildTimeline([assessment({ romTable: firstRom })], ROM_KIND)).toHaveLength(1);
    expect(readEntries({ romEntries: [null, { id: "x" }, { id: "y", date: "2026-12-10", rows: [] }] }, ROM_KIND)).toEqual([]);
    expect(buildTimeline([assessment({})], ROM_KIND)).toEqual([]);
  });

  it("describes first to latest without judging it", () => {
    expect(changeText(sideChange([68.3, null, 80]), "°")).toBe("68,3 → 80 (+11,7°)");
    expect(changeText(sideChange([112.5, 110]), "°")).toBe("112,5 → 110 (−2,5°)");
    expect(sideChange([68.3])).toBeNull();
  });
});
