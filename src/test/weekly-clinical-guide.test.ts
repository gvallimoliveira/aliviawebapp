import { describe, expect, it } from "vitest";
import { weeklyClinicalGuide } from "@/lib/weeklyClinicalGuide";
import { addIsoDays } from "@/lib/periodization";

const today = "2026-12-04";
const ci = (offset: number, pain: number, extra: Record<string, number> = {}) => ({ checkin_date: addIsoDays(today, offset), pain, ...extra });
const run = (checkins: any[], more: Record<string, unknown> = {}) =>
  weeklyClinicalGuide({ checkins, entries: [], sessions: [], today, ...more });

describe("diretriz da semana do profissional", () => {
  it("pede mais dados com menos de 3 check-ins na semana", () => {
    const g = run([ci(-1, 2), ci(0, 2)]);
    expect(g.key).toBe("collecting");
    expect(g.answered).toBe(2);
  });

  it("sugere progredir até 10% com semana estável e dor em até 3", () => {
    const g = run([ci(-4, 3), ci(-3, 2), ci(-2, 2), ci(-1, 2), ci(0, 2)]);
    expect(g.key).toBe("progress");
    expect(g.tone).toBe("go");
    expect(g.action).toContain("10%");
  });

  it("dor 7 ou mais hoje veta a progressão mesmo com semana boa", () => {
    const g = run([ci(-3, 2), ci(-2, 2), ci(-1, 2), ci(0, 8)]);
    expect(g.key).toBe("protect");
    expect(g.tone).toBe("stop");
  });

  it("sinal amarelo hoje nunca vira sugestão de progredir", () => {
    const g = run([ci(-4, 2), ci(-3, 2), ci(-2, 2), ci(-1, 2), ci(0, 4)]);
    expect(g.key).toBe("today_caution");
    expect(g.tone).toBe("hold");
  });

  it("uma agudização na semana mantém a dose; duas pedem recuo", () => {
    const one = run([ci(-6, 2), ci(-5, 2), ci(-4, 6), ci(-3, 2), ci(-2, 2), ci(-1, 2), ci(0, 2)]);
    expect(one.pattern.flareDays).toBe(1);
    expect(one.key).toBe("single_flare");
    const two = run([ci(-6, 2), ci(-5, 2), ci(-4, 6), ci(-3, 2), ci(-2, 6), ci(-1, 2), ci(0, 2)]);
    expect(two.pattern.flareDays).toBe(2);
    expect(two.key).toBe("flare");
    expect(two.tone).toBe("reduce");
  });

  it("dor muscular tardia alta com a queixa estável não conta como agudização", () => {
    const g = run([ci(-3, 2, { soreness: 8 }), ci(-2, 2, { soreness: 8 }), ci(-1, 2), ci(0, 2)]);
    expect(g.pattern.flareDays).toBe(0);
    expect(g.pattern.domsDays).toBe(2);
    expect(g.key).toBe("progress");
  });

  it("dor muscular de 6 ou mais hoje segura a progressão, como na conduta do dia e na orientação do paciente", () => {
    for (const soreness of [6, 8]) {
      const g = run([ci(-3, 2), ci(-2, 2), ci(-1, 2), ci(0, 2, { soreness })]);
      expect(g.key).toBe("today_caution");
      expect(g.pattern.flareDays).toBe(0);
    }
    expect(run([ci(-3, 2), ci(-2, 2), ci(-1, 2), ci(0, 2, { soreness: 5 })]).key).toBe("progress");
  });

  it("sono abaixo de 6 hoje segura a progressão; 6 ou mais libera", () => {
    expect(run([ci(-3, 2), ci(-2, 2), ci(-1, 2), ci(0, 2, { sleep: 5 })]).key).toBe("today_caution");
    expect(run([ci(-3, 2), ci(-2, 2), ci(-1, 2), ci(0, 2, { sleep: 6 })]).key).toBe("progress");
  });

  it("plano com alta não recebe sugestão de progredir, mas mantém os alertas", () => {
    const stable = run([ci(-3, 2), ci(-2, 2), ci(-1, 2), ci(0, 2)], { planStatus: "completed" });
    expect(stable.key).toBe("discharged");
    expect(stable.tone).toBe("info");
    expect(run([ci(-3, 2), ci(-2, 2), ci(-1, 2), ci(0, 8)], { planStatus: "completed" }).key).toBe("protect");
  });

  it("dor alta persistente pede reavaliação presencial", () => {
    const g = run([-6, -5, -4, -3, -2, -1, 0].map((o) => ci(o, 8)));
    expect(g.key).toBe("persistent");
  });

  it("dose percebida abaixo do alvo pede consolidar antes de progredir", () => {
    const d = addIsoDays(today, -2);
    const g = run([ci(-3, 2), ci(-2, 2), ci(-1, 2), ci(0, 2)], {
      sessions: [{ id: "s1", session_date: d, track: "physio", planned_duration_min: 60, planned_rpe: 5 }],
      entries: [{ session_id: "s1", session_date: d, track: "physio", duration_min: 30, rpe: 3, training_load: 90 }],
    });
    expect(g.dose.verdict).toBe("under");
    expect(g.key).toBe("underdose");
  });

  it("só convida a conferir critérios de fase com semana favorável e tempo de referência cumprido", () => {
    const cycles = [{ level: "macro", is_current: true, name: "Cicatrização tecidual", marked_current_at: addIsoDays(today, -28), exit_criteria: null }];
    const good = run([ci(-3, 2), ci(-2, 2), ci(-1, 2), ci(0, 2)], { cycles });
    expect(good.steps).toMatchObject({ phase: "Cicatrização tecidual", weeks: 4, reference: 3, discuss: true });
    const bad = run([ci(-3, 2), ci(-2, 2), ci(-1, 2), ci(0, 8)], { cycles });
    expect(bad.steps.discuss).toBe(false);
    const early = run([ci(-3, 2), ci(-2, 2), ci(-1, 2), ci(0, 2)], { cycles: [{ ...cycles[0], marked_current_at: addIsoDays(today, -7) }] });
    expect(early.steps.discuss).toBe(false);
  });

  it("compara a dor com a semana anterior só quando ela existe", () => {
    const g = run([ci(-10, 6), ci(-9, 6), ci(-3, 3), ci(-2, 3), ci(-1, 3), ci(0, 3)]);
    expect(g.pain).toMatchObject({ avg: 3, prevAvg: 6, delta: -3, peak: 3 });
    expect(run([ci(-2, 3), ci(-1, 3), ci(0, 3)]).pain.delta).toBeNull();
  });
});
