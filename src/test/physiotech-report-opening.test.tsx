import { afterEach, describe, expect, it, vi } from "vitest";
import { render, screen, waitFor, fireEvent, cleanup } from "@testing-library/react";
import PhysioTechReportsSection from "@/components/dashboard/patient-evolution/PhysioTechReportsSection";
const { invoke, toast } = vi.hoisted(() => ({ invoke: vi.fn(), toast: vi.fn() }));
vi.mock("@/hooks/use-toast", () => ({ useToast: () => ({ toast }) }));
vi.mock("@/components/PhysioTechShortcut", () => ({ PhysioTechIcon: () => null }));
vi.mock("@/integrations/supabase/client", () => ({ supabase: {
  from: () => ({ select: () => ({ eq: () => ({ order: () => ({ limit: () => Promise.resolve({ data: [
    { id: "test-report", exam_type: "termografia", exam_title: "Laudo de teste", file_id: "test-file" },
  ] }) }) }) }) }), functions: { invoke },
} }));
afterEach(() => { cleanup(); vi.restoreAllMocks(); vi.unstubAllGlobals(); });
describe("opening an authenticated report", () => {
  it("opens received PDF bytes in the tab created by the tap", async () => {
    const tab = { opener: {}, location: { href: "" }, close: vi.fn() };
    vi.spyOn(window, "open").mockReturnValue(tab as any);
    const createObjectURL = vi.fn(() => "blob:local-test-report");
    const revokeObjectURL = vi.fn();
    vi.stubGlobal("URL", { createObjectURL, revokeObjectURL });
    invoke.mockResolvedValueOnce({ data: new Blob(["%PDF-1.7"], { type: "application/pdf" }), error: null });
    render(<PhysioTechReportsSection patientId="test-patient" readOnly />);
    fireEvent.click(await screen.findByRole("button", { name: "Abrir laudo salvo" }));
    await waitFor(() => expect(tab.location.href).toBe("blob:local-test-report"));
    expect(tab.opener).toBeNull();
    expect(createObjectURL).toHaveBeenCalledTimes(1);
    expect(invoke).toHaveBeenCalledWith("physiotech-report-file", { body: { reportId: "test-report", action: "open", delivery: "inline" } });
  });
  it("rejects old URL-only responses instead of navigating to a bearer link", async () => {
    const tab = { opener: {}, location: { href: "" }, close: vi.fn() };
    vi.spyOn(window, "open").mockReturnValue(tab as any);
    invoke.mockResolvedValueOnce({ data: { ok: true, url: "https://example.test/old-capability" }, error: null });
    render(<PhysioTechReportsSection patientId="test-patient" readOnly />);
    fireEvent.click(await screen.findByRole("button", { name: "Abrir laudo salvo" }));
    await waitFor(() => expect(tab.close).toHaveBeenCalledTimes(1));
    expect(tab.location.href).toBe("");
    expect(toast).toHaveBeenCalled();
  });
});
