import { useState } from "react";
import { Badge } from "@/components/ui/badge";
import {
  LASLETT_CORE, LASLETT_GAENSLEN, cleanLaslett, laslettReading, laslettReference, laslettSentences,
  laslettTestName, type LaslettCluster, type LaslettResult, type LaslettTestId,
} from "@/lib/laslettCluster";
import {
  gaenslenOfferLabel, laslettTestHelp, sacroiliacClusterContext, sacroiliacClusterHint,
} from "@/lib/sacroiliacCluster";

type Lang = "pt" | "en" | "es";

const RESULT_LABEL: Record<LaslettResult, Record<Lang, string>> = {
  positive: { pt: "Positivo", en: "Positive", es: "Positivo" },
  negative: { pt: "Negativo", en: "Negative", es: "Negativo" },
};
const DONE_LABEL: Record<Lang, (n: number) => string> = {
  pt: (n) => `${n} de 4 testes realizados`,
  en: (n) => `${n} of 4 tests done`,
  es: (n) => `${n} de 4 pruebas realizadas`,
};

interface Props {
  value: LaslettCluster;
  onChange: (next: LaslettCluster) => void;
  lang: Lang;
  /** Whether the complaint itself raised the cluster (shows the context line). */
  detected: boolean;
  disabled?: boolean;
}

/** Laslett cluster: one tap per test, nothing preselected; a test left untouched stays "not done". */
export default function LaslettClusterBlock({ value, onChange, lang, detected, disabled }: Props) {
  const clean = cleanLaslett(value);
  const [gaenslenOpen, setGaenslenOpen] = useState(false);
  const showGaenslen = gaenslenOpen || LASLETT_GAENSLEN.some((id) => clean[id]);
  const reading = laslettReading(clean);

  const set = (id: LaslettTestId, result: LaslettResult) => {
    const next = { ...clean };
    // Tapping the chosen result again clears it: back to "not done".
    if (next[id] === result) delete next[id]; else next[id] = result;
    onChange(next);
  };
  const toggleGaenslen = () => {
    if (!showGaenslen) { setGaenslenOpen(true); return; }
    const next = { ...clean };
    for (const id of LASLETT_GAENSLEN) delete next[id];
    setGaenslenOpen(false);
    onChange(next);
  };

  const row = (id: LaslettTestId) => (
    <div key={id} className="flex flex-wrap items-center gap-x-3 gap-y-1.5 rounded-md border border-border bg-background p-2" data-testid={`laslett-${id}`}>
      <div className="min-w-0 flex-1 basis-40">
        <p className="text-xs font-semibold text-foreground">{laslettTestName(id, lang)}</p>
        <p className="text-[11px] leading-snug text-muted-foreground">{laslettTestHelp(id, lang)}</p>
      </div>
      <div className="flex shrink-0 gap-1.5" role="group" aria-label={laslettTestName(id, lang)}>
        {(["positive", "negative"] as const).map((r) => {
          const on = clean[id] === r;
          return (
            <button
              key={r}
              type="button"
              disabled={disabled}
              aria-pressed={on}
              onClick={() => set(id, r)}
              className={`h-8 rounded-md border px-2.5 text-xs font-medium transition-colors disabled:opacity-60 ${
                on ? "border-primary bg-primary text-primary-foreground" : "border-border bg-background text-foreground hover:border-primary/50"
              }`}
            >
              {RESULT_LABEL[r][lang]}
            </button>
          );
        })}
      </div>
    </div>
  );

  return (
    <div className="space-y-2 rounded-md border border-amber-500/40 bg-amber-500/5 p-2" data-testid="laslett-cluster">
      <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-semibold text-foreground">
        <Badge variant="outline" className="border-amber-500/50 px-1.5 py-0 text-[9px]">
          {lang === "pt" ? "Cluster de Laslett" : lang === "es" ? "Clúster de Laslett" : "Laslett cluster"}
        </Badge>
        {detected && sacroiliacClusterContext(lang)}
      </div>
      <p className="text-[11px] leading-relaxed text-muted-foreground">{sacroiliacClusterHint(lang)}</p>

      <div className="space-y-1.5">
        {LASLETT_CORE.map(row)}
        {showGaenslen && LASLETT_GAENSLEN.map(row)}
      </div>

      <button
        type="button"
        disabled={disabled}
        onClick={toggleGaenslen}
        className="text-left text-[11px] font-medium text-primary underline underline-offset-2 disabled:opacity-60"
      >
        {gaenslenOfferLabel(showGaenslen, lang)}
      </button>

      {reading && (
        <div className="space-y-1 rounded-md border border-border bg-background p-2" data-testid="laslett-reading">
          <p className="text-[11px] font-medium text-muted-foreground">{DONE_LABEL[lang](reading.done4)}</p>
          {laslettSentences(reading, lang, "screen").map((line) => (
            <p key={line} className="text-xs leading-relaxed text-foreground">{line}</p>
          ))}
        </div>
      )}
      <p className="text-[10px] leading-relaxed text-muted-foreground">{laslettReference(lang)}</p>
    </div>
  );
}
