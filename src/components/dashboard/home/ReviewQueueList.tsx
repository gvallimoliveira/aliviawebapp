import { useState } from "react";
import { Link } from "react-router-dom";
import { Check, ChevronRight, TriangleAlert } from "lucide-react";
import { PRO_HOME, tri } from "@/constants/proHomeTexts";
import { canMarkReviewed, hasSafetyYes, markAssessmentOpened, openedAssessmentIds } from "@/lib/reviewQueue";

interface Props {
  assessments: any[];
  language: string;
  /** Aba para onde a avaliação volta: "professional" (autônomo) ou "patients" (clínica). */
  backTab: string;
  onMarkReviewed: (id: string) => void;
  /** Mostra o nome do paciente em cada linha (fila geral). Sem ele, a linha traz só a data. */
  showName?: boolean;
}

const dateOf = (iso: string, language: string) =>
  new Date(iso).toLocaleDateString(language === "pt" ? "pt-BR" : language === "es" ? "es-ES" : "en-US", { day: "2-digit", month: "2-digit" });

/** Linhas da fila de revisão: abrir a avaliação ou marcar como revisada (com "Sim" de segurança, só depois de aberta). */
export default function ReviewQueueList({ assessments, language, backTab, onMarkReviewed, showName = true }: Props) {
  const [opened] = useState(() => openedAssessmentIds());
  return (
    <ul className="divide-y divide-border/60">
      {assessments.map((a) => {
        const safety = hasSafetyYes(a);
        const name = a.patient_name || a.patient_email || tri(PRO_HOME.anonymous, language);
        const email = a.patient_email ? `&patient=${encodeURIComponent(a.patient_email)}` : "";
        return (
          <li key={a.id} className="flex items-center gap-1.5 py-1.5" data-testid="review-item">
            <Link
              to={`/assessment/view/${a.id}?from=professional&tab=${backTab}${email}`}
              onClick={() => markAssessmentOpened(a.id)}
              title={safety ? tri(PRO_HOME.safetyHint, language) : tri(PRO_HOME.openAssessment, language)}
              className="group flex min-w-0 flex-1 items-center gap-1.5 rounded-md px-1 py-0.5 text-left hover:bg-muted/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              {safety && (
                <TriangleAlert className="h-3.5 w-3.5 shrink-0 text-amber-600" aria-label={tri(PRO_HOME.safetyHint, language)} data-testid="review-safety" />
              )}
              <span className="min-w-0 flex-1 truncate text-sm text-foreground">
                {showName ? name : tri(PRO_HOME.openAssessment, language)}
              </span>
              <span className="shrink-0 text-[11px] tabular-nums text-muted-foreground">{dateOf(a.created_at, language)}</span>
              <ChevronRight className="h-3.5 w-3.5 shrink-0 text-muted-foreground group-hover:text-primary" />
            </Link>
            {canMarkReviewed(a, opened) && (
              <button
                type="button"
                onClick={() => onMarkReviewed(a.id)}
                title={tri(PRO_HOME.markReviewed, language)}
                aria-label={`${tri(PRO_HOME.markReviewed, language)}: ${name}`}
                className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-primary/10 hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <Check className="h-4 w-4" />
              </button>
            )}
          </li>
        );
      })}
    </ul>
  );
}
