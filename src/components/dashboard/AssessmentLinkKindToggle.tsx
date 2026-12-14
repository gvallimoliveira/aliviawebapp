import { useLanguage } from "@/contexts/LanguageContext";
import { PANEL, tri, type SeniorLang } from "@/constants/seniorModuleTexts";
import type { AssessmentLinkKind } from "@/lib/seniorModule";
import { cn } from "@/lib/utils";

type Kind = Extract<AssessmentLinkKind, "padrao" | "60mais">;

/** Seletor do tipo de link no card de pré-avaliação. Quem usa guarda o estado só em memória: recarregar volta a "Padrão". */
export default function AssessmentLinkKindToggle({ value, onChange, className, compact = false }: {
  value: Kind;
  onChange: (kind: Kind) => void;
  className?: string;
  compact?: boolean;
}) {
  const { language } = useLanguage();
  const lang = language as SeniorLang;
  const options: { id: Kind; label: string }[] = [
    { id: "padrao", label: tri(PANEL.kindStandard, lang) },
    { id: "60mais", label: compact ? "60+" : tri(PANEL.kindSenior, lang) },
  ];
  return (
    <div role="group" aria-label={tri(PANEL.kindGroup, lang)} className={cn("inline-flex rounded-xl border border-border bg-muted/40 p-0.5", className)}>
      {options.map((o) => (
        <button
          key={o.id}
          type="button"
          aria-pressed={value === o.id}
          onClick={() => onChange(o.id)}
          className={cn(
            "h-7 rounded-[10px] text-xs font-medium whitespace-nowrap transition-colors",
            compact ? "px-2" : "px-3",
            value === o.id ? "bg-primary text-primary-foreground shadow-sm" : "text-muted-foreground hover:text-foreground",
          )}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}
