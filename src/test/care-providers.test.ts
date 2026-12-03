import { describe, it, expect } from "vitest";
import { careKey, groupByCareProvider, resolveCareSelection } from "@/lib/careProviders";

const A = { kind: "professional", provider_id: "a" };
const B = { kind: "clinic", provider_id: "b" };
const prog = (id: string, providerKey: string, providerName: string) => ({ id, providerKey, providerName });

describe("care provider selection", () => {
  it("only accepts a selection among 2+ active providers", () => {
    expect(resolveCareSelection("clinic:b", [A, B])).toBe("clinic:b");
    expect(resolveCareSelection("clinic:b", [B])).toBeNull();
    expect(resolveCareSelection("clinic:ended", [A, B])).toBeNull();
    expect(resolveCareSelection(null, [A, B])).toBeNull();
  });

  it("groups programs by prescriber and narrows to the chosen one", () => {
    const programs = [prog("1", careKey(A), "Dr. A"), prog("2", careKey(B), "Clínica B"), prog("3", careKey(A), "Dr. A")];
    const all = groupByCareProvider(programs);
    expect(all.map((g) => [g.name, g.programs.map((p) => p.id)])).toEqual([["Dr. A", ["1", "3"]], ["Clínica B", ["2"]]]);
    const onlyB = groupByCareProvider(programs, careKey(B));
    expect(onlyB.map((g) => g.programs.map((p) => p.id))).toEqual([["2"]]);
  });
});
