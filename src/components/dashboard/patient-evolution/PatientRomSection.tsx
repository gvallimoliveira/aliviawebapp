import React from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Loader2, Save, TrendingUp } from "lucide-react";
import RomTable, {
  sanitizeRomRows,
  createInitialRomRows,
  type RomRow,
} from "@/components/assessment/RomTable";
import CollapsibleSection from "@/components/ui/CollapsibleSection";
import MovementEvolutionChart from "./MovementEvolutionChart";
import { normalizeMovementKey, parseMeasurementValue, pickMovementLabel } from "@/lib/movementNormalize";
import { changeText, sideChange } from "@/lib/measurementHistory";
import { ROM_KIND } from "./measurementKinds";
import { useMeasurementTimeline, fmtMeasureDate as fmtDate } from "./useMeasurementTimeline";
import MeasurementTimelineBar from "./MeasurementTimelineBar";
import { anchorScroll, scrollToAndHold } from "@/hooks/useScrollAnchor";
import { usePendingImport } from "@/components/inclinometer/usePendingImport";
import { shouldGuideToRom } from "@/components/inclinometer/pendingImport";
import SpineBiomechanicsSummary from "@/components/assessment/SpineBiomechanicsSummary";
import { savedSpineExams } from "@/lib/spinePresentation";

interface Props {
  patient: any;
  readOnly?: boolean;
  isDemo?: boolean;
}

// One automatic move per sent package and patient: a reload that remounts the record never repeats it.
const guidedToRom = new Set<string>();

const emptyRows = () => createInitialRomRows(1);

/**
 * Joint mobility (ADM / ROM) section shown on the patient record.
 * Mirrors the dynamometry section: always renders, opens on the most recent measurement and lets
 * the therapist record a new dated one without touching earlier ones (`useMeasurementTimeline`);
 * evolution per movement shows with 2+ dated measurements.
 */
