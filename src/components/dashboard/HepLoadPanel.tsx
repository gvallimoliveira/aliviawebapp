import { useEffect, useMemo, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Badge } from "@/components/ui/badge";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Activity, AlertTriangle, CalendarCheck, Info } from "lucide-react";
import { HepLoadSummary, phaseWarning, summarizeHep, compareHep, regionDeltaLabel, fmtPt, REGION_PROGRESSION_CAP_PCT, Intensity } from "@/lib/hepLoad";

const INT_LABEL: Record<Intensity, string> = { light: "Leve", moderate: "Moderada", high: "Alta" };
const TONE: Record<Intensity, string> = {
  light: "bg-emerald-500/15 text-emerald-700 dark:text-emerald-400",
  moderate: "bg-amber-500/15 text-amber-700 dark:text-amber-400",
  high: "bg-rose-500/15 text-rose-700 dark:text-rose-400",
};

interface Props {
  summary: HepLoadSummary;
  regionLabel: (r: string) => string;
  professionalId: string;
  patientName: string;
  editProgramId?: string | null;
  clinicId?: string | null;
}

const jumpToExercise = (name: string) => {
  const el = Array.from(document.querySelectorAll<HTMLElement>("[data-hep-exercise]")).find((e) => e.dataset.hepExercise === name);
  el?.scrollIntoView({ behavior: "smooth", block: "center" });
};

