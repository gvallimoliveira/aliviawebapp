/**
 * Objetivos terapêuticos ancorados em achados da própria avaliação. Regras fixas, sem IA:
 * cada sugestão nasce de um campo medido e carrega a referência (`ref`) desse campo, nunca o
 * número. O valor é lido de novo na hora de mostrar (tela, laudo), então uma medida corrigida
 * depois não deixa a meta com número antigo. Nada é marcado sozinho: o profissional escolhe.
 */
import { seniorMeasures, seniorAnswersOf, recordReferences, hasSeniorModule } from "@/lib/seniorSynthesis";
import { answersWithExam, cleanExam, readSeniorExam } from "@/lib/seniorModule";
import { recordSex } from "@/lib/seniorPresentation";
import { FALLS_OPTIONS, MEASURE_LABELS, balanceStageLabel, tri } from "@/constants/seniorModuleTexts";
import { buildAdmReport, currentDifference, reportMeasure, reportNumber, reportPain, sidePercent } from "@/lib/assessmentReportData";
import { readStrengthRow } from "@/lib/measurementEvolution";
import { STRENGTH_KIND } from "@/components/dashboard/patient-evolution/measurementKinds";
import { isPreventiveAssessment } from "@/lib/assessmentPurpose";

export type GoalLang = "pt" | "en" | "es";
export interface GoalFinding {
  /** Campo de origem, ex.: "senior:tug", "pain", "q:koos", "rom:Flexão de joelho". */
  ref: string;
  /** Teste que acompanha a meta. */
  test: string;
  /** Valor registrado, já formatado. */
  value: string;
}
export interface GoalSuggestion extends GoalFinding { goal: string }
export interface GoalContext { lang: GoalLang; testResults?: unknown; painScore?: unknown; patientSex?: unknown }

type Tri = Record<GoalLang, string>;
const GOAL: Record<string, Tri> = {
  tug: { pt: "Melhorar a mobilidade ao caminhar e nas transferências", en: "Improve walking mobility and transfers", es: "Mejorar la movilidad al caminar y en las transferencias" },
  sts5: { pt: "Fortalecer os membros inferiores para sentar e levantar com mais facilidade", en: "Strengthen the lower limbs to sit and stand more easily", es: "Fortalecer los miembros inferiores para sentarse y levantarse con más facilidad" },
  balance: { pt: "Melhorar o equilíbrio em pé", en: "Improve standing balance", es: "Mejorar el equilibrio de pie" },
  grip: { pt: "Aumentar a força de preensão manual", en: "Increase handgrip strength", es: "Aumentar la fuerza de prensión manual" },
  falls: { pt: "Reduzir o risco de novas quedas", en: "Reduce the risk of new falls", es: "Reducir el riesgo de nuevas caídas" },
  environment: { pt: "Tornar a casa mais segura para a circulação", en: "Make the home safer to move around", es: "Hacer la casa más segura para circular" },
  pain: { pt: "Reduzir a intensidade da dor", en: "Reduce pain intensity", es: "Reducir la intensidad del dolor" },
  questionnaire: { pt: "Melhorar a função nas atividades do dia a dia", en: "Improve function in daily activities", es: "Mejorar la función en las actividades diarias" },
  rom: { pt: "Ganhar mobilidade", en: "Gain mobility", es: "Ganar movilidad" },
  strength: { pt: "Ganhar força", en: "Gain strength", es: "Ganar fuerza" },
};
const TEST: Record<string, Tri> = {
  falls: { pt: "Quedas em 12 meses", en: "Falls in 12 months", es: "Caídas en 12 meses" },
  environment: { pt: "Barreiras no ambiente", en: "Home barriers", es: "Barreras en el ambiente" },
  pain: { pt: "Escala de dor (EVA)", en: "Pain scale (VAS)", es: "Escala de dolor (EVA)" },
};
const sides = (lang: GoalLang) => (lang === "pt" ? ["E", "D"] : lang === "es" ? ["I", "D"] : ["L", "R"]);

interface Item extends GoalFinding { goal: string; suggest: boolean; weight: number }

