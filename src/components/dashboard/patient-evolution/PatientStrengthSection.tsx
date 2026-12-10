import React from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Dumbbell, Loader2, Save, TrendingUp } from "lucide-react";
import StrengthTable, {
  sanitizeStrengthRows,
  createInitialStrengthRows,
  computeAsymmetry,
  computeSideStats,
  computeRowAsymmetry,
  type StrengthRow,
} from "@/components/assessment/StrengthTable";
import CollapsibleSection from "@/components/ui/CollapsibleSection";
import MovementEvolutionChart from "./MovementEvolutionChart";
import { normalizeMovementKey, pickMovementLabel } from "@/lib/movementNormalize";
import { changeText, sideChange } from "@/lib/measurementHistory";
import { STRENGTH_KIND } from "./measurementKinds";
import { useMeasurementTimeline, fmtMeasureDate as fmtDate } from "./useMeasurementTimeline";
import MeasurementTimelineBar from "./MeasurementTimelineBar";
import { anchorScroll } from "@/hooks/useScrollAnchor";
import MeasurementReportButton from "./MeasurementReportButton";


interface Props {
  patient: any;
  readOnly?: boolean;
  isDemo?: boolean;
  clinicId?: string;
  professionalId?: string;
}

const emptyRows = () => createInitialStrengthRows(1);

/**
 * Dynamometry section shown on the patient record.
 * Always renders (even when no strength was recorded yet) so the therapist can
 * attach a report (PDF/photo) or type values directly into the latest
 * assessment — without needing to re-open the manual assessment flow.
 */
export default function PatientStrengthSection({ patient, readOnly, isDemo, clinicId, professionalId }: Props) {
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
    anchorScroll(() => cardRef.current || document.getElementById("dinamometria"));

  // Opens on the most recent measurement; a new dated one never touches earlier ones.
  const timeline = useMeasurementTimeline<StrengthRow>({
    assessments,
    kind: STRENGTH_KIND,
    emptyRows,
    isDemo,
    savedTitle: "Dinamometria salva",
    onSaved: () => {
      const restoreScroll = preserveScroll();
      window.dispatchEvent(new CustomEvent("reload-pro-patients"));
      restoreScroll();
    },
  });
  const { target, rows, setRows } = timeline; // newest assessment hosts new measurements

  if (!target) return null;

  // Build longitudinal evolution (only across assessments that already have data).
  // Movement names are normalized so spelling variants/abbreviations
  // ("abd quadril" vs "abdução de quadril") share one series.
  const hasMultiple = timeline.points.length >= 2;
  const movementSeries = new Map<
    string,
    {
      label: string;
      labels: string[];
      series: Array<{ date: string; L: string; R: string; asym: number | null; esq: number | null; dir: number | null }>;
    }
  >();
  timeline.points.forEach((point) => {
    point.rows.forEach((r) => {
      const key = normalizeMovementKey(r.movement) || (r.movement || "").trim().toLowerCase();
      if (!key) return;
      const entry = movementSeries.get(key) || { label: "", labels: [], series: [] };
      const leftStats = computeSideStats(r.leftValue, r.leftTrials);
      const rightStats = computeSideStats(r.rightValue, r.rightTrials);
      entry.labels.push(r.movement);
      entry.series.push({
        date: fmtDate(point.at),
        L: leftStats.count > 1 ? `${leftStats.mean} (n=${leftStats.count})` : r.leftValue,
        R: rightStats.count > 1 ? `${rightStats.mean} (n=${rightStats.count})` : r.rightValue,
        asym: computeRowAsymmetry(r),
        esq: leftStats.mean,
        dir: rightStats.mean,
      });
      movementSeries.set(key, entry);
    });
  });
  movementSeries.forEach((entry) => {
    entry.label = pickMovementLabel(entry.labels);
  });

  return (
    <Card ref={cardRef} id="dinamometria">

      <CardContent className="space-y-4 pt-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-sm font-semibold text-foreground">Dinamometria</p>
          <MeasurementReportButton kind="strength" assessments={assessments} patientName={patient.name || "Paciente"} clinicId={clinicId} professionalId={professionalId} />
        </div>
        <MeasurementTimelineBar timeline={timeline} readOnly={readOnly} label="Data da medida de força" />
        <StrengthTable
          value={rows}
          onChange={readOnly ? undefined : setRows}
          readOnly={!!readOnly}
          bare
          lang="pt"
          disableImport={isDemo}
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
              Salvar dinamometria
            </Button>
          </div>
        )}
        {hasMultiple && (
          <CollapsibleSection
            storageKey={`patient:${patient?.email || patient?.groupKey}:strength-history`}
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
                const numericCount = entry.series.filter(
                  (s) => s.esq != null || s.dir != null,
                ).length;
                const changes = [["Esq", changeText(sideChange(entry.series.map((s) => s.esq)), " kgf")], ["Dir", changeText(sideChange(entry.series.map((s) => s.dir)), " kgf")]]
                  .filter((c) => c[1]).map((c) => `${c[0]} ${c[1]}`).join(" · ");
                return (
                <div key={movement} className="rounded-lg border border-border p-3">
                  <p className="text-xs font-semibold text-foreground mb-1">{entry.label}</p>
                  {changes && <p className="text-[11px] text-muted-foreground mb-2">Primeira → última: {changes}</p>}
                  {numericCount >= 2 && (
                    <MovementEvolutionChart
                      data={entry.series.map((s) => ({ date: s.date, esq: s.esq, dir: s.dir }))}
                      unit="kgf"
                    />
                  )}
                  <div className="overflow-auto max-h-56 mt-2">
                    <table className="w-full text-xs">
                      <thead>
                        <tr className="text-left text-[10px] uppercase tracking-wide text-muted-foreground border-b border-border">
                          <th className="py-1.5 pr-3 font-medium">Data</th>
                          <th className="py-1.5 px-2 font-medium text-center">Esq (kgf)</th>
                          <th className="py-1.5 px-2 font-medium text-center">Dir (kgf)</th>
                          <th className="py-1.5 pl-2 font-medium text-center">Assim.</th>
                        </tr>
                      </thead>
                      <tbody>
                        {entry.series.map((s, i) => (
                          <tr key={i} className="border-b border-border/50 last:border-0">
                            <td className="py-1.5 pr-3 text-muted-foreground">{s.date}</td>
                            <td className="py-1.5 px-2 text-center font-mono">{s.L || "—"}</td>
                            <td className="py-1.5 px-2 text-center font-mono">{s.R || "—"}</td>
                            <td className="py-1.5 pl-2 text-center font-mono">
                              {s.asym == null ? "—" : `${s.asym}%`}
                            </td>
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
