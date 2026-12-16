import { describe, it, expect } from "vitest";
import { render, screen } from "@testing-library/react";
import ProfessionalPlanFields from "@/components/dashboard/ProfessionalPlanFields";

describe("plano da avaliação: sugestão de testes", () => {
  it("oferece os testes medidos como sugestão e mantém o campo livre", () => {
    const { container } = render(<ProfessionalPlanFields language="pt" onChange={() => {}} value={{ goals: [{ goal: "Subir escadas sem apoio", test: "" }] }} testOptions={["KOOS", "Extensão de joelho"]} />);
    const options = Array.from(container.querySelectorAll("datalist#professional-plan-tests option")).map((o) => o.getAttribute("value"));
    expect(options).toEqual(["KOOS", "Extensão de joelho"]);
    const field = screen.getByLabelText("Teste de acompanhamento 1");
    expect(field.getAttribute("list")).toBe("professional-plan-tests");
    expect(field.tagName).toBe("INPUT");
  });
});
