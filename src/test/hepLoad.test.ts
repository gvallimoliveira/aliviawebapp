import { describe, it, expect } from "vitest";
import { parseItem, summarizeHep, parseReps, parseFrequency, weeklyRegionVolume, compareHep, regionDeltaLabel, fmtPt } from "@/lib/hepLoad";

const base = { name: "x", region: "knee", frequency: "3x/semana" };

describe("hepLoad", () => {
  it("3x10 e 10x3 têm o mesmo volume e intensidades diferentes", () => {
    const a = parseItem({ ...base, sets: "3", reps: "10" });
    const b = parseItem({ ...base, sets: "10", reps: "3" });
    expect(a.totalReps).toBe(30);
    expect(b.totalReps).toBe(30);
    expect(a.volume).toBe("moderate");
    expect(b.volume).toBe("moderate");
    expect(a.intensity).toBe("moderate");
    expect(b.intensity).toBe("high");
  });

  it("isometria por tempo", () => {
    expect(parseReps("30s")).toEqual({ reps: null, hold: 30 });
    expect(parseItem({ ...base, sets: "3", reps: "5s" }).intensity).toBe("high");
    expect(parseItem({ ...base, sets: "3", reps: "10 seg" }).intensity).toBe("moderate");
    expect(parseItem({ ...base, sets: "3", reps: "30s" }).intensity).toBe("light");
  });

  it("volume de carga e séries semanais por região", () => {
    const s = summarizeHep([
      { ...base, sets: "3", reps: "10", loadType: "kg", loadKg: 20 },
      { ...base, region: "hip", sets: "2", reps: "15", frequency: "diário" },
    ]);
    expect(s.volumeLoad).toBe(600);
    expect(s.byRegion.find((r) => r.region === "hip")!.weeklySets).toBe(14);
    expect(s.byRegion.find((r) => r.region === "knee")!.volume).toBe("low");
    expect(s.sessionsPerWeek).toBe(7);
    expect(parseFrequency("2x/semana")).toBe(2);
  });

  it("faixa de séries semanais por região: leve até 15, moderada 16-29, alta a partir de 30", () => {
    expect(weeklyRegionVolume(15)).toBe("low");
    expect(weeklyRegionVolume(16)).toBe("moderate");
    expect(weeklyRegionVolume(29)).toBe("moderate");
    expect(weeklyRegionVolume(30)).toBe("high");
  });

  it("objetivo pondera a carga e esforço fica entre 5 e 9", () => {
    const s = summarizeHep([
      { ...base, sets: "3", reps: "10", category: "strengthening" },
      { ...base, sets: "4", reps: "10", category: "stabilization" },
      { ...base, sets: "3", reps: "30s", category: "mobility" },
    ]);
    expect(s.weeklySets).toBe(15);
    expect(s.targetRpe).toBe(7);
    const l = summarizeHep([{ ...base, sets: "2", reps: "20", category: "strengthening" }]);
    expect(l.targetRpe).toBe(5.5);
  });
});

describe("comparação com o programa anterior", () => {
  const f = "3x/semana";
  const prev = summarizeHep([
    { name: "Agachamento", region: "hip", sets: "3", reps: "10", frequency: f },
    { name: "Retração cervical", region: "cervical", sets: "3", reps: "10", frequency: f },
    { name: "Ponte", region: "hip", sets: "2", reps: "10", frequency: f },
  ]);
  const cur = summarizeHep([
    { name: "Agachamento", region: "hip", sets: "4", reps: "10", frequency: f },
    { name: "Retração cervical", region: "cervical", sets: "3", reps: "10", frequency: f },
    { name: "Afundo", region: "hip", sets: "3", reps: "10", frequency: f },
    { name: "Panturrilha", region: "ankle", sets: "3", reps: "10", frequency: f },
  ]);
  const c = compareHep(prev, cur);
  const by = (r: string) => c.regions.find((x) => x.region === r)!;

  it("variação por região e alerta só acima do teto de 10%", () => {
    expect(by("hip")).toMatchObject({ prev: 15, cur: 21, pct: 40, overCap: true });
    expect(by("cervical")).toMatchObject({ pct: 0, overCap: false });
    expect(regionDeltaLabel(by("hip"), true)).toBe("+40% desde o programa anterior");
    expect(regionDeltaLabel(by("cervical"), true)).toBe("sem mudança");
  });

  it("região nova não gera percentual nem alerta", () => {
    expect(by("ankle")).toMatchObject({ prev: 0, pct: null, overCap: false });
    expect(regionDeltaLabel(by("ankle"), true)).toBe("nova neste programa");
  });

  it("primeiro programa não recebe rótulo de comparação", () => {
    expect(regionDeltaLabel(undefined, false)).toBeNull();
  });

  it("lista exercícios que entraram e saíram", () => {
    expect(c.added).toEqual(["Afundo", "Panturrilha"]);
    expect(c.removed).toEqual(["Ponte"]);
  });

  it("aumento de exatamente 10% não alerta; redução nunca alerta", () => {
    const a = summarizeHep([{ name: "A", region: "knee", sets: "10", reps: "10", frequency: "1x/semana" }]);
    const b = summarizeHep([{ name: "A", region: "knee", sets: "11", reps: "10", frequency: "1x/semana" }]);
    expect(compareHep(a, b).regions[0]).toMatchObject({ pct: 10, overCap: false });
    expect(compareHep(b, a).regions[0].overCap).toBe(false);
  });

  it("números com vírgula decimal", () => {
    expect(fmtPt(6.5)).toBe("6,5");
  });
});
