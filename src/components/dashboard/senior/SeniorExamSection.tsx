import { useEffect, useRef, useState, type ReactNode } from "react";
import { ChevronDown, ChevronUp, HeartPulse, Info, PersonStanding, Play, Square } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useLanguage } from "@/contexts/LanguageContext";
import {
  ADL_ITEMS, ADL_NONE, BALANCE_HOLD_S, BALANCE_STAGES, ENV_BARRIERS, NOT_DONE_REASONS, TUG_NOTES, VULNERABILITIES,
  answersWithExam, cleanExam, toggleAdl, type ConsultReport, effectiveVulnerabilities, environmentHighlighted, examSignals, orthostaticResult,
  orthoStartsOpen, restVitalsFilled, suggestsOrthostaticBp, vulnerabilitiesAutoOpen, meemReading, restBpReading,
  type Bp, type CognitiveInstrument, type Falls, type GaitAid, type NotDoneReason, type SarcfExam, type SarcfLevel, type SeniorAnswers, type SeniorExam, type SeniorReference,
} from "@/lib/seniorModule";
import { seniorMeasures, type SeniorMeasureId } from "@/lib/seniorSynthesis";
import { KATZ_DEF, LAWTON_DEF } from "@/lib/seniorInstruments";
import { EXTRA, KATZ_ITEM_LABELS, LAWTON_ITEM_LABELS } from "@/constants/seniorExamTexts";
import { GeneralStateBlock, InstrumentBlock, MeemDomainFields, RoomNotes } from "@/components/dashboard/senior/SeniorExamExtras";
import { measureValueText } from "@/lib/seniorPresentation";
import {
  ADL_OPTIONS, BALANCE_STAGE_OPTIONS, CARD, COGNITIVE_OPTIONS, OPTIONS, ENV_OPTIONS, EXAM, FALLS_OPTIONS, GAIT_OPTIONS, NOT_DONE_OPTIONS, QUESTIONS, RECORD,
  SARCF_OPTIONS, TUG_NOTE_OPTIONS, VULNERABILITY_OPTIONS, ask, examSignalText, tri, type SeniorLang,
} from "@/constants/seniorModuleTexts";

interface Props {
  value: SeniorExam;
  /** Aceita o valor ou uma função do valor atual: mudanças automáticas nunca gravam por cima de dados carregados depois. */
  onChange: (next: SeniorExam | ((prev: SeniorExam) => SeniorExam)) => void;
  /** Respostas do link, quando houver: herdam o apoio de marcha e decidem os destaques. */
  answers?: SeniorAnswers;
  refs: SeniorReference[];
  refsFailed?: boolean;
  sex?: "female" | "male";
  age: number | null;
  /** Melhor preensão manual lida da dinamometria desta avaliação. */
  gripKgf: number | null;
  /** Sem relato do link, o bloco é só uma sugestão e começa recolhido. */
  startOpen: boolean;
  disabled?: boolean;
  /** Avaliação anterior com medidas do módulo: mostra o valor anterior ao lado de cada teste. */
  previous?: { anamnesis: any; date: string } | null;
  patientName?: string;
  /**
   * "vitals": só a pressão e os sinais vitais, no início da avaliação (repouso, antes de movimentar).
   * "functional": a bateria de mobilidade e o restante, na etapa de testes.
   * Os dois leem e gravam o mesmo objeto; sem valor, mostra tudo.
   */
  part?: "vitals" | "functional";
  /** Anos de estudo do cadastro: entram no rastreio cognitivo quando o campo da avaliação está em branco. */
  schoolingYears?: number | null;
}

const GAIT_ORDER: GaitAid[] = ["none", "cane", "walker", "furniture", "wheelchair"];
const COG_ORDER: CognitiveInstrument[] = ["meem", "moca", "other"];
const parse = (raw: string): number | null => {
  const value = parseFloat(raw.replace(",", "."));
  return raw.trim() !== "" && Number.isFinite(value) && value >= 0 ? value : null;
};
const show = (value: number | null | undefined): string => (value == null ? "" : String(value));

function NumberField({ label, value, onChange, disabled, max, step = 1, className }: {
  label: string; value: number | null | undefined; onChange: (v: number | null) => void; disabled?: boolean; max?: number; step?: number; className?: string;
}) {
  return (
    <Input
      type="number" inputMode="decimal" min={0} max={max} step={step}
      aria-label={label} value={show(value)} disabled={disabled}
      onChange={(e) => onChange(parse(e.target.value))}
      className={`h-9 ${className || "w-24"}`}
    />
  );
}

function BpField({ label, value, onChange, lang, disabled }: { label: string; value?: Bp; onChange: (bp: Bp) => void; lang: SeniorLang; disabled?: boolean }) {
  return (
    <div className="space-y-1">
      <Label className="text-xs">{label}</Label>
      <div className="flex items-center gap-1">
        <NumberField label={`${label}, ${tri(EXAM.systolic, lang)}`} value={value?.sys} onChange={(sys) => onChange({ ...value, sys })} max={300} disabled={disabled} className="w-20" />
        <span className="text-muted-foreground">/</span>
        <NumberField label={`${label}, ${tri(EXAM.diastolic, lang)}`} value={value?.dia} onChange={(dia) => onChange({ ...value, dia })} max={200} disabled={disabled} className="w-20" />
      </div>
    </div>
  );
}

