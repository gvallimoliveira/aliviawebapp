import { render, screen, cleanup } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import RomTable, { romDifferenceText } from "@/components/assessment/RomTable";
import { romSideDifference } from "@/lib/romAsymmetry";

vi.mock("@/contexts/LanguageContext", () => ({ useLanguage: () => ({ t: (key: string) => key }) }));
afterEach(cleanup);

describe("ROM side-to-side difference", () => {
  it("gives the difference in degrees and the percentage relative to the larger side", () => {
    expect(romSideDifference({ leftValue: "38°", rightValue: "44°" })).toEqual({ difference: 6, unit: "°", percent: 14, smaller: "left" });
    expect(romSideDifference({ leftValue: "90", rightValue: "81 graus" })).toEqual({ difference: 9, unit: "°", percent: 10, smaller: "right" });
  });
  it("keeps centimetres, decimal commas and the unit written in the movement name", () => {
    expect(romSideDifference({ leftValue: "12 cm", rightValue: "14 cm" })).toMatchObject({ difference: 2, unit: "cm", percent: 14, smaller: "left" });
    expect(romSideDifference({ leftValue: "10,5", rightValue: "12" , joint: "Sentar e alcançar (cm)" })).toMatchObject({ difference: 1.5, unit: "cm" });
    expect(romSideDifference({ leftValue: "10", rightValue: "12", joint: "Flexão" })?.unit).toBe("");
  });
  it("omits the percentage when it has no meaning", () => {
    expect(romSideDifference({ leftValue: "0°", rightValue: "0°" })).toEqual({ difference: 0, unit: "°", percent: null, smaller: null });
    expect(romSideDifference({ leftValue: "-5°", rightValue: "0°" })).toEqual({ difference: 5, unit: "°", percent: null, smaller: "left" });
  });
  it("does not compare text, ranges, one-sided rows or mixed units", () => {
    for (const row of [
      { leftValue: "Normal", rightValue: "40°" }, { leftValue: "40°", rightValue: "" }, { leftValue: "30-40°", rightValue: "40°" },
      { leftValue: "90° com dor", rightValue: "100°" }, { leftValue: "12 cm", rightValue: "40°" },
    ]) expect(romSideDifference(row)).toBeNull();
  });
  it("writes the line in each language", () => {
    const row = { joint: "Lunge", leftValue: "38°", rightValue: "44°" };
    expect(romDifferenceText(row, "pt")).toBe("Diferença 6° · esquerdo 14% menor");
    expect(romDifferenceText(row, "en")).toBe("Difference 6° · left 14% smaller");
    expect(romDifferenceText(row, "es")).toBe("Diferencia 6° · izquierdo 14% menor");
    expect(romDifferenceText({ joint: "x", leftValue: "1,5 cm", rightValue: "3 cm" }, "en")).toBe("Difference 1.5 cm · left 50% smaller");
    expect(romDifferenceText({ joint: "x", leftValue: "40", rightValue: "40" }, "pt")).toBe("Diferença 0 · sem diferença entre os lados");
  });
  it("shows the line in the record table only for comparable rows and leaves the saved rows untouched", () => {
    const value = [{ joint: "Lunge", leftValue: "38°", rightValue: "44°" }, { joint: "Thomas", leftValue: "Positivo", rightValue: "Negativo" }];
    const copy = JSON.parse(JSON.stringify(value));
    render(<RomTable value={value} readOnly lang="pt" />);
    expect(screen.getAllByTestId("rom-difference").map(el => el.textContent)).toEqual(["Diferença 6° · esquerdo 14% menor"]);
    expect(value).toEqual(copy);
  });
});
