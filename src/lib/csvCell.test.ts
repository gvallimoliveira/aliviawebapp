import { describe, expect, it } from "vitest";
import { csvCell } from "./csvCell";

describe("csvCell", () => {
  it("neutralises values that start with a formula character", () => {
    expect(csvCell('=HYPERLINK("http://x")')).toBe(`"'=HYPERLINK(""http://x"")"`);
    expect(csvCell("+1")).toBe(`"'+1"`);
    expect(csvCell("-2")).toBe(`"'-2"`);
    expect(csvCell("@cmd")).toBe(`"'@cmd"`);
    expect(csvCell("  =1+1")).toBe(`"'  =1+1"`);
  });
  it("keeps ordinary values unchanged apart from quoting", () => {
    expect(csvCell("ana@exemplo.com")).toBe('"ana@exemplo.com"');
    expect(csvCell(7)).toBe('"7"');
    expect(csvCell(null)).toBe('""');
  });
});
