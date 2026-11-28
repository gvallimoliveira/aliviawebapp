import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import QuestionnaireStep from "@/components/assessment/QuestionnaireStep";

vi.mock("@/contexts/LanguageContext", () => ({ useLanguage: () => ({ language: "pt", t: (k: string) => k }) }));
vi.mock("framer-motion", () => {
  const Div = ({ initial, animate, transition, ...rest }: any) => <div {...rest} />;
  return { motion: new Proxy({}, { get: () => Div }) };
});

describe("knee questionnaire step", () => {
  it("applies only VISA-P for anterior load pain and scores item 8 by one alternative", () => {
    const onComplete = vi.fn();
    render(
      <QuestionnaireStep
        painRegions={["right_knee"]}
        kneeContext={{ anteriorOnly: true, active: true, athlete: true }}
        onComplete={onComplete}
        onBack={() => {}}
        onSkip={() => {}}
      />,
    );
    expect(screen.getByText(/Questionário 1\/1 — VISA-P/)).toBeTruthy();
    const next = () => screen.getByRole("button", { name: /Próximo|Ver Resultados/ }) as HTMLButtonElement;
    const pickAll = (name: string) => screen.getAllByRole("button", { name }).forEach((b) => fireEvent.click(b));

    expect(next().disabled).toBe(true);
    pickAll("10 – Sem dor");                                   // items 2 and 3
    fireEvent.click(screen.getByRole("button", { name: "100+" })); // item 1
    expect(next().disabled).toBe(false);
    fireEvent.click(next());

    pickAll("10 – Sem dor");                                   // items 4 and 6
    fireEvent.click(screen.getByRole("button", { name: "10 – Nenhuma dificuldade" }));
    fireEvent.click(next());

    fireEvent.click(screen.getByRole("button", { name: /Competindo no mesmo nível/ }));
    expect(next().disabled).toBe(true);
    const longest = screen.getAllByRole("button", { name: "Mais de 15 minutos" });
    expect(longest).toHaveLength(3);
    fireEvent.click(longest[0]); // A = 30
    fireEvent.click(longest[2]); // C = 10 replaces A
    expect(next().disabled).toBe(false);
    fireEvent.click(next());

    fireEvent.click(screen.getByRole("button", { name: /Continuar|Concluir|Finalizar|Avançar/ }));
    const results = onComplete.mock.calls[0][0];
    expect(results).toHaveLength(1);
    expect(results[0].questionnaireId).toBe("visa_p");
    expect(results[0].answers.visa_p8a).toBeUndefined();
    expect(results[0].percentageScore).toBe(80);
  });
});

describe("Kujala step", () => {
  it("applies only Kujala for anterior knee pain and reaches the result", () => {
    const onComplete = vi.fn();
    render(
      <QuestionnaireStep painRegions={["right_knee"]} kneeContext={{ anteriorOnly: true, active: true }} onComplete={onComplete} onBack={() => {}} onSkip={() => {}} />,
    );
    expect(screen.getByText(/Questionário 1\/1 — Kujala/)).toBeTruthy();
    const next = () => screen.getByRole("button", { name: /Próximo|Ver Resultados/ }) as HTMLButtonElement;
    // Best answer of each item is listed first; walk every page until the result.
    for (let page = 0; page < 13 && !onComplete.mock.calls.length; page++) {
      for (const label of ["Não", "Apoio total, sem dor", "Sem limite", "Sem dificuldade", "Nenhuma", "Nenhum", "Nunca"]) {
        screen.queryAllByRole("button", { name: label }).forEach((b) => fireEvent.click(b));
      }
      if (screen.queryByRole("button", { name: /Próximo|Ver Resultados/ })) { expect(next().disabled).toBe(false); fireEvent.click(next()); }
      const done = screen.queryByRole("button", { name: /Continuar|Concluir|Finalizar|Avançar/ });
      if (done) fireEvent.click(done);
    }
    const results = onComplete.mock.calls[0][0];
    expect(results).toHaveLength(1);
    expect(results[0].questionnaireId).toBe("kujala");
    expect(results[0].percentageScore).toBe(100);
  });
});
