import { useState } from "react";
import { useLocation, useNavigate, useSearchParams } from "react-router-dom";
import { Users, CalendarDays, Gauge, Stethoscope } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { useLanguage } from "@/contexts/LanguageContext";
import AssessPatientPicker from "./AssessPatientPicker";

interface Props {
  activeTab: string;
  onChangeTab: (tab: string) => void;
  hasAgentAccess: boolean;
  professionalId: string;
  clinicId?: string | null;
  isDemo?: boolean;
}

const LABELS = {
  pt: { patients: "Pacientes", assess: "Avaliar", agenda: "Agenda", inclinometer: "Inclinômetro" },
  en: { patients: "Patients", assess: "Assess", agenda: "Schedule", inclinometer: "Inclinometer" },
  es: { patients: "Pacientes", assess: "Evaluar", agenda: "Agenda", inclinometer: "Inclinómetro" },
};

const ProBottomTabBar = ({ activeTab, onChangeTab, professionalId, clinicId, isDemo }: Props) => {
  const { language } = useLanguage();
  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams, setSearchParams] = useSearchParams();
  const L = LABELS[(language as "pt" | "en" | "es") || "pt"] || LABELS.pt;
  const [pickerOpen, setPickerOpen] = useState(false);

  const isPatients = activeTab === "professional";
  const isAgenda = activeTab === "agenda";
  const isInclinometer = location.pathname === "/inclinometro";

  const scrollToPatientsList = () => {
    const scroll = () => {
      const el = document.querySelector('[data-onboarding="pro-patients"]');
      if (!el) return false;
      const y = el.getBoundingClientRect().top + window.scrollY - 86;
      window.scrollTo({ top: Math.max(0, y), behavior: "smooth" });
      return true;
    };

    [80, 220, 480].forEach((delay) => {
      window.setTimeout(scroll, delay);
    });
  };

  const goTab = (tab: string) => {
    // When returning to the Patients list, clear any open patient detail so
    // the user lands on the list (not on the last opened prontuário).
    if (tab === "professional" || tab === "patients") {
      if (searchParams.get("patient")) {
        const next = new URLSearchParams(searchParams);
        next.delete("patient");
        setSearchParams(next, { replace: true });
      }
      onChangeTab("professional");
      scrollToPatientsList();
      return;
    }
    onChangeTab(tab);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const TabBtn = ({
    active,
    onClick,
    icon: Icon,
    label,
    ariaLabel,
  }: {
    active: boolean;
    onClick: () => void;
    icon: typeof Users;
    label: string;
    ariaLabel: string;
  }) => (
    <Button
      variant="ghost"
      type="button"
      role="tab"
      aria-selected={active}
      aria-label={ariaLabel}
      onClick={onClick}
      className={cn(
        "flex h-auto rounded-none flex-col items-center justify-center gap-[2px] min-h-[50px] px-2 transition-colors",
        active ? "text-primary" : "text-muted-foreground hover:text-foreground",
      )}
    >
      <Icon className={cn("h-[18px] w-[18px]", active && "stroke-[2.4]")} />
      <span className={cn("text-[10px] leading-none font-medium", active && "font-semibold")}>{label}</span>
    </Button>
  );

  return (
    <>
      <nav
        role="tablist"
        aria-label="Atalhos PRO"
        className={cn(
          "md:hidden fixed inset-x-0 bottom-0 z-40",
          "bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/80",
          "border-t border-border shadow-[0_-2px_12px_rgba(0,0,0,0.04)]",
        )}
        style={{ paddingBottom: "env(safe-area-inset-bottom)" }}
      >
        <div
          className="grid grid-cols-4 items-end relative"
        >
          <TabBtn
            active={isPatients}
            onClick={() => goTab("professional")}
            icon={Users}
            label={L.patients}
            ariaLabel={L.patients}
          />
          {/* Central elevated CTA */}
          <div className="relative flex items-start justify-center -mt-4">
            <button
              type="button"
              aria-label={L.assess}
              onClick={() => setPickerOpen(true)}
              className={cn(
                "flex flex-col items-center justify-center",
                "h-12 w-12 rounded-full bg-primary text-primary-foreground",
                "shadow-lg shadow-primary/30 ring-4 ring-background",
                "active:scale-95 transition-transform",
              )}
            >
              <Stethoscope className="h-5 w-5" />
            </button>
            <span className="absolute -bottom-0.5 text-[10px] font-semibold text-primary">
              {L.assess}
            </span>
          </div>
          <TabBtn
            active={isAgenda}
            onClick={() => goTab("agenda")}
            icon={CalendarDays}
            label={L.agenda}
            ariaLabel={L.agenda}
          />
          <TabBtn
            active={isInclinometer}
            onClick={() => navigate("/inclinometro")}
            icon={Gauge}
            label={L.inclinometer}
            ariaLabel={L.inclinometer}
          />
        </div>
      </nav>

      <AssessPatientPicker
        open={pickerOpen}
        onOpenChange={setPickerOpen}
        professionalId={professionalId}
        clinicId={clinicId}
        isDemo={isDemo}
      />
    </>
  );
};

export default ProBottomTabBar;
