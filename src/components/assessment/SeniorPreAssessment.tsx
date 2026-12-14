import { useState } from "react";
import { motion } from "framer-motion";
import { ArrowLeft, ChevronRight, Loader2, PhoneCall, Users } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useLanguage } from "@/contexts/LanguageContext";
import PainMap from "./PainMap";
import { getAllRegions } from "./painMapData";
import {
  ADL_ITEMS, ADL_NONE, SENIOR_SECTIONS, SENIOR_URGENT_KEYS, isThirdParty, respondentComplete, sectionComplete, subjectName, toggleAdl,
  type SeniorAnswers, type SeniorSection,
} from "@/lib/seniorModule";
import {
  ADDON, ADL_OPTIONS, FALLS_OPTIONS, GAIT_OPTIONS, MED_OPTIONS, OPTIONS, QUESTIONS, RELATION_OPTIONS, RESPONDENT_OPTIONS,
  SARCF_OPTIONS, SECTION_TITLES, SUMMARY_LABELS, UI, answerRows, ask, personalize, tri,
  type SeniorLang, type SeniorQuestionId,
} from "@/constants/seniorModuleTexts";

/** Tudo o que o link 60+ coleta; fica na página para sobreviver ao "Voltar". */
export interface SeniorFlowState {
  answers: SeniorAnswers;
  sex: string;
  birthDate: string;
  painRegions: string[];
  painScore: number | null;
}

export const emptySeniorFlow = (): SeniorFlowState => ({ answers: {}, sex: "", birthDate: "", painRegions: [], painScore: null });

type Tri = Record<SeniorLang, string>;

const fill = (text: string, vars: Record<string, string | number>) =>
  Object.entries(vars).reduce((out, [k, v]) => out.replace(new RegExp(`\\{${k}\\}`, "g"), String(v)), text);

/** Escolha única com alvos grandes: quem responde costuma ter 60 anos ou mais. */
function Choice<T extends string>({ label, hint, options, order, value, onChange, lang }: {
  label: string; hint?: string; options: Record<T, Tri>; order: T[]; value?: T; onChange: (v: T) => void; lang: SeniorLang;
}) {
  return (
    <fieldset className="space-y-2">
      <legend className="text-base font-medium text-foreground leading-snug">{label}</legend>
      {hint && <p className="text-sm text-muted-foreground">{hint}</p>}
      <div className="grid gap-2 sm:grid-cols-2">
        {order.map((id) => (
          <Button
            key={id}
            type="button"
            variant={value === id ? "default" : "outline"}
            aria-pressed={value === id}
            onClick={() => onChange(id)}
            className="h-auto min-h-12 justify-start whitespace-normal rounded-xl px-4 py-3 text-left text-base font-normal"
          >
            {tri(options[id], lang)}
          </Button>
        ))}
      </div>
    </fieldset>
  );
}

const YES_NO = { yes: OPTIONS.yes, no: OPTIONS.no };
const YES_SOMETIMES_NO = { yes: OPTIONS.yes, sometimes: OPTIONS.sometimes, no: OPTIONS.no };
const YES_NO_UNKNOWN = { yes: OPTIONS.yes, no: OPTIONS.no, unknown: OPTIONS.unknown };

const todayISO = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};

