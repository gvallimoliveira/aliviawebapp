import { useEffect, useMemo, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { useLanguage } from "@/contexts/LanguageContext";
import { hepLoadTexts } from "./hepLoadTexts";
import { Activity, AlertTriangle, ArrowRight, ChevronRight, Info } from "lucide-react";
import { HepLoadSummary, HepBaseline, phaseWarning, summarizeHep, summarizeSnapshot, compareHep, hepChanged, pickBaseline, Intensity } from "@/lib/hepLoad";

const TONE: Record<Intensity, string> = {
  light: "bg-primary/10 text-primary",
  moderate: "bg-secondary text-secondary-foreground",
  high: "bg-accent text-accent-foreground",
};

interface Props {
  summary: HepLoadSummary;
  regionLabel: (r: string) => string;
  professionalId: string;
  /** Cadastro do paciente. Sem ele não há comparação entre programas (nunca se busca por nome). */
  patientId?: string | null;
  editProgramId?: string | null;
  clinicId?: string | null;
}

const jumpToExercise = (name: string) => {
  const el = Array.from(document.querySelectorAll<HTMLElement>("[data-hep-exercise]")).find((e) => e.dataset.hepExercise === name);
  el?.scrollIntoView({ behavior: "smooth", block: "center" });
};

const HepLoadPanel = ({ summary, regionLabel, professionalId, patientId, editProgramId, clinicId }: Props) => {
  const [phase, setPhase] = useState<string | null>(null);
  const [candidates, setCandidates] = useState<HepBaseline[]>([]);
  const linked = !!patientId;
  const { language } = useLanguage();
  const text = hepLoadTexts[language];
  const [detailsOpen, setDetailsOpen] = useState(false);
  const [detailTab, setDetailTab] = useState("dose");
  const fmt = (n: number) => n.toLocaleString(language === "en" ? "en-US" : language === "es" ? "es-ES" : "pt-BR", { maximumFractionDigits: 1 });
  const showDetails = (tab = "dose") => { setDetailTab(tab); setDetailsOpen(true); };

  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        const sb = supabase as any;
        const found: HepBaseline[] = [];
        if (patientId) {
          const { data: plan } = await sb.from("periodization_plans").select("id").eq("patient_id", patientId).order("created_at", { ascending: false }).limit(1).maybeSingle();
          if (plan?.id) {
            const { data: cyc } = await sb.from("periodization_cycles").select("name").eq("plan_id", plan.id).eq("is_current", true).limit(1).maybeSingle();
            if (alive) setPhase(cyc?.name || null);
          }
        }
        // 1. Versões salvas do mesmo programa (as duas mais recentes).
        if (editProgramId) {
          const { data: versions } = await sb.from("exercise_program_versions").select("version_no, snapshot, created_at")
            .eq("program_id", editProgramId).order("version_no", { ascending: false }).limit(2);
          for (const v of versions || []) found.push({ kind: "version", versionNo: v.version_no, date: v.created_at, summary: summarizeSnapshot(v.snapshot) });
        }
        // 2. Programa anterior do mesmo cadastro, no mesmo escopo (clínica selecionada ou atendimento autônomo).
        if (patientId) {
          let q = sb.from("exercise_programs").select("id, created_at").eq("patient_id", patientId);
          q = clinicId ? q.eq("clinic_id", clinicId) : q.is("clinic_id", null).eq("professional_id", professionalId);
          const { data: progs } = await q.order("created_at", { ascending: false }).limit(30);
          const list: Array<{ id: string; created_at: string }> = progs || [];
          const at = editProgramId ? list.findIndex((p) => p.id === editProgramId) : -1;
          const before = editProgramId ? (at >= 0 ? list[at + 1] : undefined) : list[0];
          if (before) {
            const { data: items } = await sb
              .from("exercise_program_items")
              .select("sets, reps, frequency, body_region, custom_name, load_kg, load_type, effort, exercise:exercise_library(category, name_pt, body_region)")
              .eq("program_id", before.id);
            found.push({
              kind: "program", date: before.created_at,
              summary: summarizeHep((items || []).map((i: any) => ({
                name: i.custom_name || i.exercise?.name_pt || "",
                region: i.body_region || i.exercise?.body_region || "general",
                sets: i.sets, reps: i.reps, frequency: i.frequency,
                loadKg: i.load_kg, loadType: i.load_type, category: i.exercise?.category, effort: i.effort,
              }))),
            });
          }
        }
        if (alive) setCandidates(found);
      } catch (e) {
        console.warn("hep load context failed", e);
      }
    })();
    return () => { alive = false; };
  }, [professionalId, patientId, editProgramId, clinicId]);

  const baseline = useMemo(() => pickBaseline(summary, candidates), [candidates, summary]);
  const cmp = useMemo(() => (baseline ? compareHep(baseline.summary, summary) : null), [baseline, summary]);

  if (!summary.items.length) return null;
  const warn = phaseWarning(phase, summary);
  const maxSets = Math.max(...summary.byRegion.map((r) => r.weeklySets), 1);
  const highItems = summary.items.filter((p) => p.intensity === "high" && p.effectiveSets > 0);
  const overCap = cmp?.regions.filter((r) => r.overCap) || [];
  const changedRegions = cmp?.regions.filter((r) => r.prev !== r.cur) || [];
  const hasChanges = !!cmp && hepChanged(cmp);
  const baselineTitle = baseline?.kind === "version" ? `${text.version} ${baseline.versionNo}` : text.previous;
  const date = baseline?.date ? new Date(baseline.date).toLocaleDateString(language === "en" ? "en-US" : language === "es" ? "es-ES" : "pt-BR", { day: "2-digit", month: "2-digit" }) : "";
  const intensity = (value: Intensity, chosen = false) => value === "high" ? (chosen ? text.intense : text.high) : text[value];
  const regions = [...summary.byRegion].sort((a, b) => b.weeklySets - a.weeklySets);
  const regionRows = (all = false) => (all ? regions : regions.slice(0, 3)).map((r) => {
    const delta = cmp?.regions.find((d) => d.region === r.region);
    return <div key={r.region} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-1.5 py-1">
      <span className="text-sm break-words">{regionLabel(r.region)}{delta && delta.prev === 0 && delta.cur > 0 && <span className="ml-2 text-xs text-muted-foreground">{text.newRegion}</span>}</span>
      <span className="text-sm font-semibold tabular-nums">{fmt(r.weeklySets)}{delta?.pct != null && delta.prev !== delta.cur && <span className="ml-2 text-xs font-normal text-muted-foreground">{delta.pct > 0 ? "+" : ""}{delta.pct}%</span>}</span>
      <div className="col-span-2 h-1.5 overflow-hidden rounded-full bg-muted"><div className="h-full rounded-full bg-primary" style={{ width: `${r.weeklySets / maxSets * 100}%` }} /></div>
    </div>;
  });
  const phaseText = warn ? `${summary.hasHigh ? text.highPhase : text.lowPhase} “${phase}”. ${text.phaseReview}` : null;

  return (
    <section aria-label={text.title} className="min-w-0 border-t border-border pt-5 pb-2 space-y-4">
      <div className="flex items-center justify-between gap-2">
        <h3 className="flex items-center gap-2 text-base font-semibold"><Activity className="h-4 w-4 text-primary" />{text.title}</h3>
        <Button type="button" variant="ghost" size="sm" className="shrink-0 text-primary" onClick={() => showDetails()}>{text.details}<ChevronRight className="ml-1 h-4 w-4" /></Button>
      </div>
      <div className="grid grid-cols-3 divide-x divide-border">
        <div className="min-w-0 pr-2 space-y-1">
          <p className="text-xs text-muted-foreground">{text.schedule}</p>
          <p className="text-lg font-semibold tabular-nums leading-7">{summary.sessionsPerWeek}<span className="text-xs font-normal">{text.perWeek}</span></p>
          <p className="text-xs text-muted-foreground">~{summary.durationMin} {text.minutes}</p>
        </div>
        <div className="min-w-0 px-3 space-y-1">
          <p className="text-xs text-muted-foreground">{text.volume}</p>
          <p className="text-lg font-semibold tabular-nums leading-7">{fmt(summary.weeklySets)}</p>
          <p className="text-xs text-muted-foreground">{text.sets}</p>
        </div>
        <div className="min-w-0 pl-3 space-y-1">
          <p className="text-xs text-muted-foreground">{text.target}</p>
          <div className="min-h-7 flex items-center">{summary.predominant ? <Badge variant="secondary" className={`${TONE[summary.predominant]} border-0 text-xs`}>{intensity(summary.predominant)}</Badge> : <span>—</span>}</div>
          <p className="text-xs text-muted-foreground">{summary.targetRpe != null ? `${fmt(summary.targetRpe)}/10` : "—"}</p>
        </div>
      </div>

      {overCap.length > 0 && <div className="border-l-2 border-accent-foreground/30 bg-accent/50 px-3 py-2 flex items-start gap-2">
        <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5 text-accent-foreground" />
        <div className="min-w-0 flex-1 text-sm">
          <p className="font-medium">{text.progression}</p>
          {overCap.slice(0, 2).map((r) => <p key={r.region} className="break-words">{regionLabel(r.region)}: +{r.pct}% <span className="text-muted-foreground">(+{fmt(r.cur - r.prev)} {text.weeklySets})</span></p>)}
          {overCap.length > 2 && <p className="text-xs text-muted-foreground">{overCap.length} {text.alertCount}</p>}
        </div>
        <Button type="button" variant="ghost" size="sm" onClick={() => showDetails("comparison")} className="shrink-0">{text.review}</Button>
      </div>}
      {phaseText && <p className="flex gap-2 text-sm text-accent-foreground bg-accent/50 px-3 py-2"><AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" />{phaseText}</p>}

      <div className="space-y-2">
        <div className="flex items-center justify-between gap-2 text-xs text-muted-foreground"><span>{text.regions}</span><span>{text.weeklySets}</span></div>
        {regionRows()}
        {regions.length > 3 && <Button type="button" variant="link" size="sm" className="h-8 px-0" onClick={() => showDetails()}>{text.allRegions} ({regions.length})<ChevronRight className="h-3.5 w-3.5 ml-1" /></Button>}
      </div>
      <div className="flex flex-wrap items-center justify-between gap-2 border-t pt-3">
        <p className="text-xs text-muted-foreground">{cmp ? (hasChanges ? text.changed : text.unchanged) : (linked || editProgramId ? text.noBaseline : text.noPatient)}{cmp && <span className="block mt-0.5">{baselineTitle}{date && ` · ${date}`}</span>}</p>
        {highItems.length > 0 && <Button type="button" variant="ghost" size="sm" className="h-auto min-h-8 text-xs whitespace-normal text-left" onClick={() => showDetails("exercises")}>{highItems.length} {highItems.length === 1 ? text.exercise : text.exercises.toLowerCase()} · {text.intenseExercises}<ChevronRight className="h-3.5 w-3.5 ml-1 shrink-0" /></Button>}
      </div>
      <p className="text-xs text-muted-foreground">{linked ? text.microcycle : text.unlinked}</p>

      <Dialog open={detailsOpen} onOpenChange={setDetailsOpen}>
        <DialogContent className="w-[calc(100%-2rem)] max-w-xl max-h-[85dvh] flex flex-col gap-4 rounded-lg p-4 sm:p-6">
          <DialogHeader className="shrink-0 pr-6 text-left">
            <DialogTitle className="tracking-normal">{text.title}</DialogTitle>
            <DialogDescription>{text.caveat}</DialogDescription>
          </DialogHeader>
          <Tabs value={detailTab} onValueChange={setDetailTab} className="min-h-0 flex flex-col">
            <TabsList className="grid grid-cols-3 shrink-0 w-full"><TabsTrigger value="dose">{text.dose}</TabsTrigger><TabsTrigger value="comparison">{text.comparison}</TabsTrigger><TabsTrigger value="exercises">{text.exercises}</TabsTrigger></TabsList>
            <div className="min-h-0 overflow-y-auto overscroll-contain pr-1">
              <TabsContent value="dose" className="space-y-5">
                <dl className="grid grid-cols-2 gap-4 border-b pb-4 text-sm">
                  <div><dt className="text-muted-foreground">{text.target}</dt><dd className="text-lg font-semibold">{summary.targetRpe == null ? "—" : `${fmt(summary.targetRpe)}/10`}</dd></div>
                  <div><dt className="text-muted-foreground">{text.duration}</dt><dd className="text-lg font-semibold">~{summary.durationMin}</dd></div>
                  {summary.targetRpe != null && <div><dt className="text-muted-foreground">{text.internal}</dt><dd className="font-semibold">{fmt(Math.round(summary.durationMin * summary.targetRpe))} {text.ua}</dd></div>}
                </dl>
                <div className="space-y-2"><h4 className="text-sm font-semibold">{text.regions} · {text.weeklySets}</h4>{regionRows(true)}</div>
                <details className="border-t pt-3 text-sm"><summary className="cursor-pointer flex items-center gap-2 font-medium"><Info className="h-4 w-4 text-muted-foreground" />{text.methods}</summary><div className="space-y-3 pt-3 text-muted-foreground"><p>{text.weightHelp}</p><p>{text.effortHelp}</p><p>{text.internalHelp}</p><p>{text.thresholdHelp}</p></div></details>
              </TabsContent>
              <TabsContent value="comparison" className="space-y-4 text-sm">
                <p className="text-muted-foreground">{cmp ? `${baselineTitle}${date ? ` · ${date}` : ""}` : text.emptyComparison}</p>
                {cmp && !hasChanges && <p>{text.unchanged}</p>}
                {changedRegions.map((r) => <div key={r.region} className={`border-b py-3 ${r.overCap ? "text-accent-foreground" : ""}`}>
                  <p className="font-medium flex items-center gap-2">{r.overCap && <AlertTriangle className="h-4 w-4 shrink-0" />}{regionLabel(r.region)}</p>
                  <div className="flex flex-wrap items-center gap-2 mt-1 tabular-nums"><span>{fmt(r.prev)}</span><ArrowRight className="h-3.5 w-3.5 text-muted-foreground" /><b>{fmt(r.cur)} {text.weeklySets}</b><span className="text-muted-foreground">{r.cur === 0 ? text.removedRegion : r.pct == null ? text.newRegion : `${r.pct > 0 ? "+" : ""}${r.pct}%`}</span></div>
                </div>)}
                {cmp && cmp.minutes.prev !== cmp.minutes.cur && <p>{text.duration}: {cmp.minutes.prev} → <b>{cmp.minutes.cur}</b></p>}
                {cmp && cmp.targetRpe.prev !== cmp.targetRpe.cur && cmp.targetRpe.prev != null && cmp.targetRpe.cur != null && <p>{text.target}: {fmt(cmp.targetRpe.prev)} → <b>{fmt(cmp.targetRpe.cur)}/10</b></p>}
                {cmp && cmp.added.length > 0 && <div><h4 className="font-semibold">{text.added}</h4><ul className="list-disc pl-5 mt-1 space-y-1">{cmp.added.map((name, i) => <li key={i} className="break-words">{name}</li>)}</ul></div>}
                {cmp && cmp.removed.length > 0 && <div><h4 className="font-semibold">{text.removed}</h4><ul className="list-disc pl-5 mt-1 space-y-1">{cmp.removed.map((name, i) => <li key={i} className="break-words">{name}</li>)}</ul></div>}
              </TabsContent>
              <TabsContent value="exercises" className="divide-y">
                {summary.items.map((p, i) => <div key={i} className="py-3 space-y-2">
                  <div className="flex items-start gap-2 justify-between"><Button type="button" variant="link" className="h-auto whitespace-normal break-words p-0 text-left justify-start" onClick={() => { setDetailsOpen(false); window.setTimeout(() => jumpToExercise(p.name), 150); }}>{p.name || text.exercises}<ChevronRight className="h-3.5 w-3.5 shrink-0 ml-1" /></Button>{p.intensity && <Badge variant="secondary" className={`${TONE[p.intensity]} border-0 shrink-0`}>{intensity(p.intensity, true)}</Badge>}</div>
                  <p className="text-sm tabular-nums">{p.setsN} × {p.holdS != null ? `${fmt(p.holdS)} s` : `${fmt(p.repsN ?? 0)} ${text.reps}`}{p.loadType === "kg" && p.loadKg != null && Number.isFinite(p.loadKg) && p.loadKg > 0 ? ` @ ${fmt(p.loadKg)} kg` : p.loadType === "band" ? ` · ${text.band}` : p.loadType === "bodyweight" ? ` · ${text.bodyweight}` : ""}</p>
                  <p className="text-xs text-muted-foreground">{regionLabel(p.region)} · {p.loadWeight === 0 ? text.mobility : p.loadWeight === 0.5 ? text.stabilization : `${fmt(p.weeklySets)} ${text.weeklySets}`}</p>
                </div>)}
              </TabsContent>
            </div>
          </Tabs>
          <Button type="button" variant="outline" className="shrink-0" onClick={() => setDetailsOpen(false)}>{text.close}</Button>
        </DialogContent>
      </Dialog>
    </section>
  );
};

export default HepLoadPanel;
