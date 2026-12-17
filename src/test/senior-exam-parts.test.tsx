import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { useLayoutEffect, useState } from "react";
import SeniorExamSection from "@/components/dashboard/senior/SeniorExamSection";
import { SENIOR_REFERENCE_DEFAULTS, type SeniorAnswers, type SeniorExam } from "@/lib/seniorModule";

vi.mock("@/contexts/LanguageContext", () => ({ useLanguage: () => ({ language: "pt" }) }));

function Host({ part, answers = {}, initial = {} }: { part: "vitals" | "functional"; answers?: SeniorAnswers; initial?: SeniorExam }) {
  const [exam, setExam] = useState<SeniorExam>(initial);
  return (
    <>
      <SeniorExamSection part={part} value={exam} onChange={setExam} answers={answers} refs={SENIOR_REFERENCE_DEFAULTS} age={72} gripKgf={null} startOpen />
      <output data-testid="state">{JSON.stringify(exam)}</output>
    </>
  );
}

describe("avaliação presencial 60+ em dois momentos", () => {
  it("início: só sinais vitais; a PA deitado e em pé fica recolhida sem relato que a sugira", () => {
    render(<Host part="vitals" />);
    expect(screen.getByLabelText("PA em repouso (mmHg), sistólica")).toBeInTheDocument();
    expect(screen.queryByLabelText("TUG, segundos")).toBeNull();
    expect(screen.queryByLabelText("PA deitado (após 5 min), sistólica")).toBeNull();
    fireEvent.click(screen.getByTestId("senior-ortho-toggle"));
    expect(screen.getByLabelText("PA deitado (após 5 min), sistólica")).toBeInTheDocument();
  });

  it("início: queda no relato do link já abre a PA deitado e em pé, e a queda de pressão aparece ali", () => {
    render(<Host part="vitals" answers={{ falls12m: "1_3" }} />);
    fireEvent.change(screen.getByLabelText("PA deitado (após 5 min), sistólica"), { target: { value: "140" } });
    fireEvent.change(screen.getByLabelText("PA em pé, 1 min, sistólica"), { target: { value: "115" } });
    expect(screen.getByTestId("senior-ortho-signal")).toBeInTheDocument();
    expect(JSON.parse(screen.getByTestId("state").textContent || "{}").lyingBp.sys).toBe(140);
  });

  it("testes: sem campos de pressão, com o que foi anotado no início em uma linha", () => {
    render(<Host part="functional" initial={{ restBp: { sys: 130, dia: 80 }, hr: 72 }} />);
    expect(screen.getByLabelText("TUG, segundos")).toBeInTheDocument();
    expect(screen.queryByLabelText("PA em repouso (mmHg), sistólica")).toBeNull();
    expect(screen.queryByLabelText("PA deitado (após 5 min), sistólica")).toBeNull();
    expect(screen.getByTestId("senior-vitals-moved")).toHaveTextContent("PA 130/80 · FC 72");
  });
});

describe("equilíbrio sem trava e relato em consulta", () => {
  const semiTandem = "Um pé um pouco à frente (semi-tandem), segundos";
  it("semi-tandem aceita medida sem os pés juntos preenchidos; 0 s nos pés juntos fica gravado", () => {
    render(<Host part="functional" />);
    const field = screen.getByLabelText(semiTandem) as HTMLInputElement;
    expect(field.disabled).toBe(false);
    expect((screen.getByLabelText("Um pé à frente do outro (tandem), segundos") as HTMLInputElement).disabled).toBe(false);
    fireEvent.change(field, { target: { value: "10" } });
    fireEvent.change(screen.getByLabelText("Pés juntos, segundos"), { target: { value: "0" } });
    expect(JSON.parse(screen.getByTestId("state").textContent || "{}").balance).toEqual({ semiTandem: 10, feetTogether: 0 });
  });
  it("sem o link 60+, o início da avaliação pergunta autonomia, sentidos e alimentação, sem resposta pré-marcada", () => {
    render(<Host part="vitals" />);
    const block = screen.getByTestId("senior-consult");
    expect(block.querySelectorAll('[role="checkbox"][aria-checked="true"]')).toHaveLength(0);
    expect(block.querySelectorAll('[role="combobox"]')).toHaveLength(4);
    fireEvent.click(screen.getByLabelText("Tomar banho"));
    expect(JSON.parse(screen.getByTestId("state").textContent || "{}").consult).toEqual({ adlHelp: ["bath"] });
  });
  it("com o link respondido, o bloco não aparece; resposta parcial do link deixa só o que faltou", () => {
    const full: SeniorAnswers = { adlHelp: ["none"], vision: "no", hearing: "no", weightLoss: "no", appetite: "no" };
    const { unmount } = render(<Host part="vitals" answers={full} />);
    expect(screen.queryByTestId("senior-consult")).toBeNull();
    unmount();
    render(<Host part="vitals" answers={{ ...full, appetite: undefined }} />);
    expect(screen.getByTestId("senior-consult").querySelectorAll('[role="combobox"]')).toHaveLength(1);
    expect(screen.queryByLabelText("Tomar banho")).toBeNull();
  });
  it("na etapa de testes o bloco de perguntas não se repete", () => {
    render(<Host part="functional" />);
    expect(screen.queryByTestId("senior-consult")).toBeNull();
  });
});

describe("medidas salvas não se perdem ao abrir a edição", () => {
  // A avaliação salva chega ao formulário depois que o bloco já montou com o valor vazio:
  // a herança automática do apoio de marcha não pode gravar por cima dela.
  function LateLoad({ saved }: { saved: SeniorExam }) {
    const [exam, setExam] = useState<SeniorExam>({});
    useLayoutEffect(() => { setExam(saved); }, [saved]);
    return (
      <>
        <SeniorExamSection part="vitals" value={exam} onChange={setExam} answers={{ gaitAid: "none" }} refs={SENIOR_REFERENCE_DEFAULTS} age={88} gripKgf={null} startOpen />
        <output data-testid="state">{JSON.stringify(exam)}</output>
      </>
    );
  }

  it("TUG, sentar e levantar e equilíbrio continuam no formulário", () => {
    const saved: SeniorExam = {
      restBp: { sys: 117, dia: 82 },
      tug: { seconds: 19.6, aid: "none", notes: ["short_steps"] },
      sts5: { seconds: 17.6, usedArms: true },
      balance: { feetTogether: 10, semiTandem: 10 },
    };
    render(<LateLoad saved={saved} />);
    expect(JSON.parse(screen.getByTestId("state").textContent || "{}")).toEqual(saved);
  });

  it("sem dispositivo salvo, o apoio do link entra sem apagar as medidas", () => {
    render(<LateLoad saved={{ tug: { seconds: 12 }, sts5: { seconds: 15 } }} />);
    expect(JSON.parse(screen.getByTestId("state").textContent || "{}")).toEqual({ tug: { seconds: 12, aid: "none" }, sts5: { seconds: 15 } });
  });
});
