import { Check, ClipboardList, Milestone } from "lucide-react";
import { STEPS_STEPS, type StepsLang } from "@/lib/stepsPhase";
import { journeyCopy } from "./journeyCopy";

/** Deliberately illustrative, never sourced from a real patient's care record. */
const JourneyPreview = ({ language, compact = false }: { language: string; compact?: boolean }) => {
  const c = journeyCopy(language);
  const lang: StepsLang = language === "en" || language === "es" ? language : "pt";
  return (
    <div className={`grid gap-4 ${compact ? "" : "md:grid-cols-2"}`}>
      <article className="min-w-0 rounded-2xl border border-primary/25 bg-card p-5 text-left shadow-sm">
        <p className="mb-4 flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-primary"><Milestone className="h-4 w-4" />{c.patient}</p>
        <p className="text-lg font-semibold">Marina Duarte</p>
        <p className="mt-5 text-sm text-muted-foreground">{c.phase} · 4/6</p>
        <p className="mt-1 text-xl font-semibold text-primary">{STEPS_STEPS[3].lay[lang]}</p>
        <div className="mt-3 flex gap-1.5" aria-hidden="true">{STEPS_STEPS.map((s, i) => <span key={s.step} className={`h-2 flex-1 rounded-full ${i < 4 ? "bg-primary" : "bg-muted"}`} />)}</div>
        <ul className="mt-5 space-y-2 text-sm text-muted-foreground">{[c.reassessment, c.between].map(label => <li className="flex items-center gap-2" key={label}><Check className="h-4 w-4 text-primary" />{label}</li>)}</ul>
      </article>
      <article className="min-w-0 rounded-2xl border border-border bg-card p-5 text-left shadow-sm">
        <p className="mb-4 flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-primary"><ClipboardList className="h-4 w-4" />{c.professional}</p>
        <p className="text-lg font-semibold">Paula Mendes</p>
        <p className="mt-1 text-sm text-muted-foreground">Marina Duarte</p>
        <div className="mt-5 rounded-xl border border-border bg-muted/30 p-4">
          <p className="font-medium">{c.hypothesis}</p>
          <p className="mt-2 text-sm text-muted-foreground">{c.decision}</p>
          <span className="mt-4 inline-flex items-center gap-2 rounded-full border border-primary/30 bg-primary/10 px-3 py-1.5 text-xs font-medium text-primary"><span className="h-2 w-2 rounded-full bg-primary" />{c.release}</span>
        </div>
      </article>
      <p className="text-center text-[10px] font-medium uppercase tracking-wider text-muted-foreground md:col-span-2">{c.simulated}</p>
    </div>
  );
};
export default JourneyPreview;