/** A0 — quem responde, autorização do terceiro (LGPD) e dados básicos da pessoa avaliada. */
export function SeniorRespondentStep({ patientName, state, onChange, onBack, onContinue }: {
  patientName: string;
  state: SeniorFlowState;
  onChange: (next: SeniorFlowState) => void;
  onBack: () => void;
  onContinue: () => void;
}) {
  const { language } = useLanguage();
  const lang = language as SeniorLang;
  const a = state.answers;
  const set = (patch: Partial<SeniorAnswers>) => onChange({ ...state, answers: { ...a, ...patch } });
  const firstName = patientName.trim().split(/\s+/)[0] || "";
  const third = isThirdParty(a);
  const ready = respondentComplete(a) && !!state.sex && !!state.birthDate && state.birthDate <= todayISO();

  return (
    <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="space-y-6">
      <div className="text-center space-y-2">
        <div className="inline-flex items-center justify-center w-14 h-14 rounded-full bg-primary/10 mx-auto">
          <Users className="h-7 w-7 text-primary" />
        </div>
        <h2 className="text-xl font-bold text-foreground">{tri(UI.whoTitle, lang)}</h2>
      </div>

      <Card className="rounded-xl">
        <CardContent className="pt-6 space-y-6">
          <Choice
            label={tri(UI.whoQuestion, lang)}
            options={RESPONDENT_OPTIONS}
            order={["self", "family", "caregiver", "other"]}
            value={a.respondent}
            onChange={(respondent) => set(respondent === "self" ? { respondent, relation: undefined, thirdPartyConsentAt: undefined } : { respondent })}
            lang={lang}
          />

          {third && (
            <>
              <Choice
                label={fill(tri(UI.relationQuestion, lang), { n: firstName })}
                options={RELATION_OPTIONS}
                order={["daughter", "son", "spouse", "other_family", "paid_caregiver", "other"]}
                value={a.relation}
                onChange={(relation) => set({ relation })}
                lang={lang}
              />
              <label htmlFor="senior-third-consent" className="flex items-start gap-3 rounded-xl border border-border p-4 cursor-pointer">
                <Checkbox
                  id="senior-third-consent"
                  checked={!!a.thirdPartyConsentAt}
                  onCheckedChange={(v) => set({ thirdPartyConsentAt: v === true ? new Date().toISOString() : undefined })}
                  className="mt-1"
                />
                <span className="text-sm text-foreground leading-relaxed">{fill(tri(UI.consent, lang), { n: firstName })}</span>
              </label>
            </>
          )}

          {a.respondent && (
            <div className="space-y-4">
              <p className="text-sm font-semibold text-foreground">
                {third ? fill(tri(UI.aboutOther, lang), { n: firstName }) : tri(UI.aboutSelf, lang)}
              </p>
              <Choice
                label={tri(UI.sex, lang)}
                options={{ "anamnesis.sex.male": UI.male, "anamnesis.sex.female": UI.female }}
                order={["anamnesis.sex.male", "anamnesis.sex.female"]}
                value={(state.sex || undefined) as "anamnesis.sex.male" | "anamnesis.sex.female" | undefined}
                onChange={(sex) => onChange({ ...state, sex })}
                lang={lang}
              />
              <div className="space-y-2">
                <Label htmlFor="senior-birth" className="text-base font-medium">{tri(UI.birthDate, lang)}</Label>
                <Input
                  id="senior-birth"
                  type="date"
                  max={todayISO()}
                  value={state.birthDate}
                  onChange={(e) => onChange({ ...state, birthDate: e.target.value })}
                  className="h-12 text-base"
                />
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      <div className="flex flex-col-reverse sm:flex-row gap-3">
        <Button type="button" variant="outline" onClick={onBack} className="rounded-xl gap-2 h-12 w-full sm:w-auto" size="lg">
          <ArrowLeft className="h-4 w-4" />
          {tri(UI.back, lang)}
        </Button>
        <Button type="button" onClick={onContinue} disabled={!ready} className="flex-1 rounded-xl gap-2 h-12 text-base font-semibold" size="lg">
          {tri(UI.next, lang)}
          <ChevronRight className="h-4 w-4" />
        </Button>
      </div>
    </motion.div>
  );
}

/** Linhas do "Resumo do seu relato": só as respostas, sem escore nem sinal de atenção. */
function summaryRows(state: SeniorFlowState, lang: SeniorLang): { label: string; value: string }[] {
  const a = state.answers;
  const regions = getAllRegions();
  const rows = answerRows(a, lang).map(({ label, value }) => ({ label, value }));
  const pain = {
    label: tri(SUMMARY_LABELS.hasPain, lang),
    value: a.hasPain === "yes"
      ? `${state.painRegions.map((id) => (lang === "pt" ? regions[id]?.label_pt : regions[id]?.label_en) || id).join(", ")} · ${fill(tri(UI.painIntensity, lang), { v: state.painScore ?? "" })}`
      : a.hasPain === "no" ? tri(UI.noPain, lang) : "",
  };
  // A dor vem logo depois de "quem respondeu".
  const at = a.respondent ? 1 : 0;
  return pain.value ? [...rows.slice(0, at), pain, ...rows.slice(at)] : rows;
}

/** A1b a A7 — dor, quedas, força, autonomia, sentidos e o resumo antes do envio. */
export function SeniorQuestionsStep({ patientName, state, onChange, onBack, onSubmit, sections = SENIOR_SECTIONS }: {
  patientName: string;
  state: SeniorFlowState;
  onChange: (next: SeniorFlowState) => void;
  onBack: () => void;
  /** Resolve quando o envio terminou; `false` mantém a pessoa no resumo para tentar de novo. */
  onSubmit: () => Promise<boolean>;
  /** Bloco acrescentado ao link padrão: sem a etapa de dor, que já foi respondida. */
  sections?: SeniorSection[];
}) {
  const { language } = useLanguage();
  const lang = language as SeniorLang;
  const [index, setIndex] = useState(0);
  const [sending, setSending] = useState(false);
  const [failed, setFailed] = useState(false);
  const section: SeniorSection = sections[index];
  const a = state.answers;
  const name = subjectName(patientName, a);
  const q = (id: SeniorQuestionId) => ask(QUESTIONS[id], lang, name);
  const set = (patch: Partial<SeniorAnswers>) => onChange({ ...state, answers: { ...a, ...patch } });
  const pain = { regions: state.painRegions, score: state.painScore };
  const ready = sectionComplete(section, a, pain);

  const go = (next: number) => {
    setIndex(next);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };
  const handleNext = async () => {
    if (section !== "summary") { go(index + 1); return; }
    setSending(true);
    setFailed(false);
    const ok = await onSubmit();
    if (!ok) { setFailed(true); setSending(false); }
  };

  return (
    <motion.div key={section} initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="space-y-6">
      <div className="space-y-1">
        <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
          {fill(tri(UI.step, lang), { i: index + 1, n: sections.length })}
        </p>
        <h2 className="text-xl font-bold text-foreground">{tri(SECTION_TITLES[section], lang)}</h2>
        <div className="h-1.5 w-full rounded-full bg-muted overflow-hidden" aria-hidden="true">
          <div className="h-full rounded-full bg-primary transition-all" style={{ width: `${((index + 1) / sections.length) * 100}%` }} />
        </div>
      </div>

      <Card className="rounded-xl">
        <CardContent className="pt-6 space-y-6">
          {section === "pain" && (
            <>
              <Choice
                label={q("hasPain")}
                options={YES_NO}
                order={["yes", "no"]}
                value={a.hasPain}
                onChange={(hasPain) => onChange(hasPain === "no"
                  ? { ...state, answers: { ...a, hasPain }, painRegions: [], painScore: null }
                  : { ...state, answers: { ...a, hasPain } })}
                lang={lang}
              />
              {a.hasPain === "yes" && (
                <>
                  <div className="space-y-2">
                    <p className="text-base font-medium text-foreground">{tri(UI.painWhere, lang)}</p>
                    <PainMap selectedRegions={state.painRegions} onRegionsChange={(painRegions) => onChange({ ...state, painRegions })} />
                  </div>
                  <fieldset className="space-y-2">
                    <legend className="text-base font-medium text-foreground">{tri(UI.painHowMuch, lang)}</legend>
                    <div className="grid grid-cols-6 gap-2 sm:grid-cols-11">
                      {Array.from({ length: 11 }, (_, n) => (
                        <Button
                          key={n}
                          type="button"
                          variant={state.painScore === n ? "default" : "outline"}
                          aria-pressed={state.painScore === n}
                          onClick={() => onChange({ ...state, painScore: n })}
                          className="h-12 rounded-xl px-0 text-base"
                        >
                          {n}
                        </Button>
                      ))}
                    </div>
                  </fieldset>
                </>
              )}
            </>
          )}

          {section === "falls" && (
            <>
              <Choice label={q("falls12m")} options={FALLS_OPTIONS} order={["none", "1_3", "4_plus"]} value={a.falls12m}
                onChange={(falls12m) => set(falls12m === "none" ? { falls12m, fallInjury: undefined } : { falls12m })} lang={lang} />
              {a.falls12m && a.falls12m !== "none" && (
                <Choice label={q("fallInjury")} options={YES_NO} order={["yes", "no"]} value={a.fallInjury} onChange={(fallInjury) => set({ fallInjury })} lang={lang} />
              )}
              <Choice label={q("unsteady")} options={YES_SOMETIMES_NO} order={["yes", "sometimes", "no"]} value={a.unsteady} onChange={(unsteady) => set({ unsteady })} lang={lang} />
              <Choice label={q("fearOfFalling")} options={YES_NO} order={["yes", "no"]} value={a.fearOfFalling} onChange={(fearOfFalling) => set({ fearOfFalling })} lang={lang} />
              <Choice label={q("dizzyOnStanding")} options={YES_SOMETIMES_NO} order={["yes", "sometimes", "no"]} value={a.dizzyOnStanding} onChange={(dizzyOnStanding) => set({ dizzyOnStanding })} lang={lang} />
            </>
          )}

          {section === "strength" && (
            <>
              <Choice label={q("gaitAid")} options={GAIT_OPTIONS} order={["none", "cane", "walker", "furniture", "wheelchair"]} value={a.gaitAid} onChange={(gaitAid) => set({ gaitAid })} lang={lang} />
              <Choice label={q("sarcfStrength")} hint={tri(UI.sarcfHelp, lang)} options={SARCF_OPTIONS.sarcfStrength} order={["none", "some", "a_lot"]} value={a.sarcfStrength} onChange={(sarcfStrength) => set({ sarcfStrength })} lang={lang} />
              <Choice label={q("sarcfAssist")} options={SARCF_OPTIONS.sarcfAssist} order={["none", "some", "a_lot"]} value={a.sarcfAssist} onChange={(sarcfAssist) => set({ sarcfAssist })} lang={lang} />
              <Choice label={q("sarcfRise")} options={SARCF_OPTIONS.sarcfRise} order={["none", "some", "a_lot"]} value={a.sarcfRise} onChange={(sarcfRise) => set({ sarcfRise })} lang={lang} />
              <Choice label={q("sarcfClimb")} options={SARCF_OPTIONS.sarcfClimb} order={["none", "some", "a_lot"]} value={a.sarcfClimb} onChange={(sarcfClimb) => set({ sarcfClimb })} lang={lang} />
            </>
          )}

          {section === "autonomy" && (
            <>
              <Choice label={q("medCount")} options={MED_OPTIONS} order={["none", "1_4", "5_9", "10_plus"]} value={a.medCount} onChange={(medCount) => set({ medCount })} lang={lang} />
              <Choice label={q("riskMeds")} options={YES_NO_UNKNOWN} order={["yes", "no", "unknown"]} value={a.riskMeds} onChange={(riskMeds) => set({ riskMeds })} lang={lang} />
              <fieldset className="space-y-2">
                <legend className="text-base font-medium text-foreground leading-snug">{q("adlHelp")}</legend>
                <p className="text-sm text-muted-foreground">{tri(UI.markAll, lang)}</p>
                <div className="grid gap-2 sm:grid-cols-2">
                  {[...ADL_ITEMS, ADL_NONE].map((item) => {
                    const checked = (a.adlHelp || []).includes(item);
                    return (
                      <Button
                        key={item}
                        type="button"
                        role="checkbox"
                        aria-checked={checked}
                        variant={checked ? "default" : "outline"}
                        onClick={() => set({ adlHelp: toggleAdl(a.adlHelp, item) })}
                        className="h-auto min-h-12 justify-start whitespace-normal rounded-xl px-4 py-3 text-left text-base font-normal"
                      >
                        {tri(ADL_OPTIONS[item as keyof typeof ADL_OPTIONS], lang)}
                      </Button>
                    );
                  })}
                </div>
              </fieldset>
              <Choice label={q("livesAlone")} options={YES_NO} order={["yes", "no"]} value={a.livesAlone} onChange={(livesAlone) => set({ livesAlone })} lang={lang} />
            </>
          )}

          {section === "senses" && (
            <>
              <Choice label={q("vision")} options={YES_NO} order={["yes", "no"]} value={a.vision} onChange={(vision) => set({ vision })} lang={lang} />
              <Choice label={q("hearing")} options={YES_NO} order={["yes", "no"]} value={a.hearing} onChange={(hearing) => set({ hearing })} lang={lang} />
              <Choice label={q("weightLoss")} options={YES_NO_UNKNOWN} order={["yes", "no", "unknown"]} value={a.weightLoss} onChange={(weightLoss) => set({ weightLoss })} lang={lang} />
              <Choice label={q("appetite")} options={YES_NO} order={["yes", "no"]} value={a.appetite} onChange={(appetite) => set({ appetite })} lang={lang} />
            </>
          )}

          {section === "summary" && (
            <>
              <p className="text-sm text-muted-foreground">{tri(UI.summaryIntro, lang)}</p>
              <dl className="divide-y divide-border">
                {summaryRows(state, lang).map((row) => (
                  <div key={row.label} className="flex flex-col gap-0.5 py-2.5 sm:flex-row sm:items-baseline sm:justify-between sm:gap-4">
                    <dt className="text-sm text-muted-foreground">{row.label}</dt>
                    <dd className="text-base font-medium text-foreground sm:text-right">{row.value}</dd>
                  </div>
                ))}
              </dl>
              <p className="text-sm text-foreground">{tri(UI.summaryThanks, lang)}</p>
              <p className="text-xs text-muted-foreground">{tri(UI.summaryDisclaimer, lang)}</p>
              {failed && <p role="alert" className="text-sm font-medium text-destructive">{tri(UI.saveError, lang)}</p>}
            </>
          )}
        </CardContent>
      </Card>

      <div className="flex flex-col-reverse sm:flex-row gap-3">
        <Button type="button" variant="outline" disabled={sending} onClick={() => (index === 0 ? onBack() : go(index - 1))} className="rounded-xl gap-2 h-12 w-full sm:w-auto" size="lg">
          <ArrowLeft className="h-4 w-4" />
          {tri(UI.back, lang)}
        </Button>
        <Button type="button" onClick={handleNext} disabled={!ready || sending} className="flex-1 rounded-xl gap-2 h-12 text-base font-semibold" size="lg">
          {sending && <Loader2 className="h-4 w-4 animate-spin" />}
          {section === "summary" ? tri(sending ? UI.sending : UI.send, lang) : tri(UI.next, lang)}
          {section !== "summary" && <ChevronRight className="h-4 w-4" />}
        </Button>
      </div>
    </motion.div>
  );
}

/** Pergunta de segurança própria do 60+ positiva: o link para aqui, com orientação de urgência. */
export function SeniorUrgentNotice({ professionalName }: { professionalName?: string }) {
  const { language } = useLanguage();
  const lang = language as SeniorLang;
  return (
    <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="space-y-5 py-6 text-center" role="alert">
      <div className="inline-flex items-center justify-center w-16 h-16 rounded-full bg-destructive/10 mx-auto">
        <PhoneCall className="h-8 w-8 text-destructive" />
      </div>
      <h2 className="text-2xl font-bold text-foreground">{tri(UI.urgentTitle, lang)}</h2>
      <p className="text-base text-foreground max-w-md mx-auto">{tri(UI.urgentBody, lang)}</p>
      {professionalName && (
        <p className="text-sm text-muted-foreground max-w-md mx-auto">{fill(tri(UI.urgentNotified, lang), { name: professionalName })}</p>
      )}
    </motion.div>
  );
}

const ADDON_SECTIONS: SeniorSection[] = SENIOR_SECTIONS.filter((section) => section !== "pain");

/**
 * Convite ao bloco 60+ no fim do link padrão (60 anos ou mais) ou da reavaliação
 * de quem já tem o módulo. É um acréscimo: a avaliação já foi enviada e nada dela muda.
 */
export function SeniorAddOn({ patientName, professionalName, initialSex, initialBirthDate, onUrgent, onSave }: {
  patientName: string;
  professionalName?: string;
  initialSex?: string;
  initialBirthDate?: string;
  /** Pergunta de segurança do bloco com "Sim": registra e avisa o profissional. */
  onUrgent: (yesKeys: string[]) => Promise<void>;
  onSave: (state: SeniorFlowState) => Promise<boolean>;
}) {
  const { language, t } = useLanguage();
  const lang = language as SeniorLang;
  const [stage, setStage] = useState<"invite" | "who" | "safety" | "questions" | "urgent" | "done" | "declined">("invite");
  const [state, setState] = useState<SeniorFlowState>(() => ({ ...emptySeniorFlow(), sex: initialSex || "", birthDate: initialBirthDate || "" }));
  const [safety, setSafety] = useState<Record<string, boolean>>({});
  const [busy, setBusy] = useState(false);
  const name = subjectName(patientName, state.answers);

  if (stage === "declined") return null;
  if (stage === "invite") {
    return (
      <Card data-testid="senior-addon-invite" className="rounded-xl text-left">
        <CardContent className="space-y-3 pt-6">
          <h3 className="text-lg font-semibold text-foreground">{tri(ADDON.inviteTitle, lang)}</h3>
          <p className="text-sm text-muted-foreground">
            {professionalName ? fill(tri(ADDON.inviteBody, lang), { name: professionalName }) : tri(ADDON.inviteBodyNoName, lang)}
          </p>
          <div className="flex flex-col gap-2 sm:flex-row">
            <Button type="button" size="lg" className="h-12 flex-1 rounded-xl text-base" onClick={() => setStage("who")}>{tri(ADDON.accept, lang)}</Button>
            <Button type="button" size="lg" variant="outline" className="h-12 rounded-xl" onClick={() => setStage("declined")}>{tri(ADDON.decline, lang)}</Button>
          </div>
        </CardContent>
      </Card>
    );
  }
  if (stage === "urgent") return <SeniorUrgentNotice professionalName={professionalName} />;
  if (stage === "done") {
    return (
      <div data-testid="senior-addon-done" role="status" className="space-y-1 rounded-xl border border-border p-4">
        <p className="text-base font-semibold text-foreground">{tri(ADDON.doneTitle, lang)}</p>
        <p className="text-sm text-muted-foreground">{tri(ADDON.doneBody, lang)}</p>
      </div>
    );
  }
  if (stage === "who") {
    return (
      <div className="text-left">
        <SeniorRespondentStep patientName={patientName} state={state} onChange={setState} onBack={() => setStage("invite")} onContinue={() => { setStage("safety"); window.scrollTo({ top: 0, behavior: "smooth" }); }} />
      </div>
    );
  }
  if (stage === "safety") {
    const complete = SENIOR_URGENT_KEYS.every((key) => safety[key] !== undefined);
    const yesKeys = SENIOR_URGENT_KEYS.filter((key) => safety[key] === true);
    return (
      <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="space-y-6 text-left" data-testid="senior-addon-safety">
        <h2 className="text-xl font-bold text-foreground">{tri(ADDON.safetyTitle, lang)}</h2>
        <Card className="rounded-xl">
          <CardContent className="space-y-6 pt-6">
            {SENIOR_URGENT_KEYS.map((key) => (
              <Choice
                key={key}
                label={name ? personalize(t(key), lang, name) : t(key)}
                options={YES_NO}
                order={["yes", "no"]}
                value={safety[key] === undefined ? undefined : safety[key] ? "yes" : "no"}
                onChange={(v) => setSafety({ ...safety, [key]: v === "yes" })}
                lang={lang}
              />
            ))}
          </CardContent>
        </Card>
        <div className="flex flex-col-reverse gap-3 sm:flex-row">
          <Button type="button" variant="outline" disabled={busy} onClick={() => setStage("who")} className="h-12 w-full gap-2 rounded-xl sm:w-auto" size="lg">
            <ArrowLeft className="h-4 w-4" />
            {tri(UI.back, lang)}
          </Button>
          <Button
            type="button" size="lg" disabled={!complete || busy} className="h-12 flex-1 gap-2 rounded-xl text-base font-semibold"
            onClick={async () => {
              if (yesKeys.length === 0) { setStage("questions"); window.scrollTo({ top: 0, behavior: "smooth" }); return; }
              setBusy(true);
              await onUrgent([...yesKeys]);
              setBusy(false);
              setStage("urgent");
            }}
          >
            {busy && <Loader2 className="h-4 w-4 animate-spin" />}
            {tri(UI.next, lang)}
            <ChevronRight className="h-4 w-4" />
          </Button>
        </div>
      </motion.div>
    );
  }
  return (
    <div className="text-left">
      <SeniorQuestionsStep
        patientName={patientName}
        state={state}
        onChange={setState}
        sections={ADDON_SECTIONS}
        onBack={() => setStage("safety")}
        onSubmit={async () => {
          const ok = await onSave(state);
          if (ok) setStage("done");
          return ok;
        }}
      />
    </div>
  );
}