/** Cronômetro simples: ao parar, entrega os segundos com uma casa decimal (ou limitado ao teto do teste). */
function Stopwatch({ onStop, lang, label, cap, disabled }: { onStop: (seconds: number) => void; lang: SeniorLang; label: string; cap?: number; disabled?: boolean }) {
  const [running, setRunning] = useState(false);
  const [elapsed, setElapsed] = useState(0);
  const startRef = useRef(0);
  const stop = (seconds: number) => {
    setRunning(false);
    onStop(Math.round((cap != null ? Math.min(cap, seconds) : seconds) * 10) / 10);
  };
  useEffect(() => {
    if (!running) return;
    const id = window.setInterval(() => {
      const seconds = (performance.now() - startRef.current) / 1000;
      setElapsed(seconds);
      if (cap != null && seconds >= cap) stop(cap);
    }, 100);
    return () => window.clearInterval(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [running]);
  return (
    <Button
      type="button" variant="outline" size="sm" disabled={disabled} className="h-9 gap-1.5 tabular-nums"
      aria-label={`${tri(running ? EXAM.stop : EXAM.start, lang)}: ${label}`}
      onClick={() => {
        if (running) stop((performance.now() - startRef.current) / 1000);
        else { startRef.current = performance.now(); setElapsed(0); setRunning(true); }
      }}
    >
      {running ? <Square className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
      {running ? `${elapsed.toFixed(1)} s` : tri(EXAM.start, lang)}
    </Button>
  );
}

function NotDone({ value, onChange, lang, label, disabled }: { value?: NotDoneReason; onChange: (v: NotDoneReason | undefined) => void; lang: SeniorLang; label: string; disabled?: boolean }) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      <label className="flex items-center gap-2 text-xs text-muted-foreground">
        <Checkbox checked={!!value} disabled={disabled} onCheckedChange={(c) => onChange(c ? "other" : undefined)} aria-label={`${tri(EXAM.notDone, lang)}: ${label}`} />
        {tri(EXAM.notDone, lang)}
      </label>
      {value && (
        <Select value={value} onValueChange={(v) => onChange(v as NotDoneReason)} disabled={disabled}>
          <SelectTrigger className="h-8 w-48 text-xs" aria-label={`${tri(EXAM.notDoneReason, lang)}: ${label}`}><SelectValue /></SelectTrigger>
          <SelectContent>
            {NOT_DONE_REASONS.map((r) => <SelectItem key={r} value={r}>{tri(NOT_DONE_OPTIONS[r], lang)}</SelectItem>)}
          </SelectContent>
        </Select>
      )}
    </div>
  );
}

const Block = ({ title, children, highlight }: { title: string; children: ReactNode; highlight?: boolean }) => (
  <section className={`space-y-3 rounded-lg border p-3 ${highlight ? "border-primary/50 bg-primary/5" : "border-border/60"}`}>
    <h4 className="text-sm font-semibold text-foreground">{title}</h4>
    {children}
  </section>
);

/**
 * Parte B do módulo 60+: sinais vitais, bateria rápida, medidas, ambiente,
 * vulnerabilidades e opcionais. Nada é obrigatório; os sinais de atenção
 * (ícone neutro) aparecem ao final, só para o profissional.
 */
export default function SeniorExamSection({ value, onChange, answers = {}, refs, refsFailed, sex, age, gripKgf, startOpen, disabled, previous, patientName = "", part, schoolingYears = null }: Props) {
  const { language } = useLanguage();
  const lang = (["pt", "en", "es"].includes(language) ? language : "pt") as SeniorLang;
  const [open, setOpen] = useState(startOpen);
  const [vulnOpen, setVulnOpen] = useState(() => vulnerabilitiesAutoOpen(answers, age) || (value.vulnerabilities || []).length > 0);
  const [optionalOpen, setOptionalOpen] = useState(() => value.gds15 != null || !!value.cognitive || !!value.katz || !!value.lawton);
  const [generalOpen, setGeneralOpen] = useState(() => !!value.general || !!value.auscultation);
  const [roomsOpen, setRoomsOpen] = useState(() => !!value.rooms && Object.keys(value.rooms).length > 0);
  // Dados carregados depois da abertura (rascunho, avaliação salva) também abrem os blocos; nunca os fecham.
  const generalFilled = !!value.general && Object.keys(value.general).length > 0 || !!value.auscultation;
  useEffect(() => { if (generalFilled) setGeneralOpen(true); }, [generalFilled]);
  const roomsFilled = !!value.rooms && Object.values(value.rooms).some((t) => !!t);
  useEffect(() => { if (roomsFilled) setRoomsOpen(true); }, [roomsFilled]);
  const [orthoOpen, setOrthoOpen] = useState(() => orthoStartsOpen(answers, value));
  // Rascunho ou relato do link carregados depois da abertura também abrem o bloco; nunca o fecham sozinhos.
  const orthoWanted = orthoStartsOpen(answers, value);
  useEffect(() => { if (orthoWanted) setOrthoOpen(true); }, [orthoWanted]);
  const set = (patch: Partial<SeniorExam>) => onChange((prev) => ({ ...(prev || {}), ...patch }));
  // Rastreio cognitivo: a escolaridade do cadastro entra uma vez, quando o campo da avaliação ainda está em branco.
  const setCog = (patch: NonNullable<SeniorExam["cognitive"]>) => onChange((prev) => {
    const current = prev?.cognitive || {};
    const next = { ...current, ...patch };
    if (next.schoolingYears == null && !("schoolingYears" in patch) && schoolingYears != null) next.schoolingYears = schoolingYears;
    return { ...(prev || {}), cognitive: next };
  });
  const meem = meemReading(cleanExam(value), refs);
  const restBp = restBpReading(value, refs);

  // O apoio de marcha informado no link entra como dispositivo do TUG, uma vez.
  const inheritedRef = useRef(false);
  useEffect(() => {
    if (inheritedRef.current || !answers.gaitAid || value.tug?.aid) return;
    inheritedRef.current = true;
    const aid = answers.gaitAid;
    // Sobre o valor atual: a avaliação salva pode chegar depois desta montagem e não pode ser apagada.
    onChange((prev) => (prev?.tug?.aid ? prev : { ...(prev || {}), tug: { ...prev?.tug, aid } }));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [answers.gaitAid]);

  const ortho = orthostaticResult(value, refs);
  const orthoSuggested = suggestsOrthostaticBp(answers);
  const signals = examSignals(value, { answers, refs, sex, gripKgf });
  // Relato somado: o que foi perguntado em consulta entra junto do que veio do link.
  const merged = answersWithExam(answers, value);
  const vulnerabilities = effectiveVulnerabilities(value, merged);
  const hasMeasures = Object.keys(cleanExam(value)).length > 0 || gripKgf != null;
  const toggle = <T extends string>(list: T[] | undefined, item: T): T[] =>
    (list || []).includes(item) ? (list || []).filter((i) => i !== item) : [...(list || []), item];

  // Antes e depois: valor da avaliação anterior ao lado do teste de hoje.
  const before = previous ? seniorMeasures(previous.anamnesis, { refs, sex }) : [];
  const beforeDate = previous?.date ? new Date(previous.date).toLocaleDateString(lang === "pt" ? "pt-BR" : lang) : "";
  const Before = ({ id }: { id: SeniorMeasureId }) => {
    const m = before.find((x) => x.id === id);
    if (!m || m.value == null) return null;
    return <p data-testid={`senior-previous-${id}`} className="text-[11px] text-muted-foreground">{tri(RECORD.previousShort, lang).replace("{d}", beforeDate).replace("{v}", measureValueText(id, m.value, lang))}</p>;
  };
  // SARC-F em consulta: só quando esta avaliação não traz o relato do link (reavaliação ou paciente sem link 60+).
  const sarcfInConsult = !answers.sarcfStrength;
  const setSarcf = (patch: Partial<SarcfExam>) => set({ sarcf: { ...value.sarcf, ...patch } });
  const firstName = patientName.trim().split(/\s+/)[0] || "";
  const sarcfRows: Array<{ key: "strength" | "assist" | "rise" | "climb"; q: "sarcfStrength" | "sarcfAssist" | "sarcfRise" | "sarcfClimb" }> = [
    { key: "strength", q: "sarcfStrength" }, { key: "assist", q: "sarcfAssist" }, { key: "rise", q: "sarcfRise" }, { key: "climb", q: "sarcfClimb" },
  ];

  // Autonomia, sentidos e alimentação: só as perguntas que o link não trouxe, para nunca perguntar duas vezes.
  const consultChoices = ([
    { key: "vision", order: ["yes", "no"] },
    { key: "hearing", order: ["yes", "no"] },
    { key: "weightLoss", order: ["yes", "no", "unknown"] },
    { key: "appetite", order: ["yes", "no"] },
  ] as Array<{ key: "vision" | "hearing" | "weightLoss" | "appetite"; order: Array<"yes" | "no" | "unknown"> }>).filter(({ key }) => !answers[key]);
  const askAdl = !(answers.adlHelp || []).length;
  const consultShown = askAdl || consultChoices.length > 0;
  const setConsult = (patch: Partial<ConsultReport>) => set({ consult: { ...value.consult, ...patch } });
  const consultBlock = consultShown && (
    <section data-testid="senior-consult" className="space-y-3 rounded-lg border border-border/60 p-3">
      <div>
        <h4 className="text-sm font-semibold text-foreground">{tri(EXAM.consult, lang)}</h4>
        <p className="text-[11px] text-muted-foreground">{tri(EXAM.consultHint, lang)}</p>
      </div>
      {askAdl && (
        <fieldset className="space-y-1.5">
          <legend className="text-xs leading-snug text-foreground">{ask(QUESTIONS.adlHelp, lang, firstName)}</legend>
          <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
            {[...ADL_ITEMS, ADL_NONE].map((item) => (
              <label key={item} className="flex items-start gap-2 text-xs">
                <Checkbox className="mt-0.5" checked={(value.consult?.adlHelp || []).includes(item)} disabled={disabled} onCheckedChange={() => setConsult({ adlHelp: toggleAdl(value.consult?.adlHelp, item) })} />
                {tri(ADL_OPTIONS[item as keyof typeof ADL_OPTIONS], lang)}
              </label>
            ))}
          </div>
        </fieldset>
      )}
      {consultChoices.length > 0 && (
        <div className="grid gap-2 sm:grid-cols-2">
          {consultChoices.map(({ key, order }) => (
            <div key={key} className="space-y-1">
              <Label className="text-xs leading-snug">{ask(QUESTIONS[key], lang, firstName)}</Label>
              <Select value={value.consult?.[key] || ""} onValueChange={(v) => setConsult({ [key]: v } as Partial<ConsultReport>)} disabled={disabled}>
                <SelectTrigger className="h-9 text-xs" aria-label={ask(QUESTIONS[key], lang, firstName)}><SelectValue placeholder="—" /></SelectTrigger>
                <SelectContent>
                  {order.map((o) => <SelectItem key={o} value={o}>{tri(OPTIONS[o], lang)}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
          ))}
        </div>
      )}
    </section>
  );

  const vitalsRow = (
            <div className="flex flex-wrap items-end gap-3">
              <BpField label={tri(EXAM.restBp, lang)} value={value.restBp} onChange={(restBp) => set({ restBp })} lang={lang} disabled={disabled} />
              <div className="space-y-1"><Label className="text-xs">{tri(EXAM.hr, lang)}</Label><NumberField label={tri(EXAM.hr, lang)} value={value.hr} onChange={(hr) => set({ hr })} max={250} disabled={disabled} className="w-20" /></div>
              <div className="space-y-1"><Label className="text-xs">{tri(EXTRA.rr, lang)}</Label><NumberField label={tri(EXTRA.rr, lang)} value={value.rr} onChange={(rr) => set({ rr })} max={80} disabled={disabled} className="w-20" /></div>
              <div className="space-y-1"><Label className="text-xs">{tri(EXAM.spo2, lang)}</Label><NumberField label={tri(EXAM.spo2, lang)} value={value.spo2} onChange={(spo2) => set({ spo2 })} max={100} disabled={disabled} className="w-20" /></div>
              {restBp && (
                <p data-testid="senior-rest-bp-reading" className="basis-full text-[11px] text-muted-foreground">
                  {restBp === "within" ? tri(EXTRA.bpWithin, lang) : tri(EXTRA.bpOutside, lang).replace("{v}", `${value.restBp?.sys}/${value.restBp?.dia}`)}
                </p>
              )}
            </div>
  );
  const generalBody = (
    <GeneralStateBlock value={value.general} onChange={(general) => set({ general })} auscultation={value.auscultation} onAuscultation={(auscultation) => set({ auscultation })} sex={sex} lang={lang} disabled={disabled} />
  );
  const orthoSignal = signals.find((signal) => signal.id === "ortho");
  const orthoBody = (
    <>
            {orthoSuggested && <p className="text-xs font-medium text-foreground">{tri(CARD.orthoHint, lang)}</p>}
            <div className="flex flex-wrap items-end gap-3">
              <BpField label={tri(EXAM.lyingBp, lang)} value={value.lyingBp} onChange={(lyingBp) => set({ lyingBp })} lang={lang} disabled={disabled} />
              <BpField label={tri(EXAM.standing1Bp, lang)} value={value.standing1Bp} onChange={(standing1Bp) => set({ standing1Bp })} lang={lang} disabled={disabled} />
              <BpField label={tri(EXAM.standing3Bp, lang)} value={value.standing3Bp} onChange={(standing3Bp) => set({ standing3Bp })} lang={lang} disabled={disabled} />
            </div>
            <label className="flex items-center gap-2 text-xs">
              <Checkbox checked={!!value.orthoSymptoms} disabled={disabled} onCheckedChange={(c) => set({ orthoSymptoms: !!c })} />
              {tri(EXAM.orthoSymptoms, lang)}
            </label>
            {ortho.measured && !ortho.positive && <p className="text-xs text-muted-foreground">{tri(EXAM.orthoNegative, lang)}</p>}
      {orthoSignal && (
        <p data-testid="senior-ortho-signal" className="flex items-start gap-1.5 text-xs text-foreground">
          <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-muted-foreground" aria-hidden />
          <span>{examSignalText(orthoSignal, lang)}</span>
        </p>
      )}
    </>
  );
  const bpText = (bp?: Bp) => (bp?.sys != null || bp?.dia != null ? `${bp?.sys ?? "—"}/${bp?.dia ?? "—"}` : "");
  const vitalsSummary = restVitalsFilled(value)
    ? [bpText(value.restBp) && `PA ${bpText(value.restBp)}`, value.hr != null && `FC ${value.hr}`, value.rr != null && `FR ${value.rr}`, value.spo2 != null && `SpO₂ ${value.spo2}%`].filter(Boolean).join(" · ")
    : "";

  if (part === "vitals") {
    return (
      <div data-testid="senior-vitals" id="senior-vitals" className="space-y-3 rounded-xl border border-primary/30 p-3">
        <div className="flex items-start gap-2">
          <HeartPulse className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
          <div className="min-w-0">
            <h4 className="text-sm font-semibold text-foreground">{tri(EXAM.vitalsStart, lang)}</h4>
            <p className="text-[11px] text-muted-foreground">{tri(EXAM.vitalsStartHint, lang)}</p>
          </div>
        </div>
        {vitalsRow}
        <section className={`rounded-lg border ${orthoSuggested ? "border-primary/50 bg-primary/5" : "border-border/60"}`}>
          <button type="button" data-testid="senior-ortho-toggle" onClick={() => setOrthoOpen(!orthoOpen)} aria-expanded={orthoOpen}
            className="flex w-full items-center justify-between gap-2 p-3 text-left text-sm font-semibold text-foreground">
            {tri(EXAM.ortho, lang)}
            {orthoOpen ? <ChevronUp className="h-4 w-4 text-muted-foreground" /> : <ChevronDown className="h-4 w-4 text-muted-foreground" />}
          </button>
          {orthoOpen && <div className="space-y-3 px-3 pb-3">{orthoBody}</div>}
        </section>
        <section className="rounded-lg border border-border/60">
          <button type="button" data-testid="senior-general-toggle" onClick={() => setGeneralOpen(!generalOpen)} aria-expanded={generalOpen}
            className="flex w-full items-center justify-between gap-2 p-3 text-left text-sm font-semibold text-foreground">
            {tri(EXTRA.general, lang)}
            {generalOpen ? <ChevronUp className="h-4 w-4 text-muted-foreground" /> : <ChevronDown className="h-4 w-4 text-muted-foreground" />}
          </button>
          {generalOpen && <div className="px-3 pb-3">{generalBody}</div>}
        </section>
        {consultBlock}
      </div>
    );
  }

  return (
    <div data-testid="senior-exam" id="senior-exam" className="rounded-xl border border-primary/30">
      <button type="button" onClick={() => setOpen(!open)} aria-expanded={open} className="flex w-full items-center gap-2 px-3 py-2.5 text-left">
        <PersonStanding className="h-4 w-4 shrink-0 text-primary" />
        <span className="min-w-0 flex-1">
          <span className="block text-sm font-semibold text-foreground">{tri(EXAM.title, lang)}</span>
          {!open && <span className="block text-[11px] text-muted-foreground">{tri(startOpen ? EXAM.intro : EXAM.suggested, lang)}</span>}
        </span>
        <span className="text-xs text-primary">{tri(open ? EXAM.close : EXAM.open, lang)}</span>
        {open ? <ChevronUp className="h-4 w-4 text-muted-foreground" /> : <ChevronDown className="h-4 w-4 text-muted-foreground" />}
      </button>
      {open && (
        <div className="space-y-3 px-3 pb-3">
          <p className="text-xs text-muted-foreground">{tri(EXAM.intro, lang)}</p>
          {refsFailed && <p className="text-xs text-muted-foreground">{tri(EXAM.refsLoadError, lang)}</p>}

          {part !== "functional" ? (
            <>
              <Block title={tri(EXAM.vitals, lang)}>{vitalsRow}</Block>
              <Block title={tri(EXAM.ortho, lang)} highlight={orthoSuggested}>{orthoBody}</Block>
              <Block title={tri(EXTRA.general, lang)}>{generalBody}</Block>
            </>
          ) : (
            <p data-testid="senior-vitals-moved" className="text-xs text-muted-foreground">
              {tri(EXAM.vitalsMoved, lang)}{vitalsSummary && ` ${tri(EXAM.vitalsRecorded, lang).replace("{v}", vitalsSummary)}`}
            </p>
          )}

          <Block title={tri(EXAM.battery, lang)}>
            <div className="space-y-2">
              <Label className="text-xs">{tri(EXAM.tug, lang)}</Label>
              {!value.tug?.notDone && (
                <>
                  <div className="flex flex-wrap items-center gap-2">
                    <Stopwatch label="TUG" lang={lang} disabled={disabled} onStop={(seconds) => set({ tug: { ...value.tug, seconds } })} />
                    <NumberField label={`TUG, ${tri(EXAM.seconds, lang)}`} value={value.tug?.seconds} step={0.1} onChange={(seconds) => set({ tug: { ...value.tug, seconds } })} disabled={disabled} />
                    <span className="text-xs text-muted-foreground">{tri(EXAM.seconds, lang)}</span>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-xs text-muted-foreground">{tri(EXAM.tugAid, lang)}</span>
                    <Select value={value.tug?.aid || ""} onValueChange={(aid) => set({ tug: { ...value.tug, aid: aid as GaitAid } })} disabled={disabled}>
                      <SelectTrigger className="h-8 w-56 text-xs" aria-label={tri(EXAM.tugAid, lang)}><SelectValue placeholder="—" /></SelectTrigger>
                      <SelectContent>{GAIT_ORDER.map((g) => <SelectItem key={g} value={g}>{tri(GAIT_OPTIONS[g], lang)}</SelectItem>)}</SelectContent>
                    </Select>
                  </div>
                  <div className="flex flex-wrap gap-x-4 gap-y-1.5">
                    {TUG_NOTES.map((note) => (
                      <label key={note} className="flex items-center gap-2 text-xs">
                        <Checkbox checked={(value.tug?.notes || []).includes(note)} disabled={disabled} onCheckedChange={() => set({ tug: { ...value.tug, notes: toggle(value.tug?.notes, note) } })} />
                        {tri(TUG_NOTE_OPTIONS[note], lang)}
                      </label>
                    ))}
                  </div>
                </>
              )}
              <Before id="tug" />
              <NotDone label="TUG" lang={lang} disabled={disabled} value={value.tug?.notDone} onChange={(notDone) => set({ tug: { ...value.tug, notDone } })} />
            </div>

            <div className="space-y-2 border-t border-border/60 pt-3">
              <Label className="text-xs">{tri(EXAM.sts5, lang)}</Label>
              {!value.sts5?.notDone && (
                <>
                  <div className="flex flex-wrap items-center gap-2">
                    <Stopwatch label={tri(EXAM.sts5, lang)} lang={lang} disabled={disabled} onStop={(seconds) => set({ sts5: { ...value.sts5, seconds } })} />
                    <NumberField label={`${tri(EXAM.sts5, lang)}, ${tri(EXAM.seconds, lang)}`} value={value.sts5?.seconds} step={0.1} onChange={(seconds) => set({ sts5: { ...value.sts5, seconds } })} disabled={disabled} />
                    <span className="text-xs text-muted-foreground">{tri(EXAM.seconds, lang)}</span>
                  </div>
                  <label className="flex items-center gap-2 text-xs">
                    <Checkbox checked={!!value.sts5?.usedArms} disabled={disabled} onCheckedChange={(c) => set({ sts5: { ...value.sts5, usedArms: !!c } })} />
                    {tri(EXAM.usedArms, lang)}
                  </label>
                </>
              )}
              <Before id="sts5" />
              <NotDone label={tri(EXAM.sts5, lang)} lang={lang} disabled={disabled} value={value.sts5?.notDone} onChange={(notDone) => set({ sts5: { ...value.sts5, notDone } })} />
            </div>

            <div className="space-y-2 border-t border-border/60 pt-3">
              <Label className="text-xs">{tri(EXAM.balance, lang)}</Label>
              {!value.balance?.notDone && (
                <ol className="space-y-2">
                  {BALANCE_STAGES.map((stage, index) => {
                    const label = tri(BALANCE_STAGE_OPTIONS[stage], lang);
                    return (
                      <li key={stage} className="flex flex-wrap items-center gap-2">
                        <span className="min-w-0 flex-1 basis-40 text-xs text-foreground">{index + 1}. {label}</span>
                        <Stopwatch label={label} lang={lang} cap={BALANCE_HOLD_S} disabled={disabled} onStop={(seconds) => set({ balance: { ...value.balance, [stage]: seconds } })} />
                        <NumberField label={`${label}, ${tri(EXAM.seconds, lang)}`} value={value.balance?.[stage]} max={BALANCE_HOLD_S} step={0.5} disabled={disabled} className="w-20"
                          onChange={(seconds) => set({ balance: { ...value.balance, [stage]: seconds == null ? null : Math.min(BALANCE_HOLD_S, seconds) } })} />
                      </li>
                    );
                  })}
                </ol>
              )}
              {!value.balance?.notDone && <p className="text-[11px] text-muted-foreground">{tri(EXAM.balanceHint, lang)}</p>}
              <Before id="balance" />
              <NotDone label={tri(EXAM.balance, lang)} lang={lang} disabled={disabled} value={value.balance?.notDone} onChange={(notDone) => set({ balance: { ...value.balance, notDone } })} />
            </div>
          </Block>

          <Block title={tri(EXAM.measures, lang)}>
            <p className="text-xs text-muted-foreground">
              {gripKgf != null ? tri(EXAM.gripFromTable, lang).replace("{v}", String(gripKgf).replace(".", lang === "en" ? "." : ",")) : tri(EXAM.gripMissing, lang)}
            </p>
            <div className="flex flex-wrap items-end gap-3">
              <div className="space-y-1">
                <Label className="text-xs">{tri(EXAM.calf, lang)}</Label>
                <NumberField label={tri(EXAM.calf, lang)} value={value.calf?.cm} step={0.5} max={80} onChange={(cm) => set({ calf: { ...value.calf, cm } })} disabled={disabled} />
              </div>
              <div className="flex items-center gap-1" role="group" aria-label={tri(EXAM.calfSide, lang)}>
                <span className="mr-1 text-xs text-muted-foreground">{tri(EXAM.calfSide, lang)}</span>
                {(["right", "left"] as const).map((side) => (
                  <Button key={side} type="button" size="sm" disabled={disabled} variant={value.calf?.side === side ? "default" : "outline"} className="h-9 w-9 p-0"
                    aria-pressed={value.calf?.side === side} onClick={() => set({ calf: { ...value.calf, side } })}>
                    {tri(EXAM[side], lang)}
                  </Button>
                ))}
              </div>
            </div>
            <Before id="grip" />
            {!sex && <p className="text-[11px] text-muted-foreground">{tri(EXAM.sexUnknown, lang)}</p>}
          </Block>

          {sarcfInConsult && (
            <Block title={tri(RECORD.sarcfConsult, lang)}>
              <p className="text-xs text-muted-foreground">{tri(RECORD.sarcfConsultHint, lang)}</p>
              <div className="grid gap-2 sm:grid-cols-2">
                {sarcfRows.map(({ key, q }) => (
                  <div key={key} className="space-y-1">
                    <Label className="text-xs leading-snug">{ask(QUESTIONS[q], lang, firstName)}</Label>
                    <Select value={value.sarcf?.[key] || ""} onValueChange={(v) => setSarcf({ [key]: v as SarcfLevel })} disabled={disabled}>
                      <SelectTrigger className="h-9 text-xs" aria-label={ask(QUESTIONS[q], lang, firstName)}><SelectValue placeholder="—" /></SelectTrigger>
                      <SelectContent>
                        {(["none", "some", "a_lot"] as SarcfLevel[]).map((level) => <SelectItem key={level} value={level}>{tri(SARCF_OPTIONS[q][level], lang)}</SelectItem>)}
                      </SelectContent>
                    </Select>
                  </div>
                ))}
                <div className="space-y-1">
                  <Label className="text-xs leading-snug">{ask(QUESTIONS.falls12m, lang, firstName)}</Label>
                  <Select value={value.sarcf?.falls || ""} onValueChange={(v) => setSarcf({ falls: v as Falls })} disabled={disabled}>
                    <SelectTrigger className="h-9 text-xs" aria-label={ask(QUESTIONS.falls12m, lang, firstName)}><SelectValue placeholder="—" /></SelectTrigger>
                    <SelectContent>
                      {(["none", "1_3", "4_plus"] as Falls[]).map((f) => <SelectItem key={f} value={f}>{tri(FALLS_OPTIONS[f], lang)}</SelectItem>)}
                    </SelectContent>
                  </Select>
                </div>
              </div>
              <Before id="sarcf" />
            </Block>
          )}

          {part !== "functional" && consultBlock}

          <Block title={tri(EXAM.environment, lang)} highlight={environmentHighlighted(answers, refs)}>
            {environmentHighlighted(answers, refs) && <p className="text-xs font-medium text-foreground">{tri(EXAM.environmentHighlight, lang)}</p>}
            <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
              {ENV_BARRIERS.map((barrier) => (
                <label key={barrier} className="flex items-start gap-2 text-xs">
                  <Checkbox className="mt-0.5" checked={(value.environment || []).includes(barrier)} disabled={disabled} onCheckedChange={() => set({ environment: toggle(value.environment, barrier) })} />
                  {tri(ENV_OPTIONS[barrier], lang)}
                </label>
              ))}
            </div>
            <button type="button" data-testid="senior-rooms-toggle" onClick={() => setRoomsOpen(!roomsOpen)} aria-expanded={roomsOpen} className="flex items-center gap-1 text-xs font-medium text-primary">
              {tri(EXTRA.rooms, lang)}
              {roomsOpen ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
            </button>
            {roomsOpen && <RoomNotes value={value.rooms} onChange={(rooms) => set({ rooms })} lang={lang} disabled={disabled} />}
          </Block>

          <section className="rounded-lg border border-border/60">
            <button type="button" onClick={() => setVulnOpen(!vulnOpen)} aria-expanded={vulnOpen} className="flex w-full items-center justify-between gap-2 p-3 text-left text-sm font-semibold text-foreground">
              {tri(EXAM.vulnerabilities, lang)}
              {vulnOpen ? <ChevronUp className="h-4 w-4 text-muted-foreground" /> : <ChevronDown className="h-4 w-4 text-muted-foreground" />}
            </button>
            {vulnOpen && (
              <div className="space-y-1.5 px-3 pb-3">
                {VULNERABILITIES.map((item) => {
                  const inherited = item === "weight_loss" && merged.weightLoss === "yes";
                  return (
                    <label key={item} className="flex items-start gap-2 text-xs">
                      <Checkbox className="mt-0.5" checked={vulnerabilities.includes(item)} disabled={disabled || inherited} onCheckedChange={() => set({ vulnerabilities: toggle(value.vulnerabilities, item) })} />
                      <span>{tri(VULNERABILITY_OPTIONS[item], lang)}{inherited && <span className="text-muted-foreground"> ({tri(answers.weightLoss === "yes" ? EXAM.fromLink : EXAM.fromConsult, lang)})</span>}</span>
                    </label>
                  );
                })}
                <p className="pt-1 text-[11px] text-muted-foreground">{tri(EXAM.vulnerabilityNote, lang)}</p>
              </div>
            )}
          </section>

          <section className="rounded-lg border border-border/60">
            <button type="button" onClick={() => setOptionalOpen(!optionalOpen)} aria-expanded={optionalOpen} className="flex w-full items-center justify-between gap-2 p-3 text-left text-sm font-semibold text-foreground">
              {tri(EXAM.optional, lang)}
              {optionalOpen ? <ChevronUp className="h-4 w-4 text-muted-foreground" /> : <ChevronDown className="h-4 w-4 text-muted-foreground" />}
            </button>
            {optionalOpen && (
              <div className="space-y-3 px-3 pb-3">
                <div className="space-y-1">
                  <Label className="text-xs">{tri(EXAM.gds15, lang)}</Label>
                  <NumberField label={tri(EXAM.gds15, lang)} value={value.gds15} max={15} onChange={(gds15) => set({ gds15: gds15 == null ? null : Math.min(15, Math.round(gds15)) })} disabled={disabled} className="w-20" />
                </div>
                <div className="space-y-1">
                  <Label className="text-xs">{tri(EXAM.cognitive, lang)}</Label>
                  <div className="flex flex-wrap items-end gap-2">
                    <Select value={value.cognitive?.instrument || ""} onValueChange={(instrument) => setCog({ instrument: instrument as CognitiveInstrument })} disabled={disabled}>
                      <SelectTrigger className="h-9 w-32 text-xs" aria-label={tri(EXAM.cogInstrument, lang)}><SelectValue placeholder={tri(EXAM.cogInstrument, lang)} /></SelectTrigger>
                      <SelectContent>{COG_ORDER.map((c) => <SelectItem key={c} value={c}>{tri(COGNITIVE_OPTIONS[c], lang)}</SelectItem>)}</SelectContent>
                    </Select>
                    <div className="space-y-1"><span className="block text-[11px] text-muted-foreground">{tri(EXAM.cogScore, lang)}</span><NumberField label={`${tri(EXAM.cognitive, lang)}: ${tri(EXAM.cogScore, lang)}`} value={value.cognitive?.score} max={30} onChange={(score) => setCog({ score })} disabled={disabled} className="w-20" /></div>
                    <div className="space-y-1"><span className="block text-[11px] text-muted-foreground">{tri(EXAM.schooling, lang)}</span><NumberField label={tri(EXAM.schooling, lang)} value={value.cognitive?.schoolingYears} max={30} onChange={(years) => setCog({ schoolingYears: years })} disabled={disabled} className="w-20" /></div>
                  </div>
                </div>
                {value.cognitive?.instrument === "meem" && (
                  <>
                    <MeemDomainFields value={value.cognitive?.domains} lang={lang} disabled={disabled}
                      onChange={(domains) => setCog({ instrument: "meem", domains })} />
                    {meem && (
                      <p data-testid="senior-meem-reading" className="text-xs text-muted-foreground">
                        {meem.cut == null
                          ? tri(EXTRA.meemNoSchooling, lang)
                          : `${tri(meem.attention ? EXTRA.meemBelow : EXTRA.meemWithin, lang)} (${tri(EXTRA.meemCut, lang).replace("{r}", String(meem.cut).replace(".", lang === "en" ? "." : ","))})`}
                      </p>
                    )}
                  </>
                )}
                <p className="text-[11px] text-muted-foreground">{tri(EXAM.scoreOnly, lang)}</p>
                <div className="space-y-4 border-t border-border/60 pt-3">
                  <InstrumentBlock def={KATZ_DEF} title={tri(EXTRA.katz, lang)} itemLabels={KATZ_ITEM_LABELS} bandKey="katz" value={value.katz} onChange={(katz) => set({ katz })} lang={lang} disabled={disabled} />
                  <InstrumentBlock def={LAWTON_DEF} title={tri(EXTRA.lawton, lang)} itemLabels={LAWTON_ITEM_LABELS} bandKey="lawton" value={value.lawton} onChange={(lawton) => set({ lawton })} lang={lang} disabled={disabled} />
                </div>
              </div>
            )}
          </section>

          {hasMeasures && (
            <section data-testid="senior-exam-signals" className="space-y-1.5 rounded-lg bg-muted/40 p-3">
              <h4 className="text-xs font-semibold text-foreground">{tri(EXAM.signals, lang)}</h4>
              {signals.length === 0 ? (
                <p className="text-xs text-muted-foreground">{tri(EXAM.noExamSignals, lang)}</p>
              ) : (
                <ul className="space-y-1">
                  {signals.map((signal, i) => (
                    <li key={`${signal.id}-${i}`} className="flex items-start gap-1.5 text-xs text-foreground">
                      <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-muted-foreground" aria-hidden />
                      <span>{examSignalText(signal, lang, value.environment || [])}</span>
                    </li>
                  ))}
                </ul>
              )}
              <p className="pt-1 text-[11px] text-muted-foreground">{tri(CARD.footer, lang)}</p>
            </section>
          )}
        </div>
      )}
    </div>
  );
}