const HepLoadPanel = ({ summary, regionLabel, professionalId, patientName, editProgramId, clinicId }: Props) => {
  const [phase, setPhase] = useState<string | null>(null);
  const [linked, setLinked] = useState<boolean | null>(null);
  const [prev, setPrev] = useState<HepLoadSummary | null>(null);

  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        const sb = supabase as any;
        const { data: pt } = await sb.from("patients").select("id").eq("professional_id", professionalId).ilike("full_name", patientName).limit(1).maybeSingle();
        if (!alive) return;
        setLinked(!!pt?.id);
        if (pt?.id) {
          const { data: plan } = await sb.from("periodization_plans").select("id").eq("patient_id", pt.id).order("created_at", { ascending: false }).limit(1).maybeSingle();
          if (plan?.id) {
            const { data: cyc } = await sb.from("periodization_cycles").select("name").eq("plan_id", plan.id).eq("is_current", true).limit(1).maybeSingle();
            if (alive) setPhase(cyc?.name || null);
          }
        }
        // Programa anterior: mesmo paciente e mesmo escopo (clínica selecionada ou atendimento autônomo).
        let q = sb.from("exercise_programs").select("id").eq("professional_id", professionalId).ilike("patient_name", patientName);
        q = clinicId ? q.eq("clinic_id", clinicId) : q.is("clinic_id", null);
        const { data: progs } = await q.order("created_at", { ascending: false }).limit(30);
        const list: Array<{ id: string }> = progs || [];
        const at = editProgramId ? list.findIndex((p) => p.id === editProgramId) : -1;
        const before = editProgramId ? (at >= 0 ? list[at + 1] : undefined) : list[0];
        if (!before) { if (alive) setPrev(null); return; }
        const { data: items } = await sb
          .from("exercise_program_items")
          .select("sets, reps, frequency, body_region, custom_name, load_kg, load_type, exercise:exercise_library(category, name_pt, body_region)")
          .eq("program_id", before.id);
        const s = summarizeHep((items || []).map((i: any) => ({
          name: i.custom_name || i.exercise?.name_pt || "",
          region: i.body_region || i.exercise?.body_region || "general",
          sets: i.sets, reps: i.reps, frequency: i.frequency,
          loadKg: i.load_kg, loadType: i.load_type, category: i.exercise?.category,
        })));
        if (alive) setPrev(s.items.length ? s : null);
      } catch (e) {
        console.warn("hep load context failed", e);
      }
    })();
    return () => { alive = false; };
  }, [professionalId, patientName, editProgramId, clinicId]);

  const cmp = useMemo(() => (prev ? compareHep(prev, summary) : null), [prev, summary]);

  if (!summary.items.length) return null;
  const warn = phaseWarning(phase, summary);
  const maxSets = Math.max(...summary.byRegion.map((r) => r.weeklySets), 1);
  const highItems = summary.items.filter((p) => p.intensity === "high" && p.effectiveSets > 0);
  const overCap = cmp?.regions.filter((r) => r.overCap) || [];
  const delta = (region: string) => cmp?.regions.find((r) => r.region === region);
  const changedRegions = cmp?.regions.filter((r) => r.prev !== r.cur) || [];
  const hasChanges = !!cmp && (changedRegions.length > 0 || cmp.minutes.prev !== cmp.minutes.cur || cmp.targetRpe.prev !== cmp.targetRpe.cur || cmp.added.length > 0 || cmp.removed.length > 0);

  return (
    <div className="rounded-xl border bg-muted/30 p-3 space-y-3">
      <div className="space-y-1">
        <div className="flex flex-wrap items-center gap-2">
          <Activity className="h-4 w-4 text-primary" />
          <p className="text-sm font-semibold">Carga do programa</p>
          {summary.predominant && <Badge className={`${TONE[summary.predominant]} border-0 text-[10px]`}>Intensidade média: {INT_LABEL[summary.predominant].toLowerCase()}</Badge>}
        </div>
        {highItems.length > 0 && summary.predominant !== "high" && (
          <p className="text-xs text-muted-foreground">
            {highItems.length} {highItems.length === 1 ? "exercício" : "exercícios"} com estímulo alto:{" "}
            {highItems.slice(0, 3).map((p, i) => (
              <span key={i}>
                {i > 0 && ", "}
                <button type="button" className="font-medium text-foreground underline underline-offset-2" onClick={() => jumpToExercise(p.name)}>{p.name || "Exercício"}</button>
              </span>
            ))}
            {highItems.length > 3 && ` e mais ${highItems.length - 3}`}
          </p>
        )}
      </div>

      {/* 1. Prescrito */}
      <div className="space-y-1.5">
        <p className="text-[11px] font-medium text-muted-foreground">Prescrito: séries semanais efetivas por região (força ×1 · estabilização ×0,5 · mobilidade fora)</p>
        {summary.byRegion.map((r) => {
          const label = regionDeltaLabel(delta(r.region), !!cmp);
          return (
            <div key={r.region} className="text-xs">
              <div className="flex items-center gap-2">
                <span className="w-20 shrink-0 truncate">{regionLabel(r.region)}</span>
                <div className="h-2 flex-1 rounded-full bg-muted overflow-hidden">
                  <div className="h-full rounded-full bg-primary" style={{ width: `${(r.weeklySets / maxSets) * 100}%` }} />
                </div>
                <span className="w-9 text-right font-medium tabular-nums">{fmtPt(r.weeklySets)}</span>
              </div>
              {label && <p className="pl-[5.5rem] text-[10px] text-muted-foreground">{label}</p>}
            </div>
          );
        })}
        <p className="text-[10px] text-muted-foreground">
          Total: {fmtPt(summary.weeklySets)} séries/semana
          {summary.volumeLoad > 0 && ` · volume de carga ${summary.volumeLoad.toLocaleString("pt-BR")} kg por sessão`}
          {!cmp && " · Primeiro programa: sem comparação"}
        </p>
      </div>

      {summary.targetRpe != null && (
        <div className="flex items-start gap-2 rounded-lg bg-background p-2 text-xs">
          <CalendarCheck className="h-4 w-4 mt-0.5 text-primary shrink-0" />
          <div className="min-w-0 flex-1 space-y-0.5">
            <p>Dose planejada: <b>{summary.sessionsPerWeek}×/semana · ~{summary.durationMin} min · esforço alvo {fmtPt(summary.targetRpe)}/10</b></p>
            <p className="text-[11px] text-muted-foreground">Carga interna planejada: {Math.round(summary.durationMin * summary.targetRpe).toLocaleString("pt-BR")} UA por sessão</p>
          </div>
          <Popover>
            <PopoverTrigger asChild>
              <button type="button" aria-label="Como a dose planejada é calculada" className="shrink-0 rounded-full p-1 text-muted-foreground hover:text-foreground">
                <Info className="h-4 w-4" />
              </button>
            </PopoverTrigger>
            <PopoverContent className="w-72 text-xs space-y-1.5">
              <p><b>Carga interna</b> = esforço alvo × minutos da sessão (UA, unidades arbitrárias).</p>
              <p><b>Esforço alvo</b> = média das séries efetivas: leve 5,5 · moderada 7 · intensa 8,5, sempre na faixa de 5 a 9.</p>
              <p className="text-muted-foreground">É uma estimativa da prescrição. A resposta real vem do paciente pelo check-in.</p>
            </PopoverContent>
          </Popover>
        </div>
      )}

      {/* 2. Comparação com o programa anterior */}
      {cmp && (
        <div className="rounded-lg bg-background p-2 text-xs space-y-1">
          <p className="text-[11px] font-medium text-muted-foreground">Comparação com o programa anterior</p>
          {!hasChanges && <p>Sem mudanças na dose em relação ao programa anterior.</p>}
          {changedRegions.map((r) => (
            <p key={r.region}>
              {regionLabel(r.region)}: {fmtPt(r.prev)} → <b>{fmtPt(r.cur)}</b> séries/semana
              {r.cur === 0 ? " (saiu do programa)" : r.pct != null ? ` (${r.pct > 0 ? "+" : "−"}${Math.abs(r.pct)}%)` : " (nova)"}
            </p>
          ))}
          {cmp.minutes.prev !== cmp.minutes.cur && <p>Minutos por sessão: {cmp.minutes.prev} → <b>{cmp.minutes.cur}</b></p>}
          {cmp.targetRpe.prev !== cmp.targetRpe.cur && cmp.targetRpe.prev != null && cmp.targetRpe.cur != null && (
            <p>Esforço alvo: {fmtPt(cmp.targetRpe.prev)} → <b>{fmtPt(cmp.targetRpe.cur)}</b>/10</p>
          )}
          {cmp.added.length > 0 && <p className="break-words"><span className="text-muted-foreground">Entraram:</span> {cmp.added.join(", ")}</p>}
          {cmp.removed.length > 0 && <p className="break-words"><span className="text-muted-foreground">Saíram:</span> {cmp.removed.join(", ")}</p>}
        </div>
      )}

      {/* 5. Por exercício */}
      <details className="text-xs">
        <summary className="cursor-pointer text-muted-foreground">Por exercício</summary>
        <div className="mt-1.5 space-y-1">
          {summary.items.map((p, i) => (
            <div key={i} className="flex flex-wrap items-center gap-1.5">
              <span className="font-medium truncate max-w-[45%]">{p.name || "Exercício"}</span>
              <span className="text-muted-foreground">
                {p.holdS != null ? `${p.setsN}×${fmtPt(p.holdS)} s de isometria = ${p.tut} s` : `${p.setsN}×${fmtPt(p.repsN ?? 0)} = ${p.totalReps} repetições`}
                {p.volumeLoad ? ` · ${p.volumeLoad.toLocaleString("pt-BR")} kg` : p.loadType && p.loadType !== "kg" ? ` · ${p.loadType === "band" ? "elástico" : "peso corporal"}` : ""}
              </span>
              {p.intensity && <Badge className={`${TONE[p.intensity]} border-0 text-[10px]`}>{INT_LABEL[p.intensity]}</Badge>}
              {p.loadWeight === 0 && <Badge variant="outline" className="text-[10px]">mobilidade · fora da carga</Badge>}
              {p.loadWeight === 0.5 && <Badge variant="outline" className="text-[10px]">estabilização · conta ×0,5</Badge>}
            </div>
          ))}
        </div>
      </details>

      {/* 6. Avisos */}
      <div className="space-y-1">
        {overCap.map((r) => (
          <Warn key={r.region} text={`${regionLabel(r.region)} subiu ${r.pct}% em relação ao programa anterior (teto sugerido: ${REGION_PROGRESSION_CAP_PCT}%). Confira se é intencional.`} />
        ))}
        {warn && <Warn text={warn} />}
        {summary.targetRpe != null && (
          <p className="flex items-start gap-1.5 text-xs text-muted-foreground">
            <Info className="h-3.5 w-3.5 mt-0.5 shrink-0" />
            {linked === false
              ? "Paciente sem cadastro: a dose não vai para o microciclo."
              : "Ao salvar, a dose vai para o microciclo dos próximos 7 dias."}
          </p>
        )}
      </div>

      <p className="text-[10px] text-muted-foreground">Sugestões automáticas. A decisão clínica é sempre sua.</p>
    </div>
  );
};

const Warn = ({ text }: { text: string }) => (
  <p className="flex items-start gap-1.5 text-xs text-amber-700 dark:text-amber-400">
    <AlertTriangle className="h-3.5 w-3.5 mt-0.5 shrink-0" /> {text}
  </p>
);

export default HepLoadPanel;
