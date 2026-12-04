import { describe, it, expect } from "vitest";
import { painSignal, painPersistence } from "@/lib/painSignal";
import { dayGuidance } from "@/lib/painSignal";
import { painSignalCopy, selfCheckinExplanationCopy } from "@/constants/painSignalTexts";
import { dailyConduct } from "@/lib/dailyConduct";

const d = (n: number) => `2026-12-${String(n).padStart(2, "0")}`;
const steady = (pain: number, days = [1, 2, 3]) => days.map((n) => ({ checkin_date: d(n), pain }));

describe("painSignal", () => {
  it("dor 6 sem histórico mantém sem aumentar, mesmo com recuperação boa", () => {
    const s = painSignal([{ checkin_date: d(4), pain: 6, sleep: 9, stress: 1, fatigue: 1, readiness: 9, soreness: 1 }]);
    expect(s).toMatchObject({ level: "yellow", reason: "hold", conduct: "hold", baseline: null, delta: null, flare: false });
  });
  it("dor 6 sem histórico não substitui uma conduta mais conservadora", () => {
    expect(painSignal([{ checkin_date: d(4), pain: 6, sleep: 3, fatigue: 8 }])).toMatchObject({ level: "yellow", reason: "systemic", conduct: "reduce" });
  });
  it("a regra sem histórico não altera dor abaixo de 6 nem dor 6 estável com referência", () => {
    expect(painSignal([{ checkin_date: d(4), pain: 5 }])?.conduct).toBe("go");
    expect(painSignal([...steady(6), { checkin_date: d(4), pain: 6 }])?.conduct).toBe("go");
    expect(painSignal([{ checkin_date: "2026-11-01", pain: 6 }, { checkin_date: d(4), pain: 6 }])?.conduct).toBe("hold");
  });
  it("dor 7 ou mais é sempre vermelho, mesmo sem histórico e com o resto bom", () => {
    expect(painSignal([{ checkin_date: d(4), pain: 7, sleep: 9, soreness: 1 }])?.level).toBe("red");
    expect(painSignal([...steady(7), { checkin_date: d(4), pain: 7 }])?.reason).toBe("severe");
    expect(painSignal([...steady(7), { checkin_date: d(4), pain: 8 }])?.level).toBe("red");
  });
  it("2 → 4 fica amarelo de manutenção", () => {
    const s = painSignal([...steady(2), { checkin_date: d(4), pain: 4 }]);
    expect([s?.level, s?.conduct, s?.flare]).toEqual(["yellow", "hold", false]);
  });
  it("4 → 6 fica amarelo de redução", () => {
    const s = painSignal([...steady(4), { checkin_date: d(4), pain: 6 }]);
    expect([s?.level, s?.conduct, s?.flare]).toEqual(["yellow", "reduce", true]);
  });
  it("5 → 7 é vermelho com a mesma subida de 2 pontos", () => {
    expect(painSignal([...steady(5), { checkin_date: d(4), pain: 7 }])?.level).toBe("red");
  });
  it("1 → 3 não é agudização", () => {
    const s = painSignal([...steady(1), { checkin_date: d(4), pain: 3 }]);
    expect([s?.level, s?.flare]).toEqual(["green", false]);
  });
  it("salto de 3 pontos com chegada em 5 é vermelho", () => {
    expect(painSignal([...steady(2), { checkin_date: d(4), pain: 5 }])?.reason).toBe("jump");
  });
  it("dor muscular tardia alta com região tratada estável não é agudização", () => {
    const s = painSignal([...steady(3), { checkin_date: d(4), pain: 3, soreness: 8 }]);
    expect([s?.reason, s?.level, s?.flare]).toEqual(["doms", "yellow", false]);
  });
  it("subiu ontem e cedeu hoje volta ao verde; se não cedeu, escala", () => {
    const up = [...steady(2), { checkin_date: d(4), pain: 4 }];
    expect(painSignal([...up, { checkin_date: d(5), pain: 2 }])?.level).toBe("green");
    expect(painSignal([...up, { checkin_date: d(5), pain: 4 }])?.conduct).toBe("reduce");
    expect(painSignal([...up, { checkin_date: d(5), pain: 5 }])?.level).toBe("red");
  });
  it("sem nota de dor ou com check-in antigo não há sinal", () => {
    expect(painSignal([{ checkin_date: d(4), sleep: 5 }])).toBeNull();
    expect(painSignal([{ checkin_date: d(1), pain: 8 }], { today: d(10), maxAgeDays: 2 })).toBeNull();
  });
});

