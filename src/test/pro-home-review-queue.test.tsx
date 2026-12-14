import { fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { canMarkReviewed, hasSafetyYes, isPendingReview, markAssessmentOpened, openedAssessmentIds } from "@/lib/reviewQueue";
import { isReadDismissed } from "@/lib/weeklyRead";
import ReviewQueueList from "@/components/dashboard/home/ReviewQueueList";
import PatientListView from "@/components/dashboard/patient-evolution/PatientListView";

vi.mock("@/components/dashboard/AddPatientModal", () => ({ default: () => null }));
vi.mock("@/components/dashboard/ManualAssessmentModal", () => ({ default: () => null }));

const plain = { id: "a1", status: "completed", reviewed_at: null, patient_name: "Ana Bezerra", created_at: "2026-12-10T12:00:00Z", red_flags: { detected: [] } };
const safetyLink = { id: "a2", status: "completed", reviewed_at: null, patient_name: "Bruno Lima", created_at: "2026-12-12T12:00:00Z", red_flags: { fever: true, detected: [] } };
const safetyCopied = { id: "a3", status: "completed", reviewed_at: null, patient_name: "Carla Dias", created_at: "2026-12-13T12:00:00Z", anamnesis_data: { linkRedFlags: ["night_pain"] } };

beforeEach(() => sessionStorage.clear());

describe("fila Para revisar", () => {
  it("entra na fila só a avaliação concluída e ainda não revisada", () => {
    expect(isPendingReview(plain)).toBe(true);
    expect(isPendingReview({ ...plain, reviewed_at: "2026-12-11T00:00:00Z" })).toBe(false);
    expect(isPendingReview({ ...plain, status: "in_progress" })).toBe(false);
  });

  it("reconhece o Sim em pergunta de segurança nas respostas do link e na cópia guardada", () => {
    expect(hasSafetyYes(plain)).toBe(false);
    expect(hasSafetyYes(safetyLink)).toBe(true);
    expect(hasSafetyYes(safetyCopied)).toBe(true);
    expect(hasSafetyYes({ red_flags: { detected: ["cauda_equina"] } })).toBe(true);
  });

  it("com Sim de segurança, só pode ser marcada como revisada depois de aberta", () => {
    expect(canMarkReviewed(plain, new Set())).toBe(true);
    expect(canMarkReviewed(safetyLink, new Set())).toBe(false);
    markAssessmentOpened("a2");
    expect(canMarkReviewed(safetyLink, openedAssessmentIds())).toBe(true);
    expect(canMarkReviewed(safetyCopied, openedAssessmentIds())).toBe(false);
  });

  it("a linha com Sim de segurança mostra o sinal de atenção e não oferece o atalho", () => {
    const onMarkReviewed = vi.fn();
    render(<MemoryRouter><ReviewQueueList assessments={[plain, safetyLink]} language="pt" backTab="professional" onMarkReviewed={onMarkReviewed} /></MemoryRouter>);
    expect(screen.getAllByTestId("review-item")).toHaveLength(2);
    expect(screen.getAllByTestId("review-safety")).toHaveLength(1);
    expect(screen.queryByRole("button", { name: /Marcar como revisada: Bruno Lima/ })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: /Marcar como revisada: Ana Bezerra/ }));
    expect(onMarkReviewed).toHaveBeenCalledWith("a1");
  });
});

describe("leitura da semana", () => {
  it("dispensada some; um artigo novo volta a aparecer", () => {
    expect(isReadDismissed("carga-e-adm", "carga-e-adm")).toBe(true);
    expect(isReadDismissed("artigo-novo", "carga-e-adm")).toBe(false);
    expect(isReadDismissed("carga-e-adm", null)).toBe(false);
  });
});

const patients = [
  { groupKey: "ana", name: "Ana Bezerra", email: "ana@x.com", lastDate: "2026-12-10T12:00:00Z", patientRecord: { id: "1", full_name: "Ana Bezerra", email: "ana@x.com", cpf: "1", phone: "1" }, assessments: [plain] },
  { groupKey: "duda", name: "Duda Reis", email: "duda@x.com", lastDate: "2026-12-11T12:00:00Z", patientRecord: { id: "2", full_name: "Duda Reis", email: "duda@x.com", cpf: "2", phone: "2" }, assessments: [{ ...plain, id: "a9", reviewed_at: "2026-12-11T00:00:00Z" }] },
];

function renderList(statusFilter: string, setStatusFilter = vi.fn()) {
  const noop = vi.fn();
  const props: any = {
    t: (key: string) => key, language: "pt", patients, hiddenKeys: new Set<string>(), showHidden: false, setShowHidden: noop,
    statusFilter, setStatusFilter, searchQuery: "", setSearchQuery: noop, readOnly: false, setEditPatientData: noop, setAddPatientOpen: noop,
    batchExporting: false, handleBatchExport: noop, assessments: [], exerciseAdherence: {}, handleAcquireBadgeClick: noop,
    longPressFiredRef: { current: false }, longPressTimerRef: { current: null }, setLongPressPatient: noop, setSelectedEmail: noop,
    handleRestorePatient: noop, handleArchivePatient: noop, archiving: null, ensurePatientAssessmentToken: noop, buildPersonalizedAssessmentLink: noop,
    professionalId: "pro-1", clinicId: null, toast: noop, setQuickNotePatient: noop, setQuickNoteContent: noop, addPatientOpen: false,
    setAddPatientOpenState: noop, editPatientData: null, manualAssessmentTarget: null, setManualAssessmentTarget: noop, quickNotePatient: null,
    setQuickNotePatientState: noop, quickNoteContent: "", setQuickNoteContentState: noop, handleQuickNoteSave: noop, quickNoteSaving: false,
    longPressPatient: null, setLongPressPatientState: noop, deleteConfirmPatient: null, setDeleteConfirmPatient: noop, deletingPatient: null,
    handleDeletePatient: noop, isDemo: false,
    reviewQueue: { assessments: [plain], onMarkReviewed: noop },
  };
  render(<MemoryRouter><PatientListView {...props} /></MemoryRouter>);
  return setStatusFilter;
}

describe("lista de pacientes com pendentes", () => {
  it("mostra o filtro Pendentes com a contagem e a etiqueta Revisar só em quem tem pendência", () => {
    const setStatusFilter = renderList("all");
    expect(screen.getByTestId("patient-filter-pending").textContent).toBe("Pendentes 1");
    expect(screen.getAllByTestId("review-tag")).toHaveLength(1);
    expect(screen.getByText("Duda Reis")).toBeTruthy();
    fireEvent.click(screen.getByTestId("patient-filter-pending"));
    expect(setStatusFilter).toHaveBeenCalledWith("pending");
  });

  it("com o filtro Pendentes, ficam só os pacientes com avaliação a revisar", () => {
    renderList("pending");
    expect(screen.getByText("Ana Bezerra")).toBeTruthy();
    expect(screen.queryByText("Duda Reis")).toBeNull();
  });
});
