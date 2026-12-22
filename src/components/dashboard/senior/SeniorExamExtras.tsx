import { Info } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Textarea } from "@/components/ui/textarea";
import {
  GENERAL_CHOICES, GENERAL_FLAGS, MEEM_DOMAINS, ROOM_IDS, ROOM_NOTE_MAX, instrumentScore, meemTotal,
  type GeneralChoiceId, type GeneralState, type InstrumentAnswers, type InstrumentDef, type MeemDomains, type RoomId,
} from "@/lib/seniorInstruments";
import {
  BAND_LABELS, EXTRA, GENERAL_INFO, LEVEL_LABELS, MEEM_DOMAIN_LABELS, ROOM_LABELS,
  generalChoiceLabel, generalFlagLabel, generalStateSentence,
} from "@/constants/seniorExamTexts";
import { tri, type SeniorLang } from "@/constants/seniorModuleTexts";

type Sex = "female" | "male" | undefined;
const chip = (on: boolean) =>
  `h-8 rounded-full border px-3 text-xs transition-colors ${on ? "border-primary bg-primary text-primary-foreground" : "border-border bg-background text-foreground hover:bg-muted"}`;

function About({ text, label }: { text: string; label: string }) {
  return (
    <Popover>
      <PopoverTrigger asChild>
        <button type="button" aria-label={label} className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-muted-foreground hover:text-foreground">
          <Info className="h-3.5 w-3.5" aria-hidden />
        </button>
      </PopoverTrigger>
      <PopoverContent className="w-64 p-3 text-xs leading-relaxed">{text}</PopoverContent>
    </Popover>
  );
}

/** Estado geral por cards de toque: nada vem marcado e só o que for marcado vira frase no relatório. */
export function GeneralStateBlock({ value, onChange, auscultation, onAuscultation, sex, lang, disabled }: {
  value: GeneralState | undefined; onChange: (next: GeneralState) => void;
  auscultation: string | undefined; onAuscultation: (text: string) => void;
  sex: Sex; lang: SeniorLang; disabled?: boolean;
}) {
  const g = value || {};
  const sentence = generalStateSentence(g, sex, lang);
  const about = (id: keyof typeof GENERAL_INFO, name: string) => <About text={tri(GENERAL_INFO[id], lang)} label={`${tri(EXTRA.about, lang)}: ${name}`} />;
  return (
    <div data-testid="senior-general-state" className="space-y-2.5">
      <p className="text-[11px] text-muted-foreground">{tri(EXTRA.generalHint, lang)}</p>
      <div className="flex flex-wrap gap-x-1 gap-y-2">
        {GENERAL_FLAGS.map((flag) => {
          const label = generalFlagLabel(flag, sex, lang);
          return (
            <span key={flag} className="inline-flex items-center">
              <button type="button" disabled={disabled} aria-pressed={!!g[flag]} className={chip(!!g[flag])} onClick={() => onChange({ ...g, [flag]: !g[flag] })}>{label}</button>
              {about(flag, label)}
            </span>
          );
        })}
      </div>
      {(Object.keys(GENERAL_CHOICES) as GeneralChoiceId[]).map((key) => (
        <div key={key} className="flex flex-wrap items-center gap-x-1 gap-y-2" role="group">
          {GENERAL_CHOICES[key].map((option) => {
            const on = g[key] === option;
            // Tocar de novo na opção marcada desmarca: sem resposta fica em branco.
            return (
              <button key={option} type="button" disabled={disabled} aria-pressed={on} className={chip(on)}
                onClick={() => onChange({ ...g, [key]: on ? undefined : option } as GeneralState)}>
                {generalChoiceLabel(key, option, sex, lang)}
              </button>
            );
          })}
          {about(key, generalChoiceLabel(key, GENERAL_CHOICES[key][0], sex, lang))}
        </div>
      ))}
      {sentence && (
        <p data-testid="senior-general-sentence" className="rounded-md bg-muted/50 px-2.5 py-2 text-xs leading-relaxed text-foreground">
          <span className="text-muted-foreground">{tri(EXTRA.generalPreview, lang)} </span>{sentence}
        </p>
      )}
      <div className="space-y-1">
        <Label className="text-xs">{tri(EXTRA.auscultation, lang)}</Label>
        <Textarea rows={2} maxLength={600} disabled={disabled} value={auscultation || ""} placeholder={tri(EXTRA.auscultationPlaceholder, lang)}
          aria-label={tri(EXTRA.auscultation, lang)} onChange={(e) => onAuscultation(e.target.value)} className="text-sm" />
      </div>
    </div>
  );
}

