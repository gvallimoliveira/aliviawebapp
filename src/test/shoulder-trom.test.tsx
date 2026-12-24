import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import { shoulderRotationKind, shoulderTromFromRows, tromBand } from "@/lib/shoulderTrom";
import { tromLine } from "@/lib/shoulderTromText";
import { buildAdmReport } from "@/lib/assessmentReportData";
import { describeRom } from "../../supabase/functions/_shared/objective-tests";
import { buildMeasurementEvolutionBlock } from "../../supabase/functions/_shared/measurementEvolution";
import { ShoulderTromSummary } from "@/components/assessment/RomTable";
import { mergePendingIntoRom } from "@/components/inclinometer/pendingImport";

const er = { joint: "Rotação externa de ombro", leftValue: "90°", rightValue: "85°" };
const ir = { joint: "Rotação interna de ombro", leftValue: "75°", rightValue: "62°" };

describe("shoulder total rotation arc (TROM)", () => {
  it("uses the bands set by Guilherme: up to 5° desirable, up to 10° reference, above 10° beyond", () => {
    expect([0, 5, 6, 10, 11].map(tromBand)).toEqual(["desired", "desired", "reference", "reference", "above"]);
  });
  it("recognises typed shoulder rotation names and nothing else", () => {
    expect(shoulderRotationKind("Rot. int. ombro")).toBe("ir");
    expect(shoulderRotationKind("RE ombro")).toBe("er");
    expect(shoulderRotationKind("Shoulder external rotation")).toBe("er");
    expect(shoulderRotationKind("Rotación medial del hombro")).toBe("ir");
    expect(shoulderRotationKind("Rotação interna de quadril")).toBeNull();
    expect(shoulderRotationKind("Flexão de ombro")).toBeNull();
    expect(shoulderRotationKind("Rotação interna")).toBeNull();
  });
  it("sums ER + IR per side and reads the side difference", () => {
    expect(shoulderTromFromRows([er, ir])).toEqual({
      status: "ok", left: { er: 90, ir: 75, total: 165 }, right: { er: 85, ir: 62, total: 147 }, difference: 18, band: "above",
    });
    expect(tromLine(shoulderTromFromRows([er, { ...ir, rightValue: "73" }]) as never, "pt"))
      .toBe("Esquerdo 165° (RE 90° + RI 75°) · Direito 158° (RE 85° + RI 73°) · Diferença entre os lados 7° (acima de 5° e até 10° · dentro do limite de referência)");
  });
  it("needs the four measures as lone angles and never sums unpaired copies", () => {
    expect(shoulderTromFromRows([er])).toBeNull();
    expect(shoulderTromFromRows([er, { ...ir, rightValue: "" }])).toBeNull();
    expect(shoulderTromFromRows([er, { ...ir, rightValue: "60° com dor" }])).toBeNull();
    expect(shoulderTromFromRows([er, { ...ir, leftValue: "12 cm" }])).toBeNull();
    expect(shoulderTromFromRows([er, ir, { joint: "Rotação interna de ombro a 90°", leftValue: "70", rightValue: "60" }])).toEqual({ status: "ambiguous" });
  });
  it("is computed from the measures the inclinometer sends to the mobility table", () => {
    const rows = mergePendingIntoRom([], [{ joint: "Rotação externa de ombro", left: 90, right: 85 }, { joint: "Rotação interna de ombro", left: 75, right: 73 }]);
    expect(shoulderTromFromRows(rows)).toMatchObject({ status: "ok", difference: 7, band: "reference" });
  });
  it("reaches the report on the assessment day and after a re-measurement", () => {
    expect(buildAdmReport({ romTable: [er, ir] }, "pt").trom).toMatchObject({ base: { status: "ok", difference: 18 }, current: null });
    const followUp = buildAdmReport({ romTable: [er, ir], romEntries: [{ id: "m1", date: "2026-12-20", rows: [{ joint: "Rotação interna de ombro", leftValue: "75", rightValue: "72" }] }] }, "pt").trom;
    expect(followUp.current).toMatchObject({ status: "ok", right: { er: 85, ir: 72, total: 157 }, difference: 8, band: "reference" });
    expect(buildAdmReport({ romTable: [{ joint: "Flexão de ombro", leftValue: "170", rightValue: "160" }] }, "pt").trom).toEqual({ base: null, current: null });
  });
  it("reaches every AI prompt with the computed numbers and the fixed rule", () => {
    const text = describeRom([er, ir]) || "";
    expect(text).toContain("L 165° (ER 90° + IR 75°) | R 147° (ER 85° + IR 62°) | side difference 18° → above the 10° reference limit");
    expect(text).toContain("never a diagnosis by itself");
    expect(describeRom([{ joint: "Flexão de ombro", leftValue: "170", rightValue: "160" }])).not.toContain("TROM");
    const timeline = buildMeasurementEvolutionBlock({ strength: [], rom: [
      { movement: "Rotação externa de ombro", points: [{ date: "2026-12-01", source: "assessment", left: 90, right: 85 }, { date: "2026-12-20", source: "entry", left: 90, right: 88 }] },
      { movement: "Rotação interna de ombro", points: [{ date: "2026-12-01", source: "assessment", left: 75, right: 62 }, { date: "2026-12-20", source: "entry", left: 75, right: 72 }] },
    ] });
    expect(timeline).toContain("[2026-12-01] L 165° | R 147° | side difference 18°");
    expect(timeline).toContain("[2026-12-20] L 165° | R 160° | side difference 5° (up to 5°, desirable range)");
  });
  it("shows on the mobility table only when it can be computed", () => {
    const { rerender } = render(<ShoulderTromSummary rows={[er]} lang="pt" />);
    expect(screen.queryByTestId("rom-shoulder-trom")).toBeNull();
    rerender(<ShoulderTromSummary rows={[er, ir]} lang="pt" />);
    expect(screen.getByTestId("rom-shoulder-trom").textContent).toContain("Esquerdo 165° (RE 90° + RI 75°)");
    expect(screen.getByTestId("rom-shoulder-trom").textContent).toContain("18°");
  });
});
