import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import PainSignalNotice from "@/components/periodization/PainSignalNotice";

const today = "2026-12-04";
const show = (rows: Array<Record<string, unknown>>, self = false) =>
  render(<MemoryRouter><PainSignalNotice history={rows as never} today={today} self={self} /></MemoryRouter>);

describe("paciente com fisioterapeuta não recebe conduta do dia", () => {
  it("dia liberado, sono ruim ou dor muscular alta: nenhuma orientação aparece", () => {
    for (const row of [{ pain: 2 }, { pain: 2, sleep: 2 }, { pain: 2, soreness: 9 }, { pain: 6 }]) {
      const { container, unmount } = show([{ checkin_date: today, ...row }]);
      expect(container).toBeEmptyDOMElement();
      unmount();
    }
  });
  it("dor 7 ou mais mostra só o aviso para falar com o fisioterapeuta e os sinais de alerta", () => {
    show([{ checkin_date: today, pain: 8 }]);
    const notice = screen.getByTestId("pain-signal");
    expect(notice).toHaveTextContent("Dor alta registrada hoje");
    expect(notice).toHaveTextContent("A conduta é definida por ele");
    expect(notice).toHaveTextContent("procure avaliação médica");
    expect(notice).not.toHaveTextContent(/proteção e alívio|fortalecimento/);
  });
  it("sem fisioterapeuta a orientação do dia continua aparecendo", () => {
    show([{ checkin_date: today, pain: 2, sleep: 2 }], true);
    expect(screen.getByTestId("pain-signal")).toHaveTextContent("Dia de recuperação");
  });
});