/** Tudo o que a avaliação mediu e pode ancorar uma meta, com a indicação do que vira sugestão. */
function items(anamnesis: any, ctx: GoalContext): Item[] {
  const lang = ctx.lang;
  const a = (anamnesis && typeof anamnesis === "object" ? anamnesis : {}) as Record<string, any>;
  const out: Item[] = [];

  if (hasSeniorModule(a)) {
    const refs = recordReferences(a);
    for (const m of seniorMeasures(a, { refs, sex: recordSex(a, ctx.patientSex) })) {
      if (m.id === "sarcf" || m.value == null) continue;
      const unit = m.id === "grip" ? " kgf" : " s";
      const value = m.id === "balance" && m.stage
        ? `${balanceStageLabel(m.stage, lang)}: ${reportNumber(m.value, lang)} s`
        : `${reportNumber(m.value, lang)}${unit}`;
      out.push({ ref: `senior:${m.id}`, test: tri(MEASURE_LABELS[m.id], lang), value, goal: GOAL[m.id][lang], suggest: m.attention, weight: 100 });
    }
    const exam = cleanExam(readSeniorExam(a));
    const answers = answersWithExam(seniorAnswersOf(a), exam);
    if (answers?.falls12m && answers.falls12m !== "none") {
      out.push({ ref: "senior:falls", test: TEST.falls[lang], value: tri(FALLS_OPTIONS[answers.falls12m], lang).toLowerCase(), goal: GOAL.falls[lang], suggest: true, weight: 110 });
    }
    const barriers = (exam.environment || []).length;
    if (barriers > 0) {
      out.push({ ref: "senior:environment", test: TEST.environment[lang], value: `${barriers} ${barriers === 1 ? tri({ pt: "barreira registrada", en: "barrier recorded", es: "barrera registrada" }, lang) : tri({ pt: "barreiras registradas", en: "barriers recorded", es: "barreras registradas" }, lang)}`, goal: GOAL.environment[lang], suggest: true, weight: 60 });
    }
  }

  if (!isPreventiveAssessment(a)) {
    const pain = reportPain(a, ctx.painScore);
    if (pain.score != null && pain.score > 0) {
      out.push({ ref: "pain", test: TEST.pain[lang], value: `${reportNumber(pain.score, lang)}/10`, goal: GOAL.pain[lang], suggest: true, weight: 90 });
    }
  }

  const tests = Array.isArray(ctx.testResults) ? ctx.testResults : ctx.testResults ? [ctx.testResults] : [];
  for (const q of tests as any[]) {
    if (!q?.questionnaireId || q.percentageScore == null || !Number.isFinite(Number(q.percentageScore))) continue;
    const name = String(q.questionnaireName || q.questionnaireId).slice(0, 80);
    out.push({ ref: `q:${String(q.questionnaireId).slice(0, 60)}`, test: name, value: `${Math.round(Number(q.percentageScore))}%`, goal: GOAL.questionnaire[lang], suggest: out.every((i) => !i.ref.startsWith("q:")), weight: 80 });
  }

  const [l, r] = sides(lang);
  const rom = buildAdmReport(a, lang).rows.map((row) => ({ row, diff: currentDifference(row) })).filter((x) => x.diff != null && x.diff > 0)
    .sort((x, y) => y.diff! - x.diff!);
  rom.forEach(({ row }, i) => {
    const now = row.last ?? row.base;
    const left = reportMeasure(row.last?.left ?? row.base?.left, row.unit, lang), right = reportMeasure(row.last?.right ?? row.base?.right, row.unit, lang);
    if (!now || !left || !right) return;
    out.push({ ref: `rom:${row.label.slice(0, 100)}`, test: row.label, value: `${l} ${left} · ${r} ${right}`, goal: `${GOAL.rom[lang]}: ${row.label}`, suggest: i < 2, weight: 50 - i });
  });

  const strength = (STRENGTH_KIND.sanitize(a[STRENGTH_KIND.tableKey]) as any[]).map((raw) => readStrengthRow(raw))
    .map((s) => ({ s, pct: sidePercent(s.left, s.right) })).filter((x) => x.s.name && x.pct != null && x.pct > 0 && !/preens|handgrip|hand grip|\bgrip\b|prensi[oó]n/i.test(x.s.name))
    .sort((x, y) => y.pct! - x.pct!);
  strength.forEach(({ s }, i) => {
    out.push({ ref: `strength:${s.name.slice(0, 100)}`, test: s.name, value: `${l} ${reportNumber(s.left!, lang)} kgf · ${r} ${reportNumber(s.right!, lang)} kgf`, goal: `${GOAL.strength[lang]}: ${s.name}`, suggest: i < 2, weight: 40 - i });
  });
  return out;
}

/** Sugestões na ordem de prioridade: quedas e testes funcionais, dor, função, mobilidade e força. */
export function suggestGoals(anamnesis: unknown, ctx: GoalContext): GoalSuggestion[] {
  return items(anamnesis, ctx).filter((i) => i.suggest).sort((a, b) => b.weight - a.weight)
    .map(({ ref, goal, test, value }) => ({ ref, goal, test, value }));
}

/** Valor atual do campo que ancora a meta; vazio quando a meta é livre ou o campo foi apagado. */
export function goalFinding(ref: string | undefined | null, anamnesis: unknown, ctx: GoalContext): string {
  if (!ref) return "";
  return items(anamnesis, ctx).find((i) => i.ref === ref)?.value ?? "";
}

/** Linha da meta como o relatório imprime: "Meta · Teste: TUG (17,3 s)". */
export function goalLine(goal: { goal: string; test: string; ref?: string }, anamnesis: unknown, ctx: GoalContext): string {
  const T = (pt: string, en: string, es: string) => (ctx.lang === "pt" ? pt : ctx.lang === "es" ? es : en);
  const value = goalFinding(goal.ref, anamnesis, ctx);
  // Meta que já traz o nome do teste ("Ganhar mobilidade: Flexão de punho") não o repete.
  if (goal.test && goal.goal.toLowerCase().includes(goal.test.toLowerCase())) return `${goal.goal}${value ? ` (${value})` : ""}`;
  const test = goal.test ? `${T("Teste", "Test", "Prueba")}: ${goal.test}${value ? ` (${value})` : ""}` : value;
  return [goal.goal, test].filter(Boolean).join(" · ");
}
