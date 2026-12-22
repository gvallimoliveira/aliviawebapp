import { describe, it, expect } from "vitest";
import { useState } from "react";
import { render, screen, fireEvent } from "@testing-library/react";
import type { ProfessionalPlan } from "@/lib/professionalPlan";
import ProfessionalPlanFields from "@/components/dashboard/ProfessionalPlanFields";

describe("plano da avaliação: sugestão de testes", () => {
  it("permite cinco metas, bloqueia a sexta e libera uma vaga ao remover", () => {
    const suggestions = Array.from({ length: 6 }, (_, i) => ({ ref: `ref:${i}`, goal: `Objetivo ${i + 1}`, test: "Teste", value: "10 s" }));
    let latest: ProfessionalPlan = { goals: [] };
    const Host = () => {
      const [plan, setPlan] = useState<ProfessionalPlan>({ goals: [] });
      latest = plan;
      return <ProfessionalPlanFields language="pt" value={plan} onChange={setPlan} suggestions={suggestions} />;
    };
    render(<Host />);
    for (let i = 1; i <= 5; i++) fireEvent.click(screen.getByRole("checkbox", { name: `Objetivo ${i}` }));
    expect(latest.goals).toHaveLength(5);
    expect(screen.getByRole("checkbox", { name: "Objetivo 6" })).toBeDisabled();
    expect(screen.queryByRole("button", { name: "Adicionar meta" })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Remover meta 3" }));
    expect(screen.getByRole("checkbox", { name: "Objetivo 6" })).not.toBeDisabled();
    fireEvent.click(screen.getByRole("checkbox", { name: "Objetivo 6" }));
    expect(latest.goals).toHaveLength(5);
    expect(latest.goals[4].goal).toBe("Objetivo 6");
  });
  it("oferece os testes medidos como sugestão e mantém o campo livre", () => {
    const { container } = render(<ProfessionalPlanFields language="pt" onChange={() => {}} value={{ goals: [{ goal: "Subir escadas sem apoio", test: "" }] }} testOptions={["KOOS", "Extensão de joelho"]} />);
    const options = Array.from(container.querySelectorAll("datalist#professional-plan-tests option")).map((o) => o.getAttribute("value"));
    expect(options).toEqual(["KOOS", "Extensão de joelho"]);
    const field = screen.getByLabelText("Teste de acompanhamento 1");
    expect(field.getAttribute("list")).toBe("professional-plan-tests");
    expect(field.tagName).toBe("INPUT");
  });

  it("objetivo sugerido só entra no plano quando marcado e sai ao desmarcar", () => {
    const suggestions = [
      { ref: "senior:tug", goal: "Melhorar a mobilidade ao caminhar e nas transferências", test: "TUG", value: "17,3 s" },
      { ref: "senior:sts5", goal: "Fortalecer os membros inferiores", test: "Sentar e levantar 5x", value: "50,2 s" },
    ];
    let latest: ProfessionalPlan = { goals: [] };
    const Host = () => {
      const [plan, setPlan] = useState<ProfessionalPlan>({ goals: [] });
      latest = plan;
      return <ProfessionalPlanFields language="pt" value={plan} onChange={setPlan} suggestions={suggestions} findingOf={(ref) => suggestions.find((s) => s.ref === ref)?.value || ""} />;
    };
    render(<Host />);
    expect(screen.getByTestId("plan-suggestion-count").textContent).toContain("2 objetivos sugeridos");
    // Nada vem marcado.
    expect(latest.goals).toEqual([]);
    fireEvent.click(screen.getByRole("checkbox", { name: "Fortalecer os membros inferiores" }));
    expect(latest.goals).toEqual([{ goal: "Fortalecer os membros inferiores", test: "Sentar e levantar 5x", ref: "senior:sts5" }]);
    expect(screen.getByTestId("plan-goal-finding-0").textContent).toContain("50,2 s");
    fireEvent.click(screen.getByRole("checkbox", { name: "Fortalecer os membros inferiores" }));
    expect(latest.goals).toEqual([]);
  });
});
