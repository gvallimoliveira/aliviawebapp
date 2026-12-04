import { useMemo } from "react";
import { useTranslation } from "react-i18next";
import { Link } from "react-router-dom";
import { painSignal, painPersistence, type PainCheckin } from "@/lib/painSignal";
import { painSignalCopy, seekCareCopy } from "@/constants/painSignalTexts";
import CrisisProtocol from "@/components/periodization/CrisisProtocol";
import { Button } from "@/components/ui/button";
import { LEVEL_CLASS } from "@/components/dashboard/periodization/scales";

const TONE = { green: "ok", yellow: "caution", red: "danger" } as const;
const DOT = { green: "bg-emerald-500", yellow: "bg-amber-500", red: "bg-rose-500" } as const;

/** Orientação do dia para o paciente logo após o check-in. Só aparece com a dor de hoje respondida. */
const PainSignalNotice = ({ history, today, self }: { history: PainCheckin[]; today: string; self?: boolean }) => {
  // Idioma direto do i18n: o check-in público também é montado fora do painel.
  const { i18n } = useTranslation();
  const language = i18n.language;
  const signal = useMemo(() => painSignal(history, { today, maxAgeDays: 0 }), [history, today]);
  const persistence = useMemo(() => painPersistence(history, { today, maxAgeDays: 0 }), [history, today]);
  if (!signal) return null;
  const copy = painSignalCopy(signal, language);
  const seek = persistence ? seekCareCopy(persistence.severeDays, !!self, language) : null;
  return (
    <div className={`rounded-xl border p-3 text-left space-y-1.5 ${LEVEL_CLASS[TONE[signal.level]]}`} data-testid="pain-signal" data-level={signal.level}>
      <p className="flex items-center gap-2 text-[11px] font-medium uppercase tracking-wide">
        <span className={`h-2.5 w-2.5 rounded-full ${DOT[signal.level]}`} aria-hidden /> {copy.label}
      </p>
      <p className="text-sm font-semibold text-foreground">{copy.title}</p>
      <p className="text-sm text-foreground/90">{copy.body}</p>
      {copy.reassure && <p className="text-xs text-foreground/80">{copy.reassure}</p>}
      {copy.urgent && <p className="text-xs text-foreground/80">{copy.urgent}</p>}
      {seek && (
        <div className="rounded-lg border border-border bg-background/70 p-2.5 space-y-1.5" data-testid="seek-care">
          <p className="text-sm font-semibold text-foreground">{seek.title}</p>
          <p className="text-xs text-foreground/90">{seek.body}</p>
          {self && (
            <Button asChild size="sm" className="rounded-lg">
              <Link to="/professionals">{seek.cta}</Link>
            </Button>
          )}
        </div>
      )}
      {signal.level === "red" && <CrisisProtocol linked={!self} className="bg-background/70" />}
      <p className="text-[11px] text-muted-foreground">{self ? copy.footerSelf : copy.footer}</p>
    </div>
  );
};

export default PainSignalNotice;