export default function PatientRomSection({ patient, readOnly, isDemo }: Props) {
  const assessments = React.useMemo(
    () =>
      (patient?.assessments || [])
        .slice()
        .sort(
          (a: any, b: any) =>
            new Date(a.created_at).getTime() - new Date(b.created_at).getTime(),
        ),
    [patient?.assessments],
  );
  const cardRef = React.useRef<HTMLDivElement>(null);

  /** Keeps the section anchored while parents re-render after a save/reload. */
  const preserveScroll = () =>
    anchorScroll(() => cardRef.current || document.getElementById("sec-adm"));

  const timeline = useMeasurementTimeline<RomRow>({
    assessments,
    kind: ROM_KIND,
    emptyRows,
    isDemo,
    savedTitle: "Mobilidade e flexibilidade salvas",
    onSaved: () => {
      const restoreScroll = preserveScroll();
      window.dispatchEvent(new CustomEvent("reload-pro-patients"));
      restoreScroll();
    },
  });
  const { target, rows, setRows } = timeline; // newest assessment hosts new measurements
  const spineExams = savedSpineExams(assessments.map((a: any) => ({ date: a.created_at, spineBiomechanics: a.anamnesis_data?.spineBiomechanics })));
  const latestSpine = spineExams[spineExams.length - 1];

  // Measurements just sent from the inclinometer page: open the record on this table, where the pull
  // button is. Only while the record is opening, so a package arriving later never moves the reader.
  const patientKey = String(patient?.email || patient?.groupKey || target?.id || "");
  const openedAt = React.useMemo(() => Date.now(), [patientKey]);
  const { pending } = usePendingImport(!readOnly && !isDemo && !!target);
  const pendingSavedAt = pending?.savedAt;
  React.useEffect(() => {
    if (pendingSavedAt == null || !patientKey) return;
    const now = Date.now();
    if (now - openedAt > 5000 || !shouldGuideToRom({ savedAt: pendingSavedAt }, now)) return;
    const key = `${pendingSavedAt}:${patientKey}`;
    if (guidedToRom.has(key)) return;
    let stop = () => {};
    // Starts after the record's own move to its top, which would otherwise win.
    const timer = window.setTimeout(() => {
      guidedToRom.add(key);
      stop = scrollToAndHold(() => document.getElementById("sec-adm"));
    }, 600);
    return () => { window.clearTimeout(timer); stop(); };
  }, [pendingSavedAt, patientKey, openedAt]);

  if (!target) return null;

  // Longitudinal evolution (only across assessments that already have data).
  // Movement names are normalized so spelling variants/abbreviations
  // ("rot int quadril" vs "rotação interna de quadril") share one series.
  const hasMultiple = timeline.points.length >= 2;
  const movementSeries = new Map<
    string,
    { label: string; labels: string[]; series: Array<{ date: string; L: string; R: string; single?: string; esq: number | null; dir: number | null; value: number | null }> }
  >();
  timeline.points.forEach((point) => {
    point.rows.forEach((r) => {
      const key = normalizeMovementKey(r.joint) || r.joint.trim().toLowerCase();
      const entry = movementSeries.get(key) || { label: "", labels: [], series: [] };
      entry.labels.push(r.joint);
      entry.series.push({
        date: fmtDate(point.at),
        L: r.leftValue,
        R: r.rightValue,
        single: r.singleValue,
        esq: parseMeasurementValue(r.leftValue),
        dir: parseMeasurementValue(r.rightValue),
        value: parseMeasurementValue(r.singleValue),
      });
      movementSeries.set(key, entry);
    });
  });
  movementSeries.forEach((entry) => {
    entry.label = pickMovementLabel(entry.labels);
  });

  return (
    <Card ref={cardRef} id="adm">
      <CardContent className="space-y-4 pt-5">
        <MeasurementTimelineBar timeline={timeline} readOnly={readOnly} label="Data da medida de mobilidade" />
        <RomTable
          value={rows}
          onChange={readOnly ? undefined : setRows}
          readOnly={!!readOnly}
          bare
          lang="pt"
          disableImport={isDemo}
          disableInclinometerImport={isDemo}
        />
        {!readOnly && (
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-[11px] text-muted-foreground">
              {timeline.caption}
            </p>
            <Button
              size="sm"
              onClick={timeline.save}
              disabled={!timeline.canSave}
              className="gap-1.5"
            >
              {timeline.saving ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Save className="h-3.5 w-3.5" />
              )}
              Salvar medidas
            </Button>
          </div>
        )}
        {latestSpine && <SpineBiomechanicsSummary data={latestSpine.data} date={latestSpine.date} />}
        {spineExams.length > 1 && (
          <CollapsibleSection storageKey={`patient:${patient?.email || patient?.groupKey}:spine-history`} defaultOpen={false}
            header={<span className="text-sm font-semibold">Estrelas de Maigne anteriores ({spineExams.length - 1})</span>}>
            {spineExams.slice(0, -1).reverse().map((exam, i) => <SpineBiomechanicsSummary key={`${exam.date}-${i}`} data={exam.data} date={exam.date} />)}
          </CollapsibleSection>
        )}
        {hasMultiple && (
          <CollapsibleSection
            storageKey={`patient:${patient?.email || patient?.groupKey}:rom-history`}
            defaultOpen={false}
            header={
              <div className="text-sm font-semibold flex items-center gap-2">
                <TrendingUp className="h-4 w-4 text-primary" />
                Evolução por movimento
              </div>
            }
          >
            <div className="space-y-3 pt-3">
              {Array.from(movementSeries.entries()).map(([movement, entry]) => {
                const pairedCount = entry.series.filter(
                  (s) => s.esq != null || s.dir != null,
                ).length;
                const hasSingle = entry.series.some(s => s.single !== undefined);
                const unit = entry.series.some((x) => /cm/i.test(`${x.L} ${x.R}`)) ? " cm" : "°";
                const changes = (hasSingle
                  ? [["Medida", changeText(sideChange(entry.series.map((s) => s.value)), unit)]]
                  : [["Esq", changeText(sideChange(entry.series.map((s) => s.esq)), unit)], ["Dir", changeText(sideChange(entry.series.map((s) => s.dir)), unit)]]
                ).filter((c) => c[1]).map((c) => `${c[0]} ${c[1]}`).join(" · ");
                return (
                <div key={movement} className="rounded-lg border border-border p-3">
                  <p className="text-xs font-semibold text-foreground mb-1">{entry.label}</p>
                  {changes && <p className="text-[11px] text-muted-foreground mb-2">Primeira → última: {changes}</p>}
                  {!hasSingle && pairedCount >= 2 && (
                    <MovementEvolutionChart
                      data={entry.series.map((s) => ({ date: s.date, esq: s.esq, dir: s.dir }))}
                      unit={unit}
                    />
                  )}
                  <div className="overflow-auto max-h-56 mt-2">
                    <table className="w-full text-xs">
                      <thead>
                        <tr className="text-left text-[10px] uppercase tracking-wide text-muted-foreground border-b border-border">
                          <th className="py-1.5 pr-3 font-medium">Data</th>
                          {hasSingle ? <th className="py-1.5 pl-2 font-medium text-center">Medida única</th> : <>
                            <th className="py-1.5 px-2 font-medium text-center">Esq</th>
                            <th className="py-1.5 pl-2 font-medium text-center">Dir</th>
                          </>}
                        </tr>
                      </thead>
                      <tbody>
                        {entry.series.map((s, i) => (
                          <tr key={i} className="border-b border-border/50 last:border-0">
                            <td className="py-1.5 pr-3 text-muted-foreground">{s.date}</td>
                            {hasSingle ? <td className="py-1.5 pl-2 text-center font-mono">{s.single || "—"}</td> : <>
                              <td className="py-1.5 px-2 text-center font-mono">{s.L || "—"}</td>
                              <td className="py-1.5 pl-2 text-center font-mono">{s.R || "—"}</td>
                            </>}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
                );
              })}
            </div>
          </CollapsibleSection>
        )}
      </CardContent>
    </Card>
  );
}