/** Texto livre e curto por cômodo, ao lado do checklist de barreiras. */
export function RoomNotes({ value, onChange, lang, disabled }: {
  value: Partial<Record<RoomId, string>> | undefined; onChange: (next: Partial<Record<RoomId, string>>) => void; lang: SeniorLang; disabled?: boolean;
}) {
  return (
    <div data-testid="senior-rooms" className="space-y-2">
      <p className="text-[11px] text-muted-foreground">{tri(EXTRA.roomsHint, lang)}</p>
      <div className="grid gap-2 sm:grid-cols-2">
        {ROOM_IDS.map((id) => (
          <div key={id} className="space-y-1">
            <Label className="text-xs">{tri(ROOM_LABELS[id], lang)}</Label>
            <Textarea rows={2} maxLength={ROOM_NOTE_MAX} disabled={disabled} value={value?.[id] || ""} aria-label={tri(ROOM_LABELS[id], lang)}
              onChange={(e) => onChange({ ...(value || {}), [id]: e.target.value })} className="text-sm" />
          </div>
        ))}
      </div>
    </div>
  );
}

/** Instrumento por itens: a soma só aparece com todos respondidos; nenhum item vem marcado. */
export function InstrumentBlock({ def, title, itemLabels, bandKey, value, onChange, lang, disabled }: {
  def: InstrumentDef; title: string; itemLabels: Record<string, Record<SeniorLang, string>>; bandKey: "katz" | "lawton";
  value: InstrumentAnswers | undefined; onChange: (next: InstrumentAnswers) => void; lang: SeniorLang; disabled?: boolean;
}) {
  const answers = value || {};
  const result = instrumentScore(def, answers);
  const fill = (text: string, values: Record<string, string | number>) => Object.entries(values).reduce((out, [k, v]) => out.replace(`{${k}}`, String(v)), text);
  return (
    <div data-testid={`senior-${def.id}`} className="space-y-2">
      <div className="flex items-center justify-between gap-2">
        <Label className="text-xs">{title}</Label>
        {result.answered > 0 && (
          <Button type="button" variant="ghost" size="sm" disabled={disabled} className="h-7 px-2 text-[11px] text-muted-foreground" onClick={() => onChange({})}>{tri(EXTRA.clear, lang)}</Button>
        )}
      </div>
      <ul className="space-y-1.5">
        {def.items.map((item) => {
          const label = item.label || (itemLabels[item.id] ? tri(itemLabels[item.id], lang) : item.id);
          return (
            <li key={item.id} className="flex flex-wrap items-center gap-x-2 gap-y-1">
              <span className="min-w-0 flex-1 basis-40 text-xs text-foreground">{label}</span>
              <span className="flex flex-wrap gap-1" role="group" aria-label={label}>
                {item.levels.map((level) => {
                  const on = answers[item.id] === level.value;
                  return (
                    <button key={level.value} type="button" disabled={disabled} aria-pressed={on} className={chip(on)}
                      onClick={() => {
                        const next = { ...answers };
                        if (on) delete next[item.id]; else next[item.id] = level.value;
                        onChange(next);
                      }}>
                      {level.label || (LEVEL_LABELS[level.value] ? tri(LEVEL_LABELS[level.value], lang) : level.value)}
                    </button>
                  );
                })}
              </span>
            </li>
          );
        })}
      </ul>
      {result.total != null ? (
        <p data-testid={`senior-${def.id}-total`} className="text-xs font-medium text-foreground">
          {fill(tri(EXTRA.total, lang), { v: result.total, m: result.max })}
          {result.band && BAND_LABELS[bandKey][result.band] && <span className="font-normal text-muted-foreground"> · {tri(BAND_LABELS[bandKey][result.band], lang)}</span>}
        </p>
      ) : result.answered > 0 ? (
        <p className="text-[11px] text-muted-foreground">{fill(tri(EXTRA.partial, lang), { a: result.answered, n: result.items })}</p>
      ) : null}
    </div>
  );
}

/** MEEM: só a pontuação de cada domínio. O texto das perguntas não existe no app. */
export function MeemDomainFields({ value, onChange, lang, disabled }: {
  value: MeemDomains | undefined; onChange: (next: MeemDomains) => void; lang: SeniorLang; disabled?: boolean;
}) {
  const domains = value || {};
  const { total } = meemTotal(domains);
  return (
    <div data-testid="senior-meem-domains" className="space-y-2">
      <p className="text-[11px] text-muted-foreground">{tri(EXTRA.meemHint, lang)}</p>
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        {MEEM_DOMAINS.map((d) => {
          const label = `${tri(MEEM_DOMAIN_LABELS[d.id], lang)} (0–${d.max})`;
          const current = domains[d.id];
          return (
            <div key={d.id} className="space-y-1">
              <span className="block text-[11px] leading-tight text-muted-foreground">{label}</span>
              <Input type="number" inputMode="numeric" min={0} max={d.max} step={1} disabled={disabled} aria-label={label} className="h-9 w-20"
                value={current == null ? "" : String(current)}
                onChange={(e) => {
                  const n = parseInt(e.target.value, 10);
                  onChange({ ...domains, [d.id]: e.target.value.trim() === "" || !Number.isFinite(n) || n < 0 ? null : Math.min(d.max, n) });
                }} />
            </div>
          );
        })}
      </div>
      {total != null && <p data-testid="senior-meem-total" className="text-xs font-medium text-foreground">{tri(EXTRA.meemTotal, lang).replace("{v}", String(total))}</p>}
    </div>
  );
}
