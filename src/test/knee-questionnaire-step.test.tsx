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
        kneeContext={{ anteriorOnly: true, active: true }}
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
