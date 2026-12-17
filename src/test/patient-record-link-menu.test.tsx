import { fireEvent, render, screen, waitFor, cleanup } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import PatientPreAssessmentLinkMenu from "@/components/dashboard/patient-evolution/PatientPreAssessmentLinkMenu";

const mocks = vi.hoisted(() => ({ token: vi.fn(), build: vi.fn(), shorten: vi.fn(), write: vi.fn(), toast: vi.fn() }));
vi.mock("@/lib/assessmentLinks", () => ({ ensurePatientAssessmentToken: mocks.token, buildPersonalizedAssessmentLink: mocks.build }));
vi.mock("@/lib/shortLink", () => ({ createShortAppLink: mocks.shorten }));
const props = { patientRecord: { id: "patient-1" }, professionalId: "pro-1", language: "pt" as const, canShare: true, open: true, onOpenChange: vi.fn(), toast: mocks.toast };
beforeEach(() => {
  vi.resetAllMocks();
  mocks.token.mockResolvedValue("token-1");
  mocks.build.mockReturnValue("https://aliviawebapp.com.br/assessment/professional/pro-1?patient=token-1");
  mocks.shorten.mockResolvedValue("https://aliviawebapp.com.br/short");
  mocks.write.mockResolvedValue(undefined);
  Object.defineProperty(navigator, "clipboard", { configurable: true, value: { writeText: mocks.write } });
});
afterEach(cleanup);
describe("link pessoal no prontuário", () => {
  it.each([["Copiar link padrão", false], ["Copiar link 60+ Mobilidade", true]])("copia %s para o cadastro aberto", async (label, senior) => {
    render(<PatientPreAssessmentLinkMenu {...props} />);
    fireEvent.click(screen.getByRole("button", { name: label as string }));
    await waitFor(() => expect(mocks.write).toHaveBeenCalledWith("https://aliviawebapp.com.br/short"));
    expect(mocks.token).toHaveBeenCalledWith(props.patientRecord);
    expect(mocks.build).toHaveBeenCalledWith({ professionalId: "pro-1", clinicId: undefined }, "token-1");
    const url = new URL(mocks.shorten.mock.calls[0][0]);
    expect(url.searchParams.get("patient")).toBe("token-1");
    expect(url.searchParams.get("tipo")).toBe(senior ? "60mais" : null);
  });
  it("preserva a clínica selecionada sem exigir PRO pessoal", async () => {
    render(<PatientPreAssessmentLinkMenu {...props} clinicId="clinic-1" professionalId={undefined} />);
    fireEvent.click(screen.getByRole("button", { name: "Copiar link padrão" }));
    await waitFor(() => expect(mocks.write).toHaveBeenCalled());
    expect(mocks.build).toHaveBeenCalledWith({ clinicId: "clinic-1", professionalId: undefined }, "token-1");
  });
  it.each([{ canShare: false }, { isDemo: true }, { patientRecord: undefined }])("não oferece link sem autoridade, na demo ou sem cadastro: %j", override => {
    render(<PatientPreAssessmentLinkMenu {...props} {...override} />);
    expect(screen.queryByRole("button")).not.toBeInTheDocument();
    expect(mocks.token).not.toHaveBeenCalled();
  });
  it("falha de token não copia nem mostra sucesso", async () => {
    mocks.token.mockRejectedValue(new Error("denied"));
    render(<PatientPreAssessmentLinkMenu {...props} />);
    fireEvent.click(screen.getByRole("button", { name: "Copiar link padrão" }));
    await waitFor(() => expect(mocks.toast).toHaveBeenCalledWith(expect.objectContaining({ variant: "destructive" })));
    expect(mocks.write).not.toHaveBeenCalled();
  });
});