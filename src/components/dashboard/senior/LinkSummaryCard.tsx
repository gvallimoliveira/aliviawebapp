import { useMemo, useState } from "react";
import { ChevronDown, ChevronUp, ClipboardCheck, Info } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { useLanguage } from "@/contexts/LanguageContext";
import { useIsMobile } from "@/hooks/use-mobile";
import { getAllRegions } from "@/components/assessment/painMapData";
import { healthConditionLabel } from "@/lib/healthHistory";
import {
  linkSafetyYes, readSeniorRecord, seniorCardItems, suggestsOrthostaticBp,
  type SeniorReference,
} from "@/lib/seniorModule";
import {
  CARD, answerRows, linkSignalText, respondentLabel, safetyShort, tri, type SeniorLang,
} from "@/constants/seniorModuleTexts";

interface Props {
  /** Avaliação vinda do link (linha completa: relato, perguntas de segurança, dor e questionários). */
  assessment: any;
  refs?: SeniorReference[];
  /** Leva à Parte B (avaliação presencial 60+), quando ela existe nesta avaliação. */
  onGoToExam?: () => void;
}

const fill = (text: string, values: Record<string, string | number>) =>
  Object.entries(values).reduce((out, [key, value]) => out.replace(`{${key}}`, String(value)), text);

/**
 * Resumo do que foi respondido pelo link, fixo no topo da avaliação manual.
 * Só o profissional vê: no 60+ lista os sinais de atenção do relato (ícone
 * neutro, sem vermelho); no link padrão, a queixa e o que já veio preenchido.
 */
