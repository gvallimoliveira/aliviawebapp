import { useMemo, useState } from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { CalendarRange } from "lucide-react";
import { weeklyClinicalGuide, type GuideTone } from "@/lib/weeklyClinicalGuide";

const toneStyle: Record<GuideTone, string> = {
  stop: "border-destructive/40 bg-destructive/5",
  reduce: "border-destructive/30 bg-destructive/5",
  hold: "border-accent/40 bg-accent/10",
  go: "border-primary/30 bg-primary/5",
  info: "border-border bg-muted/40",
};
const br = (n: number) => String(n).replace(".", ",");
const DOSE_LABEL: Record<string, string> = { under: "abaixo do alvo", on_target: "dentro do alvo", over: "acima do alvo" };

interface Props {
  plan: any;
  cycles: any[];
  entries: any[];
  checkins: any[];
  sessions: any[];
  assessments?: any[];
}

const Row = ({ label, children }: { label: string; children: React.ReactNode }) => (
  <div className="rounded-lg border bg-muted/30 p-3">
    <p className="text-[11px] font-medium uppercase tracking-wide text-muted-foreground">{label}</p>
    <div className="mt-1 text-sm text-foreground space-y-1">{children}</div>
  </div>
);

/** Diretriz da semana: síntese dos últimos 7 dias para a próxima semana. Sempre sugestão, sem IA. */
const WeeklyGuideCard = ({ plan, cycles, entries, checkins, sessions, assessments }: Props) => {
  const [open, setOpen] = useState(false);
  const lastAssessmentAt = useMemo(() => {
    const dates = (assessments ?? []).map((a) => a?.completed_at ?? a?.created_at).filter((d) => typeof d === "string").sort();
    return dates.length ? dates[dates.length - 1] : null;
  }, [assessments]);
  const guide = useMemo(
    () => weeklyClinicalGuide({ checkins, entries, sessions, cycles, planStatus: plan?.status, profile: plan?.cardio_profile, lastAssessmentAt }),
    [checkins, entries, sessions, cycles, plan?.status, plan?.cardio_profile, lastAssessmentAt],
  );
  if (!checkins.length) return null;

  const ready = guide.key !== "collecting";
  const { pain, pattern, dose, steps } = guide;
  const trend = pain.delta === null ? null : pain.delta <= -0.5 ? `caiu ${br(Math.abs(pain.delta))}` : pain.delta >= 0.5 ? `subiu ${br(pain.delta)}` : "estável";
  const chips = ready ? [
    pain.avg !== null ? `Dor média ${br(pain.avg)}` : null,
    pain.peak !== null ? `Pico ${pain.peak}` : null,
    `${guide.answered} check-ins`,
    dose.verdict ? `Dose ${DOSE_LABEL[dose.verdict]}` : null,
  ].filter(Boolean) as string[] : [];

  return (
    <Card className={`border ${toneStyle[guide.tone]}`} data-periodization-block>
      <CardContent className="p-4 space-y-3">
        <div className="flex items-center gap-2 text-xs font-medium uppercase tracking-wide text-muted-foreground">
          <CalendarRange className="h-4 w-4 text-primary" /> Diretriz da semana
        </div>
        <div>
          <p className="text-base font-semibold text-foreground leading-snug">{guide.action}</p>
          <p className="text-sm text-muted-foreground mt-1">{guide.why}</p>
        </div>
        {ready && (
          <div className="flex flex-wrap items-center gap-1.5">
            {chips.map((c) => (
              <span key={c} className="rounded-md border bg-background px-2 py-0.5 text-[11px] text-muted-foreground">{c}</span>
            ))}
            <Button type="button" variant="link" size="sm" className="h-auto p-0 ml-auto text-xs" onClick={() => setOpen(true)}>
              Ver leitura da semana
            </Button>
          </div>
        )}
      </CardContent>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-2xl max-h-[85vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Leitura da semana do paciente</DialogTitle>
            <DialogDescription>
              Últimos 7 dias de check-ins e sessões. Leitura por regras fixas, sem IA e sem consumo de créditos. Não altera a fase nem o microciclo: a decisão é sua.
            </DialogDescription>
          </DialogHeader>
          <div className="grid gap-3 sm:grid-cols-2">
            <Row label="Sugestão para a próxima semana">
              <p className="font-medium">{guide.action}</p>
              <p className="text-muted-foreground">{guide.why}</p>
              <p className="text-muted-foreground">A conduta do dia continua valendo para hoje e prevalece sobre esta leitura.</p>
            </Row>
            <Row label="Fase do tratamento (STEPS)">
              {steps.discharged ? <p>Plano encerrado com alta.</p> : steps.phase ? (
                <>
                  <p className="font-medium">{steps.phase}</p>
                  <p className="text-muted-foreground">
                    {steps.weeks !== null ? `${steps.weeks} ${steps.weeks === 1 ? "semana" : "semanas"} nesta fase` : "Sem data de início da fase"}
                    {steps.reference !== null ? ` (referência do modelo: ${steps.reference})` : ""}.
                  </p>
                  {steps.exitCriteria && <p className="text-muted-foreground">Critério de saída registrado: {steps.exitCriteria}</p>}
                  <p className="text-muted-foreground">
                    {steps.discuss
                      ? "Semana favorável e tempo de referência cumprido: vale conferir os critérios de saída na sessão. A troca de fase é feita por você no macrociclo."
                      : "A semana não indica, por si só, troca de fase. A fase só muda quando você a marca no macrociclo."}
                  </p>
                </>
              ) : <p className="text-muted-foreground">Sem fase marcada como atual no macrociclo.</p>}
            </Row>
            <Row label="D.I.F.I na semana">
              <p>
                <span className="font-medium">Dor:</span> média {pain.avg !== null ? br(pain.avg) : "—"}/10, pico {pain.peak ?? "—"}/10
                {trend ? `; ${trend} frente à semana anterior` : "; sem semana anterior para comparar"}.
              </p>
              <p className="text-muted-foreground">
                Inibição, fraqueza e incapacidade não são medidas pelo check-in: dependem de reavaliação
                {guide.assessmentDays !== null ? ` (última avaliação há ${guide.assessmentDays} ${guide.assessmentDays === 1 ? "dia" : "dias"})` : ""}.
              </p>
            </Row>
            <Row label="Padrão da semana">
              <p>{pattern.flareDays} {pattern.flareDays === 1 ? "dia" : "dias"} com agudização ou dor 7+ na região tratada.</p>
              <p>{pattern.domsDays} {pattern.domsDays === 1 ? "dia" : "dias"} com dor muscular tardia alta e região tratada estável (adaptação ao estímulo).</p>
              <p>{pattern.sensitiveDays} {pattern.sensitiveDays === 1 ? "dia" : "dias"} com sono ruim e estresse ou cansaço altos.</p>
            </Row>
            <Row label="Dose e carga">
              {dose.planned > 0 ? (
                <p>Dose percebida {dose.real} de {dose.planned} planejada nas sessões respondidas{dose.verdict ? ` (${DOSE_LABEL[dose.verdict]})` : ""}.</p>
              ) : <p className="text-muted-foreground">Sem sessão planejada e respondida nos últimos 7 dias.</p>}
              {dose.unanswered > 0 && <p className="text-muted-foreground">{dose.unanswered} {dose.unanswered === 1 ? "sessão passada sem resposta" : "sessões passadas sem resposta"}: fora da comparação.</p>}
              <p className="text-muted-foreground">{guide.load.ratio !== null ? `ACWR ${guide.load.ratio.toFixed(2)}.` : "ACWR ainda sem histórico suficiente."}</p>
            </Row>
          </div>
        </DialogContent>
      </Dialog>
    </Card>
  );
};

export default WeeklyGuideCard;
