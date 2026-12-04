import { useMemo } from "react";
import { useTranslation } from "react-i18next";
import { Link } from "react-router-dom";
import { Stethoscope } from "lucide-react";
import { dayGuidance, painPersistence, type PainCheckin } from "@/lib/painSignal";
import { painSignalCopy, seekCareCopy, selfCheckinExplanationCopy, linkedRedCopy } from "@/constants/painSignalTexts";
import CrisisProtocol from "@/components/periodization/CrisisProtocol";
import { Button } from "@/components/ui/button";
import { LEVEL_CLASS } from "@/components/dashboard/periodization/scales";

const TONE = { green: "ok", yellow: "caution", red: "danger" } as const;
const DOT = { green: "bg-emerald-500", yellow: "bg-amber-500", red: "bg-rose-500" } as const;

/**
 * Orientação do dia logo após o check-in, só para quem não tem fisioterapeuta (`self`).
 * Paciente acompanhado não recebe conduta: a decisão é do profissional. Fica apenas o aviso
 * de dor alta (vermelho), com os sinais que pedem avaliação médica e o roteiro de crise.
 * `resumed`: há registros de antes de uma pausa de mais de 21 dias, fora da janela carregada.
 */
const PainSignalNotice = ({ history, today, self, resumed }: { history: PainCheckin[]; today: string; self?: boolean; resumed?: boolean }) => {
  // Idioma direto do i18n: o check-in público também é montado fora do painel.
  const { i18n } = useTranslation();
  const language = i18n.language;
  const signal = useMemo(() => dayGuidance(history, { today, maxAgeDays: 0 }), [history, today]);
  const persistence = useMemo(() => painPersistence(history, { today, maxAgeDays: 0 }), [history, today]);
  if (!signal) return null;
  if (!self) {
    if (signal.level !== "red") return null;
    const linked = linkedRedCopy(signal.pain, language);
    const linkedSeek = persistence ? seekCareCopy(persistence.severeDays, false, language) : null;
    return (
      <div className={`rounded-xl border p-3 text-left space-y-1.5 ${LEVEL_CLASS.danger}`} data-testid="pain-signal" data-level="red">
        <p className="text-sm font-semibold text-foreground">{linkedSeek ? linkedSeek.title : linked.title}</p>
        <p className="text-sm text-foreground/90">{linkedSeek ? linkedSeek.body : linked.body}</p>
        <p className="text-xs text-foreground/80">{linked.urgent}</p>
        <CrisisProtocol linked className="bg-background/70" />
      </div>
    );
  }
  const seek = persistence ? seekCareCopy(persistence.severeDays, !!self, language) : null;
  const todayCheckin = history.find((row) => row.checkin_date.slice(0, 10) === signal.date);
  const copy = painSignalCopy(signal, todayCheckin, language, resumed);
  const explanation = self ? selfCheckinExplanationCopy(signal, todayCheckin, language, resumed) : null;
  return (
    <div className={`rounded-xl border p-3 text-left space-y-1.5 ${LEVEL_CLASS[TONE[signal.level]]}`} data-testid="pain-signal" data-level={signal.level}>
      <p className="flex items-center gap-2 text-[11px] font-medium uppercase tracking-wide">
        <span className={`h-2.5 w-2.5 rounded-full ${DOT[signal.level]}`} aria-hidden /> {copy.label}
      </p>
      {seek && (
        <section className="border-l-4 border-destructive pl-3 py-2 space-y-2" data-testid="seek-care" aria-label={seek.title}>
          <h3 className="flex items-start gap-2 text-base font-bold leading-snug text-foreground">
            <Stethoscope className="h-5 w-5 shrink-0 text-destructive" aria-hidden="true" />
            {seek.title}
          </h3>
          <p className="text-sm leading-relaxed text-foreground">{seek.body}</p>
          {self && (
            <Button asChild size="sm" className="max-w-full whitespace-normal h-auto min-h-9 py-2">
              <Link to="/professionals">{seek.cta}</Link>
            </Button>
          )}
        </section>
      )}
      <p className={`text-sm font-semibold text-foreground ${seek ? "border-t border-border pt-3" : ""}`}>{seek && self ? seek.interimTitle : copy.title}</p>
      <p className="text-sm text-foreground/90">{copy.body}</p>
      {copy.reassure && <p className="text-xs text-foreground/80">{copy.reassure}</p>}
      {copy.urgent && <p className="text-xs text-foreground/80">{copy.urgent}</p>}
      {explanation && (
        <div className="rounded-lg border border-border/60 bg-background/60 p-2.5 space-y-1.5" data-testid="self-checkin-explanation">
          <p className="text-xs font-semibold text-foreground">{explanation.title}</p>
          <ul className="list-disc space-y-1 pl-4 text-xs leading-relaxed text-foreground/85">
            {explanation.items.map((item) => <li key={item}>{item}</li>)}
          </ul>
        </div>
      )}
      {signal.level === "red" && <CrisisProtocol linked={!self} className="bg-background/70" />}
      <p className="text-[11px] text-muted-foreground">{self ? copy.footerSelf : copy.footer}</p>
    </div>
  );
};

export default PainSignalNotice;