export default function LinkSummaryCard({ assessment, refs, onGoToExam }: Props) {
  const { language, t } = useLanguage();
  const lang = (["pt", "en", "es"].includes(language) ? language : "pt") as SeniorLang;
  const isMobile = useIsMobile();
  const [open, setOpen] = useState<boolean | null>(null);
  const [allOpen, setAllOpen] = useState(false);
  const expanded = open ?? !isMobile;

  // As respostas originais do link ficam no retrato guardado na continuação.
  const current = assessment?.anamnesis_data || {};
  const original = current.patientSnapshot && typeof current.patientSnapshot === "object" ? current.patientSnapshot : current;
  const senior = readSeniorRecord(original) || readSeniorRecord(current);
  const safety = useMemo(() => linkSafetyYes(assessment?.red_flags, current), [assessment?.red_flags, current]);
  const date = assessment?.created_at
    ? new Date(assessment.created_at).toLocaleDateString(lang === "pt" ? "pt-BR" : lang)
    : "";

  const readable = (value: any): string => {
    const one = (x: any) => {
      const str = String(x ?? "").trim();
      if (!/^[a-z_]+(\.[a-z0-9_]+)+$/i.test(str)) return str;
      const tr = t(str);
      return tr && tr !== str ? tr : str.split(".").pop()!.replace(/_/g, " ");
    };
    return Array.isArray(value) ? value.map(one).filter(Boolean).join(", ") : one(value);
  };
  const regions = getAllRegions();
  const regionNames = (ids: any): string =>
    (Array.isArray(ids) ? ids : []).map((id: string) => (lang === "pt" ? regions[id]?.label_pt : regions[id]?.label_en) || id).join(", ");
  const painScore = original.painScore ?? assessment?.pain_score;
  const painLine = painScore != null && (original.painRegions || []).length
    ? `${painScore}/10 · ${regionNames(original.painRegions)}`
    : "";

  let chips: string[] = [];
  let hidden = 0;
  let rows: { label: string; value: string }[] = [];

  if (senior) {
    const { items, hidden: more } = seniorCardItems(senior.answers, safety, refs);
    hidden = more;
    chips = items.map((item) =>
      item.kind === "respondent" ? fill(tri(CARD.filledBy, lang), { w: respondentLabel(senior.answers, lang) })
      : item.kind === "safety" ? fill(tri(CARD.safetyYes, lang), { q: safetyShort(item.key, lang) })
      : linkSignalText(item.id, senior.answers, refs, lang));
    rows = [
      ...answerRows(senior.answers, lang).map(({ label, value }) => ({ label, value })),
      { label: tri(CARD.pain, lang).replace(" {v}/10", ""), value: painLine || tri(CARD.noPain, lang) },
    ];
  } else {
    const complaint = readable(original.chiefComplaints?.length ? original.chiefComplaints : original.chiefComplaint) || String(original.customComplaint || "");
    const health = (Array.isArray(original.healthConditions) ? original.healthConditions : [])
      .filter((id: string) => id && id !== "none")
      .map((id: string) => (id === "other" && original.healthConditionsOther ? String(original.healthConditionsOther) : healthConditionLabel(id, lang as any)))
      .join(", ");
    const questionnaires = (Array.isArray(assessment?.test_results) ? assessment.test_results : [])
      .map((r: any) => String(r?.questionnaireId || "").toUpperCase())
      .filter(Boolean)
      .join(", ");
    rows = [
      { label: tri(CARD.complaint, lang), value: complaint },
      { label: tri(CARD.duration, lang), value: readable(original.painDuration) },
      { label: tri(CARD.pain, lang).replace(" {v}/10", ""), value: painLine || (original.assessmentPurpose === "prevention" ? tri(CARD.noPain, lang) : "") },
      { label: tri(CARD.health, lang), value: health },
      { label: tri(CARD.meds, lang), value: String(original.continuousMedications || "") },
      { label: tri(CARD.surgery, lang), value: String(original.surgeryDetails || "") },
      { label: tri(CARD.questionnaires, lang), value: questionnaires },
    ].filter((r) => r.value);
    chips = [
      ...safety.map((key) => fill(tri(CARD.safetyYes, lang), { q: safetyShort(key, lang) })),
      ...rows.map((r) => `${r.label}: ${r.value}`),
    ];
    hidden = Math.max(0, chips.length - 8);
    chips = chips.slice(0, 8);
  }
  if (safety.length) rows = [{ label: tri(CARD.safetyTitle, lang), value: safety.map((k) => safetyShort(k, lang)).join("; ") }, ...rows];

  const ortho = !!senior && suggestsOrthostaticBp(senior.answers);

  return (
    <div data-testid="link-summary-card" className="mt-3 rounded-xl border border-primary/30 bg-primary/5 text-xs">
      <button
        type="button"
        onClick={() => setOpen(!expanded)}
        aria-expanded={expanded}
        className="flex w-full items-center gap-2 py-2 pl-3 pr-16 text-left"
      >
        <ClipboardCheck className="h-4 w-4 shrink-0 text-primary" />
        <span className="min-w-0 flex-1 truncate font-semibold text-foreground">
          {tri(senior ? CARD.seniorTitle : CARD.standardTitle, lang)}
          {date && <span className="font-normal text-muted-foreground"> · {fill(tri(CARD.answeredOn, lang), { d: date })}</span>}
        </span>
        {expanded ? <ChevronUp className="h-4 w-4 shrink-0 text-muted-foreground" /> : <ChevronDown className="h-4 w-4 shrink-0 text-muted-foreground" />}
      </button>
      {expanded && (
        <div className="space-y-2 px-3 pb-3">
          {chips.length > 0 ? (
            <ul className="flex flex-wrap gap-1.5">
              {chips.map((chip, i) => (
                <li key={i} className="inline-flex max-w-full items-start gap-1 rounded-md border border-border/70 bg-background px-2 py-1 text-[11px] leading-snug text-foreground">
                  {senior && i > 0 && <Info className="mt-0.5 h-3 w-3 shrink-0 text-muted-foreground" aria-hidden />}
                  <span className="min-w-0 break-words">{chip}</span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-muted-foreground">{tri(CARD.noSignals, lang)}</p>
          )}
          {senior && chips.length === 1 && senior.answers.respondent && <p className="text-muted-foreground">{tri(CARD.noSignals, lang)}</p>}
          {ortho && <p className="rounded-md border border-primary/30 bg-background px-2 py-1.5 font-medium text-foreground">{tri(CARD.orthoHint, lang)}</p>}
          <div className="flex flex-wrap items-center gap-2">
            <Button type="button" variant="outline" size="sm" className="h-7 text-xs" onClick={() => setAllOpen(true)}>
              {hidden > 0 ? fill(tri(CARD.seeAllMore, lang), { n: hidden }) : tri(CARD.seeAll, lang)}
            </Button>
            {senior && onGoToExam && (
              <Button type="button" variant="ghost" size="sm" className="h-7 text-xs text-primary" onClick={() => { if (isMobile) setOpen(false); onGoToExam(); }}>
                {tri(CARD.goToExam, lang)}
              </Button>
            )}
          </div>
        </div>
      )}
      <Dialog open={allOpen} onOpenChange={setAllOpen}>
        <DialogContent className="max-h-[85vh] max-w-lg overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{tri(CARD.answersTitle, lang)}</DialogTitle>
            <DialogDescription>{tri(CARD.answersDesc, lang)}</DialogDescription>
          </DialogHeader>
          <dl className="divide-y divide-border/60 text-sm">
            {rows.map((row, i) => (
              <div key={i} className="grid grid-cols-1 gap-0.5 py-2 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] sm:gap-3">
                <dt className="text-muted-foreground">{row.label}</dt>
                <dd className="font-medium text-foreground break-words">{row.value}</dd>
              </div>
            ))}
          </dl>
          <p className="text-xs text-muted-foreground">{tri(CARD.footer, lang)}</p>
        </DialogContent>
      </Dialog>
    </div>
  );
}
