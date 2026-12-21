import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import Account from "@/pages/Account";

const state = vi.hoisted(() => ({ professional: null as boolean | null }));
vi.mock("@/contexts/AuthContext", () => ({ useAuth: () => ({ user: { id: "patient", email: "patient@example.test" }, loading: false }) }));
vi.mock("@/contexts/LanguageContext", () => ({ useLanguage: () => ({ language: "pt", t: (key: string) => key }) }));
vi.mock("@/contexts/ClinicContext", () => ({ useClinic: () => ({ activeClinic: null, isClinicMode: false }) }));
vi.mock("@/hooks/useIsProfessionalAccount", () => ({ useIsProfessionalAccount: () => state.professional }));
vi.mock("@/hooks/usePushNotifications", () => ({ usePushNotifications: () => ({ subscribed: false, permission: "default", loading: false, isSupported: false }) }));
vi.mock("@/integrations/supabase/client", () => ({ supabase: { from: () => ({ select: () => ({ eq: () => ({ maybeSingle: () => Promise.resolve({ data: null }) }) }) }) } }));
vi.mock("@/components/Header", () => ({ default: () => null }));
vi.mock("@/components/Footer", () => ({ default: () => null }));
vi.mock("@/components/AppVersionBadge", () => ({ default: () => null }));
vi.mock("@/components/InstallAppDialog", () => ({ default: () => null }));
vi.mock("@/components/account/ThemeToggle", () => ({ default: () => null }));
vi.mock("@/components/account/NotificationPreferences", () => ({ default: () => null }));
vi.mock("@/components/account/SignatureManager", () => ({ default: () => <div data-testid="signature" /> }));
vi.mock("@/components/account/ClinicReportIdentity", () => ({ default: () => <div data-testid="issuer" /> }));
vi.mock("@/components/account/StudentAccessCard", () => ({ default: () => <div data-testid="student" /> }));
vi.mock("@/components/account/AcademicPerformanceCard", () => ({ default: () => <div data-testid="academic" /> }));
vi.mock("@/components/account/PasskeyAccountCard", () => ({ default: () => <div data-testid="passkey" /> }));
vi.mock("@/components/account/PrivacyRightsCard", () => ({ default: () => <div data-testid="privacy" /> }));
vi.mock("@/components/account/SubscriptionCard", () => ({ default: () => <div data-testid="subscription" /> }));
vi.mock("@/components/dashboard/ExportDataCard", () => ({ default: () => null }));
vi.mock("@/components/dashboard/ImportDataCard", () => ({ default: () => null }));
afterEach(cleanup);
const show = () => render(<MemoryRouter><Account /></MemoryRouter>);

describe("Minha Conta por perfil", () => {
  it.each([false, null])("paciente ou perfil ainda desconhecido (%s) não recebe ferramentas de atendimento ou estudo", (role) => {
    state.professional = role;
    show();
    for (const id of ["signature", "issuer", "student", "academic"]) expect(screen.queryByTestId(id)).toBeNull();
    for (const id of ["passkey", "privacy", "subscription"]) expect(screen.getByTestId(id)).toBeTruthy();
    expect(screen.getByLabelText("Nova senha")).toBeTruthy();
  });
  it("profissional, acadêmico e membro de clínica reconhecidos mantêm seus módulos", () => {
    state.professional = true;
    show();
    for (const id of ["signature", "issuer", "student", "academic"]) expect(screen.getByTestId(id)).toBeTruthy();
  });
});