describe("dailyConduct com dor", () => {
  const base = { sessions: [], entries: [], ceiling: 150, maxHr: 180, today: d(4) };
  it("dor 6 na primeira leitura impede progressão também na conduta profissional", () => {
    const r = dailyConduct({ ...base, checkins: [{ checkin_date: d(4), pain: 6, readiness: 9, sleep: 9 }] });
    expect(r.headline.tone).toBe("hold");
  });
  it("dor 8 vai ao topo mesmo com prontidão e sono bons", () => {
    const r = dailyConduct({ ...base, checkins: [{ checkin_date: d(4), pain: 8, readiness: 9, sleep: 9 }] });
    expect(r.headline.tone).toBe("stop");
    expect(r.headline.why).toMatch(/8\/10/);
  });
  it("dor estável e baixa não muda a conduta", () => {
    const r = dailyConduct({ ...base, checkins: [{ checkin_date: d(4), pain: 2, readiness: 9, sleep: 8 }] });
    expect(r.headline.tone).toBe("go");
  });
});

import { canUseSelfCheckin, canSaveSelfCheckin } from "@/lib/selfCheckin";
describe("check-in de quem não tem fisioterapeuta", () => {
  it("é só do Premium e só sem acompanhamento", () => {
    expect(canUseSelfCheckin({ linked: false, hasPremium: true })).toBe(true);
    expect(canUseSelfCheckin({ linked: false, hasPremium: false })).toBe(false);
    expect(canUseSelfCheckin({ linked: true, hasPremium: true })).toBe(false);
  });
  it("a primeira resposta do dia exige a dor arrastada", () => {
    expect(canSaveSelfCheckin({ answeredToday: false, painTouched: false })).toBe(false);
    expect(canSaveSelfCheckin({ answeredToday: false, painTouched: true })).toBe(true);
    expect(canSaveSelfCheckin({ answeredToday: true, painTouched: false })).toBe(true);
  });
});

describe("painPersistence (convite à avaliação presencial)", () => {
  const seq = (pains: number[], start = 1) => pains.map((pain, i) => ({ checkin_date: d(start + i), pain }));
  it("dor 7+ em 4 dias da semana, sem queda, pede avaliação presencial", () => {
    expect(painPersistence(seq([8, 8, 7, 8]))).toMatchObject({ severeDays: 4 });
    expect(painPersistence(seq([9, 8, 8, 8]))).not.toBeNull();
  });
  it("com queda de 2 pontos em curso ainda não pede", () => {
    expect(painPersistence(seq([9, 9, 8, 8, 7, 7]))).toBeNull();
  });
  it("menos de 4 dias altos, ou um dos 3 últimos abaixo de 7, não pede", () => {
    expect(painPersistence(seq([8, 8, 8]))).toBeNull();
    expect(painPersistence(seq([8, 8, 8, 6, 8]))).toBeNull();
    expect(painPersistence(seq([5, 5, 6, 5]))).toBeNull();
  });
  it("dias altos fora da janela de 7 dias não contam", () => {
    expect(painPersistence([...seq([8, 8, 8], 1), { checkin_date: d(12), pain: 8 }])).toBeNull();
  });
  it("check-in antigo não gera convite hoje", () => {
    expect(painPersistence(seq([8, 8, 8, 8]), { today: d(20), maxAgeDays: 0 })).toBeNull();
  });
});

