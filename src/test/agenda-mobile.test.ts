import { describe, expect, it } from "vitest";
import { dayMarkers, initialScrollSlot, nowLineTop, swipeDayStep, weekOf, dayKey } from "@/lib/agendaMobile";

describe("Agenda no celular (1 dia por tela)", () => {
  it("a faixa mostra a semana de segunda a domingo que contém o dia", () => {
    const week = weekOf(new Date(2026, 11, 23, 15)); // quarta, 23/12/2026
    expect(week.map(dayKey)).toEqual([
      "2026-12-21", "2026-12-22", "2026-12-23", "2026-12-24", "2026-12-25", "2026-12-26", "2026-12-27",
    ]);
  });

  it("marca dias com atendimento; compromisso pessoal não vira atendimento e cancelado não marca", () => {
    const rows = [
      { appointment_date: "2026-12-21", status: "scheduled", service_type: "fisioterapia" },
      { appointment_date: "2026-12-22", status: "scheduled", service_type: "compromisso" },
      { appointment_date: "2026-12-23", status: "cancelled", service_type: "pilates" },
      { appointment_date: "2026-12-24", status: "scheduled", service_type: "compromisso" },
      { appointment_date: "2026-12-24", status: "completed", service_type: "pilates" },
    ];
    const markers = dayMarkers(rows);
    expect(markers.get("2026-12-21")).toBe("care");
    expect(markers.get("2026-12-22")).toBe("commitment");
    expect(markers.has("2026-12-23")).toBe(false);
    expect(markers.get("2026-12-24")).toBe("care");
  });

  it("o filtro de serviço vale também para as marcas da faixa", () => {
    const rows = [
      { appointment_date: "2026-12-21", status: "scheduled", service_type: "fisioterapia" },
      { appointment_date: "2026-12-22", status: "scheduled", service_type: "pilates" },
    ];
    const markers = dayMarkers(rows, (r) => r.service_type === "pilates");
    expect([...markers.keys()]).toEqual(["2026-12-22"]);
  });

  it("só troca de dia com arrasto claramente horizontal: passa de 60 px e do dobro do vertical", () => {
    expect(swipeDayStep(-80, 10, 200)).toBe(1); // dedo para a esquerda: próximo dia
    expect(swipeDayStep(80, -10, 200)).toBe(-1);
    expect(swipeDayStep(-59, 0, 200)).toBe(0);
    expect(swipeDayStep(-80, 50, 200)).toBe(0); // rolagem em diagonal
    expect(swipeDayStep(-200, 0, 900)).toBe(0); // toque demorado é do reagendamento, não troca o dia
  });

  it("a linha da hora atual fica só na faixa da hora corrente", () => {
    const now = new Date(2026, 11, 21, 9, 30);
    expect(nowLineTop(now, "09:00", 64)).toBe(32);
    expect(nowLineTop(now, "10:00", 64)).toBeNull();
  });

  it("abre o dia de hoje uma hora antes de agora e os outros dias no primeiro atendimento", () => {
    const slots = ["07:00", "08:00", "09:00", "10:00", "11:00"];
    expect(initialScrollSlot(slots, ["10:30"], true, new Date(2026, 11, 21, 9, 30))).toBe("08:00");
    expect(initialScrollSlot(slots, ["10:30", "09:15"], false, new Date(2026, 11, 21, 9, 30))).toBe("09:00");
    expect(initialScrollSlot(slots, [], false, new Date())).toBeNull();
    expect(initialScrollSlot(slots, [], true, new Date(2026, 11, 21, 23, 0))).toBe("11:00");
  });
});
