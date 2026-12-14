import type { ReactNode } from "react";
import { Link } from "react-router-dom";
import { ClipboardCheck, ExternalLink, Ruler, UserPlus, Wrench, type LucideIcon } from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";
import { canUsePhysioTech } from "@/lib/physiotechAccess";
import { openPhysioTech, PhysioTechIcon } from "@/components/PhysioTechShortcut";
import { PRO_HOME, tri } from "@/constants/proHomeTexts";
import ReviewQueueList from "./ReviewQueueList";

/** Card discreto da coluna lateral: borda fina, título pequeno com ícone de linha. */
export function SideCard({ icon: Icon, title, count, action, children, testId }: {
  icon: LucideIcon; title: string; count?: number; action?: ReactNode; children: ReactNode; testId?: string;
}) {
  return (
    <section className="rounded-xl border border-border/60 bg-card px-3.5 py-3" data-testid={testId}>
      <header className="mb-1.5 flex items-center gap-2">
        <Icon className="h-4 w-4 shrink-0 text-muted-foreground" />
        <h3 className="min-w-0 flex-1 truncate text-xs font-semibold uppercase tracking-wide text-muted-foreground">
          {title}
          {count != null && <span className="ml-1.5 rounded-full bg-amber-500/10 px-1.5 py-px text-[10px] font-semibold text-amber-700">{count}</span>}
        </h3>
        {action}
      </header>
      {children}
    </section>
  );
}

export const REVIEW_PREVIEW = 5;
export const PATIENT_FILTER_EVENT = "alivia:patients-filter";

export function ReviewQueueCard({ assessments, language, backTab, onMarkReviewed }: {
  assessments: any[]; language: string; backTab: string; onMarkReviewed: (id: string) => void;
}) {
  if (!assessments.length) return null;
  const recent = [...assessments].sort((a, b) => +new Date(b.created_at) - +new Date(a.created_at)).slice(0, REVIEW_PREVIEW);
  return (
    <SideCard
      icon={ClipboardCheck}
      title={tri(PRO_HOME.reviewTitle, language)}
      count={assessments.length}
      testId="review-queue"
      action={
        <button
          type="button"
          onClick={() => window.dispatchEvent(new CustomEvent(PATIENT_FILTER_EVENT, { detail: "pending" }))}
          className="shrink-0 text-[11px] font-medium text-primary hover:underline"
        >
          {tri(PRO_HOME.reviewSeeInList, language)}
        </button>
      }
    >
      <ReviewQueueList assessments={recent} language={language} backTab={backTab} onMarkReviewed={onMarkReviewed} />
    </SideCard>
  );
}

export function AssignCard({ count, language, onView }: { count: number; language: string; onView: () => void }) {
  if (!count) return null;
  return (
    <SideCard icon={UserPlus} title={tri(PRO_HOME.assignTitle, language)} count={count} testId="assign-card">
      <button type="button" onClick={onView} className="text-sm text-foreground hover:text-primary">
        {count} {tri(count === 1 ? PRO_HOME.assignOne : PRO_HOME.assignMany, language)}
        <span className="ml-1.5 text-[11px] font-medium text-primary">{tri(PRO_HOME.reviewSeeInList, language)}</span>
      </button>
    </SideCard>
  );
}

const toolRow = "flex w-full items-center gap-2.5 rounded-md px-1 py-1.5 text-left hover:bg-muted/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring";

export function ToolsCard({ language, clinical = true }: { language: string; clinical?: boolean }) {
  const { user } = useAuth();
  const physiotech = canUsePhysioTech(user?.email);
  if (!physiotech && !clinical) return null;
  return (
    <SideCard icon={Wrench} title={tri(PRO_HOME.toolsTitle, language)} testId="tools-card">
      {physiotech && (
        <button type="button" onClick={() => void openPhysioTech(null)} className={toolRow}>
          <PhysioTechIcon className="h-6 w-6" />
          <span className="min-w-0 flex-1">
            <span className="block truncate text-sm text-foreground">PhysioTech</span>
            <span className="block truncate text-[11px] text-muted-foreground">{tri(PRO_HOME.physiotechDesc, language)}</span>
          </span>
          <ExternalLink className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
        </button>
      )}
      {clinical && (
        <Link to="/inclinometro" className={toolRow}>
          <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-primary/10"><Ruler className="h-3.5 w-3.5 text-primary" /></span>
          <span className="min-w-0 flex-1">
            <span className="block truncate text-sm text-foreground">{tri(PRO_HOME.inclinometer, language)}</span>
            <span className="block truncate text-[11px] text-muted-foreground">{tri(PRO_HOME.inclinometerDesc, language)}</span>
          </span>
        </Link>
      )}
    </SideCard>
  );
}