describe("Orientação do dia: dor muscular e sono", () => {
  const base = [{ checkin_date: "2026-12-01", pain: 3 }, { checkin_date: "2026-12-02", pain: 3 }];
  const at = (extra: Record<string, number>) => dayGuidance([...base, { checkin_date: "2026-12-03", pain: 3, ...extra }]);
  it("dor muscular acima de 7 é dia só de movimentação", () => {
    expect(at({ soreness: 8 })).toMatchObject({ conduct: "move", reason: "soreness_move", level: "yellow", flare: false });
    expect(at({ soreness: 9 })?.conduct).toBe("move");
  });
  it("dor muscular de 6 a 7 mantém com menos séries", () => {
    expect(at({ soreness: 6 })).toMatchObject({ conduct: "reduce", reason: "soreness_reduce" });
    expect(at({ soreness: 7 })?.reason).toBe("soreness_reduce");
  });
  it("dor muscular abaixo de 6 libera o dia", () => expect(at({ soreness: 5 })).toMatchObject({ conduct: "go", level: "green" }));
  it("sono abaixo de 4 é dia de recuperação", () => expect(at({ sleep: 3 })).toMatchObject({ conduct: "rest", reason: "sleep_rest" }));
  it("sono 4 ou 5 é só movimento leve", () => {
    expect(at({ sleep: 4 })).toMatchObject({ conduct: "move", reason: "sleep_light" });
    expect(at({ sleep: 5 })?.reason).toBe("sleep_light");
  });
  it("sono 6 ou mais libera o dia", () => expect(at({ sleep: 6 })?.conduct).toBe("go"));
  it("dor alta é soberana sobre dor muscular e sono", () => {
    const s = dayGuidance([...base, { checkin_date: "2026-12-03", pain: 8, soreness: 9, sleep: 2 }]);
    expect(s).toMatchObject({ level: "red", reason: "severe", conduct: "protect" });
  });
  it("entre sinais amarelos vale o mais cauteloso", () => {
    expect(at({ soreness: 9, sleep: 2 })?.reason).toBe("sleep_rest");
    expect(at({ soreness: 6, sleep: 5 })?.reason).toBe("sleep_light");
  });
});

describe("Primeiro registro de check-in", () => {
  const first = [{ checkin_date: "2026-12-03", pain: 3 }];
  it("não fala em estável nem em variação", () => {
    const s = dayGuidance(first)!;
    expect(s.first).toBe(true);
    const text = painSignalCopy(s, first[0], "pt").body + selfCheckinExplanationCopy(s, first[0], "pt").items.join(" ");
    expect(text).toContain("Primeiro registro de check-in realizado");
    expect(text).not.toMatch(/estável|variação/);
  });
  it("pausa de mais de 21 dias torna os registros anteriores irrelevantes: volta a ser primeiro registro", () => {
    const paused = [{ checkin_date: "2026-11-11", pain: 6 }, { checkin_date: "2026-12-03", pain: 3 }];
    const s = dayGuidance(paused)!;
    expect(s).toMatchObject({ first: true, resumed: true, baseline: null });
    const text = painSignalCopy(s, paused[1], "pt").body + selfCheckinExplanationCopy(s, paused[1], "pt").items.join(" ");
    expect(text).toContain("pausa de mais de 21 dias");
    expect(text).not.toMatch(/estável|variação/);
  });
  it("registro de até 21 dias atrás ainda conta: não é primeiro registro", () => {
    const s = dayGuidance([{ checkin_date: "2026-11-12", pain: 3 }, { checkin_date: "2026-12-03", pain: 3 }])!;
    expect(s).toMatchObject({ first: false, resumed: false });
  });
  it("pausa longa com os registros antigos fora da tela usa a mesma frase de retomada", () => {
    const one = [{ checkin_date: "2026-12-03", pain: 3 }];
    expect(painSignalCopy(dayGuidance(one)!, one[0], "pt", true).body).toContain("pausa de mais de 21 dias");
  });
  it("a partir do segundo registro informa a variação, no singular quando é 1 ponto", () => {
    const rows = [{ checkin_date: "2026-12-02", pain: 2 }, { checkin_date: "2026-12-03", pain: 3 }];
    const s = dayGuidance(rows)!;
    expect(s.first).toBe(false);
    expect(selfCheckinExplanationCopy(s, rows[1], "pt").items[0]).toContain("variação de +1 ponto)");
    expect(painSignalCopy(s, rows[1], "pt").body).toContain("estável");
  });
});
