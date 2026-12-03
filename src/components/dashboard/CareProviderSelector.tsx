import { Building2, Stethoscope, Users } from "lucide-react";
import { cn } from "@/lib/utils";
import { useLanguage } from "@/contexts/LanguageContext";
import { careKey } from "@/lib/careProviders";
import type { PatientCareProvider } from "@/hooks/usePatientCare";

const COPY = {
  pt: { label: "Ver acompanhamento de", all: "Todos" },
  en: { label: "Show care from", all: "All" },
  es: { label: "Ver seguimiento de", all: "Todos" },
} as const;

interface Props {
  providers: PatientCareProvider[];
  /** Selected provider key, or null for all providers. */
  value: string | null;
  onChange: (key: string | null) => void;
}

/** One-line switch between the patient's care providers; only shown with 2+ active providers. */
export const CareProviderSelector = ({ providers, value, onChange }: Props) => {
  const { language } = useLanguage();
  const c = COPY[language] ?? COPY.pt;
  if (providers.length < 2) return null;
  const chip = (key: string | null, name: string, icon: JSX.Element) => {
    const active = value === key;
    return (
      <button
        key={key ?? "all"}
        type="button"
        role="radio"
        aria-checked={active}
        onClick={() => onChange(key)}
        className={cn(
          "flex shrink-0 items-center gap-1.5 rounded-full border px-3 py-1.5 text-sm transition-colors",
          active ? "border-primary bg-primary text-primary-foreground" : "border-border bg-background text-foreground hover:bg-accent",
        )}
      >
        {icon}
        <span className="max-w-[11rem] truncate">{name}</span>
      </button>
    );
  };
  return (
    <div role="radiogroup" aria-label={c.label} className="flex min-w-0 gap-2 overflow-x-auto pb-1 -mx-1 px-1">
      {chip(null, c.all, <Users className="h-3.5 w-3.5 shrink-0" />)}
      {providers.map((p) =>
        chip(careKey(p), p.name, p.kind === "clinic" ? <Building2 className="h-3.5 w-3.5 shrink-0" /> : <Stethoscope className="h-3.5 w-3.5 shrink-0" />),
      )}
    </div>
  );
};
