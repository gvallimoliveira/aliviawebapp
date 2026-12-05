import { describe, it, expect } from "vitest";
import { parseItem, summarizeHep, summarizeSnapshot, parseReps, parseFrequency, weeklyRegionVolume, compareHep, pickBaseline, regionDeltaLabel, fmtPt } from "@/lib/hepLoad";

const base = { name: "x", region: "knee", frequency: "3x/semana" };

describe("hepLoad", () => {
  it("repetições não definem a intensidade: 3x10 e 10x3 são moderados sem escolha", () => {
    const a = parseItem({ ...base, sets: "3", reps: "10" });
    const b = parseItem({ ...base, sets: "10", reps: "3" });
    expect(a.totalReps).toBe(30);
    expect(b.totalReps).toBe(30);
    expect(a.intensity).toBe("moderate");
    expect(b.intensity).toBe("moderate");
  });

  it("tempo de isometria não define a intensidade; só o esforço escolhido", () => {
    expect(parseReps("30s")).toEqual({ reps: null, hold: 30 });
    expect(parseItem({ ...base, sets: "3", reps: "5s" }).intensity).toBe("moderate");
    expect(parseItem({ ...base, sets: "3", reps: "30s" }).intensity).toBe("moderate");
    expect(parseItem({ ...base, sets: "3", reps: "30s", effort: "high" }).intensity).toBe("high");
    expect(parseItem({ ...base, sets: "3", reps: "5s", effort: "light" }).intensity).toBe("light");
  });

  it("esforço escolhido alimenta o esforço alvo: Leve 5,5 · Moderado 7 · Intenso 8,5", () => {
    const one = (effort?: string) => summarizeHep([{ ...base, sets: "3", reps: "10", effort }]);
    expect(one("light").targetRpe).toBe(5.5);
    expect(one().targetRpe).toBe(7);
    expect(one("moderate").targetRpe).toBe(7);
    expect(one("high").targetRpe).toBe(8.5);
    expect(one("high").hasHigh).toBe(true);
    expect(one().hasHigh).toBe(false);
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
    const l = summarizeHep([{ ...base, sets: "2", reps: "20", category: "strengthening", effort: "light" }]);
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

  const one = (sets: string, freq = "1x/semana") => summarizeHep([{ name: "A", region: "knee", sets, reps: "10", frequency: freq }]);

  it("aumento de exatamente 10% não alerta; redução nunca alerta", () => {
    expect(compareHep(one("30"), one("33")).regions[0]).toMatchObject({ pct: 10, overCap: false });
    expect(compareHep(one("33"), one("30")).regions[0].overCap).toBe(false);
  });

  it("alerta exige mais de 10% E pelo menos 3 séries efetivas a mais", () => {
    // 9 → 10 séries: +11%, mas só 1 série a mais → sem alerta
    expect(compareHep(one("3", "3x/semana"), one("5", "2x/semana")).regions[0]).toMatchObject({ prev: 9, cur: 10, pct: 11, overCap: false });
    // 9 → 11: +22%, 2 séries → sem alerta
    expect(compareHep(one("9"), one("11")).regions[0].overCap).toBe(false);
    // 9 → 12: +33%, 3 séries → alerta
    expect(compareHep(one("9"), one("12")).regions[0]).toMatchObject({ pct: 33, overCap: true });
    // 40 → 43: 3 séries, mas só +8% → sem alerta
    expect(compareHep(one("40"), one("43")).regions[0].overCap).toBe(false);
  });

  it("os dois limites do alerta são parâmetros", () => {
    expect(compareHep(one("9"), one("10"), 10, 1).regions[0].overCap).toBe(true);
    expect(compareHep(one("9"), one("12"), 50, 3).regions[0].overCap).toBe(false);
  });

  it("edição compara com a última versão salva; sem alteração, com a anterior a ela", () => {
    const snap = (sets: string) => summarizeSnapshot([{ name: "A", region: "knee", sets, reps: "10", frequency: "1x/semana", effort: "moderate" }]);
    const v2 = { kind: "version" as const, versionNo: 2, summary: snap("4") };
    const v1 = { kind: "version" as const, versionNo: 1, summary: snap("3") };
    const prevProgram = { kind: "program" as const, summary: snap("2") };
    expect(pickBaseline(one("5"), [v2, v1, prevProgram])?.versionNo).toBe(2);
    expect(pickBaseline(one("4"), [v2, v1, prevProgram])?.versionNo).toBe(1);
    expect(pickBaseline(one("4"), [v2, prevProgram])?.kind).toBe("program");
    expect(pickBaseline(one("4"), [v2])?.versionNo).toBe(2);
    expect(pickBaseline(one("4"), [])).toBeNull();
    expect(regionDeltaLabel(compareHep(v2.summary, one("5")).regions[0], true, "a versão 2")).toBe("+25% desde a versão 2");
  });

  it("números com vírgula decimal", () => {
    expect(fmtPt(6.5)).toBe("6,5");
  });
});
