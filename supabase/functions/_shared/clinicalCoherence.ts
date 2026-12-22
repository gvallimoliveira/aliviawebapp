/**
 * Checagem de coerência entre um texto clínico e os campos medidos (sem IA, sem escrita).
 * Só acusa o que os campos provam: número, posição, lado ou "não documentado" que contradiz um
 * registro. Texto sobre algo que os campos não guardam nunca é acusado.
 */
import { factNumber, strengthFacts, balanceReading, assessmentAge } from "./assessmentFacts.ts";
import { resolveReferences, referenceValue } from "./seniorReferences.ts";

export type CoherenceKind = "balance_time" | "balance_untested" | "balance_reference" | "balance_sum" | "trials" | "undocumented" | "value" | "side";
export type CoherenceItem = "feetTogether" | "semiTandem" | "tandem" | "oneLeg" | "balance" | "tug" | "sts5" | "grip" | "trials" | "ortho" | "spo2" | "rr" | "restBp" | "age";
export interface CoherenceIssue {
  kind: CoherenceKind;
  item: CoherenceItem;
  /** Posição do trecho no texto auditado. */
  start: number;
  end: number;
  excerpt: string;
  /** O que os campos registram, já formatado no idioma pedido; vazio quando o campo está em branco. */
  recorded: string;
}

type Side = ReturnType<typeof strengthFacts>;
export interface CoherenceFacts {
  balance: Partial<Record<"feetTogether" | "semiTandem" | "tandem" | "oneLeg", number>>;
  balanceClear: boolean;
  threshold: number;
  tug: number | null;
  sts5: number | null;
  strength: Array<{ grip: boolean; left: Side; right: Side }>;
  kgfReferences: number[];
  has: Partial<Record<"ortho" | "spo2" | "rr" | "restBp", boolean>>;
  /** Idade em anos completos no dia da avaliação; nula quando o nascimento não é conhecido. */
  age: number | null;
}

const STAGES = ["feetTogether", "semiTandem", "tandem", "oneLeg"] as const;
const GRIP = /preens|handgrip|hand grip|\bgrip\b|prensi[oó]n|aperto de m[aã]o/i;

/** Fatos lidos dos mesmos campos do laudo; avaliação sem o dado deixa a regra correspondente desligada. */
export function coherenceFacts(raw: any, extra: { age?: number | null; birthDate?: unknown; day?: unknown } = {}): CoherenceFacts {
  const senior = raw?.senior || raw?.patientSnapshot?.senior || {};
  const e = senior.exam || {};
  const refs = resolveReferences(senior.refOverrides);
  const threshold = referenceValue(refs, "tandem_s") ?? 10;
  const balance: CoherenceFacts["balance"] = {};
  for (const stage of STAGES) {
    const v = factNumber(e.balance?.[stage]);
    if (v != null && v >= 0) balance[stage] = v;
  }
  const seconds = (test: any) => (test?.notDone ? null : factNumber(test?.seconds));
  const rows = (Array.isArray(raw?.strengthTable) ? raw.strengthTable : []).slice(0, 60)
    .map((r: any) => ({ grip: GRIP.test(String(r?.movement || "")), left: strengthFacts(r?.leftValue, r?.leftTrials), right: strengthFacts(r?.rightValue, r?.rightTrials) }))
    .filter((r: { left: Side; right: Side }) => r.left.best != null || r.right.best != null);
  const bp = (v: any) => factNumber(v?.sys) != null;
  const age = typeof extra.age === "number" ? extra.age
    : assessmentAge(extra.birthDate ?? raw?.birthDate, String(extra.day || senior.examAt || senior.completedAt || "").slice(0, 10));
  return {
    age,
    balance, threshold,
    balanceClear: balanceReading(e.balance, threshold) === "clear",
    tug: seconds(e.tug), sts5: seconds(e.sts5),
    strength: rows,
    kgfReferences: (["grip_male_kgf", "grip_female_kgf"] as const).map((id) => referenceValue(refs, id)).filter((v): v is number => v != null),
    has: { ortho: bp(e.lyingBp) && (bp(e.standing1Bp) || bp(e.standing3Bp)), spo2: factNumber(e.spo2) != null, rr: factNumber(e.rr) != null, restBp: bp(e.restBp) },
  };
}

const POSITION: Record<(typeof STAGES)[number], RegExp> = {
  semiTandem: /semi[\s-]?tandem/gi,
  tandem: /(?<!semi[\s-]?)tandem/gi,
  feetTogether: /p[eé]s juntos|feet together|pies juntos/gi,
  oneLeg: /unipodal|apoio (?:em )?um p[eé]|um p[eé] s[oó]|single[- ]leg|one[- ]leg|on one leg|monopodal|un solo pie/gi,
};
const SECONDS = /(\d+(?:[.,]\d+)?)\s*(?:segundos?|seconds?|secs?\b|seg\b|s\b)/gi;
const KGF = /(\d+(?:[.,]\d+)?)\s*kgf/gi;
const REF_BEFORE = /(?:abaixo d[eo]s?|inferior(?:es)? a|menos de|menor(?:es)? que|acima d[eo]s?|superior(?:es)? a|maior(?:es)? que|m[ií]nim[oa] de|pelo menos|refer[eê]ncia de|corte de|alvo de|at[eé]|below|under|less than|more than|above|over|at least|cut-?off (?:of|is)|reference (?:of|is)|por debajo de|al menos|menos de|[<>≤≥]=?)\s*(?:os |as |the |los |las )?$/i;
const REF_AFTER = /^\s*\)?\s*(?:de refer|de corte|recomendad|esperad|reference|cut-?off|target|de referencia)/i;
const DIFF_BEFORE = /(?:diferen[cç]a|difference|diferencia|d[eé]ficit|deficit|assimetria|asymmetry|asimetr[ií]a)(?: absoluta| absolute)?(?: de| of)?\s*$/i;
const NEGATED = /(?:\bn[ãa]o\b|\bnot\b|\bno\b|\bsem\b|\bsin\b|\bwithout\b)[^,;]{0,24}$/i;

const AGE_OF_PERSON = /\b(?:paciente|idos[oa]|senhora?|homem|mulher|patient|woman|man|mujer|hombre)\b[^.;,]{0,30}?\b(?:de|com|aged|con)\s+(\d{2,3})\s*(?:anos|years|años)\b(?!\s+(?:de|of)\s+(?!idade|age|edad))/gi;
const AGE_EXPLICIT = /\b(\d{2,3})(?:\s*(?:anos de idade|years old|years of age|años de edad)|-year-old)/gi;

interface Clause { start: number; text: string }
/** Frases e orações; o ponto decimal ("17.3") não separa. */
function clauses(text: string): Clause[] {
  const out: Clause[] = [];
  let start = 0;
  const re = /[.;!?\n]/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(text))) {
    if (m[0] === "." && /\d/.test(text[m.index - 1] || "") && /\d/.test(text[m.index + 1] || "")) continue;
    if (m.index > start) out.push({ start, text: text.slice(start, m.index) });
    start = m.index + 1;
  }
  if (start < text.length) out.push({ start, text: text.slice(start) });
  return out;
}
const all = (re: RegExp, text: string) => [...text.matchAll(new RegExp(re.source, re.flags.includes("g") ? re.flags : `${re.flags}g`))].map((m) => ({ index: m.index!, end: m.index! + m[0].length, text: m[0], value: m[1] }));
const cited = (raw: string) => ({ n: Number(raw.replace(",", ".")), integer: !/[.,]/.test(raw) });
const same = (c: { n: number; integer: boolean }, v: number) => Math.abs(v - c.n) <= (c.integer ? 0.5 : 0.051);
const isReference = (clause: string, index: number, end: number) => REF_BEFORE.test(clause.slice(Math.max(0, index - 30), index)) || REF_AFTER.test(clause.slice(end, end + 26));

const WORD_COUNT: Record<string, number> = { duas: 2, dois: 2, tres: 3, "três": 3, quatro: 4, cinco: 5, two: 2, three: 3, four: 4, five: 5, dos: 2, cuatro: 4 };

export function auditCoherence(text: unknown, facts: CoherenceFacts, lang = "en"): CoherenceIssue[] {
  const source = typeof text === "string" ? text.slice(0, 20000) : "";
  if (!source.trim()) return [];
  const num = (v: number) => { const s = String(Math.round(v * 10) / 10); return lang === "en" ? s : s.replace(".", ","); };
  const sideLabel = lang === "pt" ? ["E", "D"] : lang === "es" ? ["I", "D"] : ["L", "R"];
  const issues: CoherenceIssue[] = [];
  const add = (kind: CoherenceKind, item: CoherenceItem, clause: Clause, from: number, to: number, recorded: string) => {
    const start = clause.start + from, end = clause.start + to;
    if (issues.some((i) => i.start < end && start < i.end)) return;
    issues.push({ kind, item, start, end, excerpt: source.slice(start, end).trim(), recorded });
  };
  const hasBalance = Object.keys(facts.balance).length > 0;
  const gripRows = facts.strength.filter((r) => r.grip);
  const sideSet = (s: Side) => [...s.values, s.mean, s.best, s.registered].filter((v): v is number => v != null);
  const sideText = (rows: CoherenceFacts["strength"], pick: (s: Side) => number | null) => rows.map((r) => [r.left, r.right].map((s, i) => (pick(s) != null ? `${sideLabel[i]} ${num(pick(s)!)}` : "")).filter(Boolean).join(" · ")).filter(Boolean).join(" / ");

  for (const clause of clauses(source)) {
    const c = clause.text;

    // 0. Idade citada como idade da pessoa ("paciente de 84 anos", "84 anos de idade"); duração ("há 10 anos", "10 anos de dor") não conta.
    if (facts.age != null) {
      for (const m of [...all(AGE_OF_PERSON, c), ...all(AGE_EXPLICIT, c)]) {
        if (Number(m.value) !== facts.age) add("value", "age", clause, m.index, m.end, lang === "en" ? `${facts.age} years` : lang === "es" ? `${facts.age} años` : `${facts.age} anos`);
      }
    }
    const mentions = STAGES.flatMap((stage) => all(POSITION[stage], c).map((m) => ({ ...m, stage }))).sort((a, b) => a.index - b.index);
    const seconds = all(SECONDS, c).filter((s) => !isReference(c, s.index, s.end));

    // 1. Tempo citado por posição do equilíbrio.
    if (hasBalance && mentions.length) {
      // O tempo vem depois da posição ("pés juntos por 1 s") ou antes ("1 s com pés juntos"); a oração segue um só padrão.
      const LIST = /^[\s,/]*(?:e|and|y|ou|or|o)?[\s,]*(?:n?[oa]s? |the |el |en |em )?$/i;
      const first = mentions[0];
      const timeFirst = seconds.some((s) => s.end <= first.index && first.index - s.end <= 28 && !/[,;:(]/.test(c.slice(s.end, first.index)));
      const check = (m: (typeof mentions)[number], time: (typeof seconds)[number] | undefined, own: boolean) => {
        if (!time) return;
        const from = own ? Math.min(m.index, time.index) : m.index, to = own ? Math.max(m.end, time.end) : m.end;
        const recorded = facts.balance[m.stage];
        if (recorded == null) add("balance_untested", m.stage, clause, from, to, "");
        else if (!same(cited(time.value!), recorded)) add("balance_time", m.stage, clause, from, to, `${num(recorded)} s`);
      };
      let carried: (typeof seconds)[number] | undefined;
      if (timeFirst) {
        for (let i = 0; i < mentions.length; i++) {
          const m = mentions[i];
          const floor = Math.max(mentions[i - 1]?.end ?? 0, m.index - 40);
          const own = seconds.filter((s) => s.index >= floor && s.end <= m.index).pop();
          const listed = !own && i > 0 && LIST.test(c.slice(mentions[i - 1].end, m.index));
          carried = own ?? (listed ? carried : undefined);
          check(m, carried, !!own);
        }
      } else {
        for (let i = mentions.length - 1; i >= 0; i--) {
          const m = mentions[i];
          const limit = Math.min(mentions[i + 1]?.index ?? c.length, m.end + 70);
          const own = seconds.find((s) => s.index >= m.end && s.end <= limit);
          const listed = !own && mentions[i + 1] && LIST.test(c.slice(m.end, mentions[i + 1].index));
          carried = own ?? (listed ? carried : undefined);
          check(m, carried, !!own);
        }
      }
    }
    const balanceClause = mentions.length > 0 || /equil[ií]brio|\bbalance\b/i.test(c);
    if (hasBalance && balanceClause) {
      // 2. Soma das posições lida como resultado.
      const sum = /\d+(?:[.,]\d+)?\s*(?:s\s*)?(?:de|of|\/)\s*40\s*s\b/i.exec(c) || /(?:som(?:a|ad[oa]s?|ando)|sum(?:med)?|suma(?:do)?)\b[^,]{0,40}?\d+(?:[.,]\d+)?\s*(?:segundos?|seconds?|s\b)/i.exec(c);
      if (sum) add("balance_sum", "balance", clause, sum.index, sum.index + sum[0].length, STAGES.filter((s) => facts.balance[s] != null).map((s) => `${num(facts.balance[s]!)} s`).join(" · "));
      // 3. "Dentro da referência" sem o tandem sustentado.
      const ok = /dentro d[ao]s? (?:faixa de )?refer[eê]ncia|within (?:the )?reference|dentro de la referencia|equil[ií]brio (?:est[aá]tico )?(?:normal|preservado|adequado|[ií]ntegro)|normal balance|balance (?:is )?(?:normal|preserved)|equilibrio (?:normal|conservado)/i.exec(c);
      if (ok && !NEGATED.test(c.slice(0, ok.index))) {
        const before = mentions.filter((m) => m.index < ok.index).pop();
        const tandem = facts.balance.tandem;
        const supported = before ? before.stage === "tandem" && tandem != null && tandem >= facts.threshold : facts.balanceClear;
        if (!supported) add("balance_reference", before?.stage ?? "balance", clause, before?.index ?? ok.index, ok.index + ok[0].length, tandem == null ? "" : `${num(tandem)} s`);
      }
    }

    // 4. TUG e sentar-levantar: segundos citados.
    const tests: Array<{ item: "tug" | "sts5"; re: RegExp; value: number | null }> = [
      { item: "tug", re: /\btug\b|timed up/gi, value: facts.tug },
      { item: "sts5", re: /sentar[\s-]e[\s-]levantar|levantar(?:-se)? da cadeira|chair[- ]?(?:rise|stand)|sit[- ]to[- ]stand|levantarse de la silla|sentarse y levantarse/gi, value: facts.sts5 },
    ];
    const testMentions = tests.flatMap((t) => all(t.re, c).map((m) => ({ ...m, ...t }))).sort((a, b) => a.index - b.index);
    const anchors = [...testMentions.map((m) => m.index), ...mentions.map((m) => m.index)].sort((a, b) => a - b);
    for (const m of testMentions) {
      if (m.value == null) continue;
      const limit = Math.min(anchors.find((a) => a > m.index) ?? c.length, m.end + 60);
      const time = seconds.find((s) => s.index >= m.end && s.end <= limit);
      if (time && !same(cited(time.value!), m.value)) add("value", m.item, clause, m.index, time.end, `${num(m.value)} s`);
    }

    // 5. Dinamometria: tentativas, valores e lado da preensão.
    const gripClause = GRIP.test(c);
    const strengthClause = gripClause || /dinamometr|dynamomet|kgf|for[cç]a|strength|fuerza/i.test(c);
    const rows = gripClause ? gripRows : facts.strength;
    const sides = rows.flatMap((r) => [r.left, r.right]).filter((s) => s.best != null);
    if (strengthClause && sides.length) {
      const counts = sides.map((s) => s.count);
      const countText = sideText(rows, (s) => s.count);
      const single = /tentativa [uú]nica|[uú]nica tentativa|uma (?:s[oó] )?tentativa|single (?:trial|attempt)|one (?:trial|attempt)|[uú]nico intento|intento [uú]nico|un (?:solo )?intento/i.exec(c);
      if (single && !counts.includes(1)) add("trials", "trials", clause, single.index, single.index + single[0].length, countText);
      for (const m of all(/(\d+|duas|dois|tr[eê]s|quatro|cinco|two|three|four|five|dos|tres|cuatro)\s+(?:tentativas|trials|attempts|intentos)/gi, c)) {
        const n = /^\d+$/.test(m.value!) ? Number(m.value) : WORD_COUNT[m.value!.toLowerCase()];
        if (n != null && !counts.includes(n)) add("trials", "trials", clause, m.index, m.end, countText);
      }
    }
    if (gripClause && gripRows.length) {
      const left = gripRows.flatMap((r) => sideSet(r.left)), right = gripRows.flatMap((r) => sideSet(r.right));
      const values = all(KGF, c);
      const sideWords = [...all(/esquerd\w*|\bleft\b|izquierd\w*/gi, c).map((m) => ({ ...m, side: "left" as const })), ...all(/direit\w*|\bright\b|derech\w*/gi, c).map((m) => ({ ...m, side: "right" as const }))];
      const recorded = sideText(gripRows, (s) => s.best);
      const sideFirst = values.length > 0 && sideWords.some((w) => w.end <= values[0].index && values[0].index - w.end <= 45);
      for (const v of values) {
        if (isReference(c, v.index, v.end) || DIFF_BEFORE.test(c.slice(Math.max(0, v.index - 34), v.index))) continue;
        const value = cited(v.value!);
        if (facts.kgfReferences.some((r) => same(value, r))) continue;
        const inLeft = left.some((x) => same(value, x)), inRight = right.some((x) => same(value, x));
        if (!inLeft && !inRight) { add("value", "grip", clause, v.index, v.end, `${recorded} kgf`); continue; }
        // O lado vem antes ("direita 19,4 kgf") ou depois ("19,4 kgf à direita"); a oração segue um só padrão.
        const i = values.indexOf(v);
        const word = sideFirst
          ? sideWords.filter((w) => w.end <= v.index && w.index >= Math.max(values[i - 1]?.end ?? 0, v.index - 45)).sort((a, b) => b.index - a.index)[0]
          : sideWords.filter((w) => w.index >= v.end && w.end <= Math.min(values[i + 1]?.index ?? c.length, v.end + 30)).sort((a, b) => a.index - b.index)[0];
        if (word && (word.side === "left" ? !inLeft : !inRight)) add("side", "grip", clause, Math.min(word.index, v.index), Math.max(word.end, v.end), `${recorded} kgf`);
      }
    }

    // 6. "Não documentado" sobre um dado que existe.
    const counted = sides.length > 0 && sides.every((s) => s.count != null);
    const subjects: Array<{ item: CoherenceItem; re: RegExp; present: boolean; recorded: string }> = [
      { item: "tug", re: /\btug\b|timed up/gi, present: facts.tug != null, recorded: facts.tug != null ? `${num(facts.tug)} s` : "" },
      { item: "sts5", re: tests[1].re, present: facts.sts5 != null, recorded: facts.sts5 != null ? `${num(facts.sts5)} s` : "" },
      { item: "trials", re: /tentativas?|trials?|attempts?|intentos?/gi, present: strengthClause && counted, recorded: sideText(rows, (s) => s.count) },
      { item: "grip", re: /preens\w*|handgrip|\bgrip\b|prensi[oó]n/gi, present: gripRows.length > 0, recorded: gripRows.length ? `${sideText(gripRows, (s) => s.best)} kgf` : "" },
      ...STAGES.map((stage) => ({ item: stage as CoherenceItem, re: POSITION[stage], present: facts.balance[stage] != null, recorded: facts.balance[stage] != null ? `${num(facts.balance[stage]!)} s` : "" })),
      { item: "ortho", re: /ortost\w*|orthostat\w*/gi, present: !!facts.has.ortho, recorded: "" },
      { item: "spo2", re: /satura\w*|spo2/gi, present: !!facts.has.spo2, recorded: "" },
      { item: "rr", re: /frequ[eê]ncia respirat\w*|respiratory rate|frecuencia respirat\w*/gi, present: !!facts.has.rr, recorded: "" },
      { item: "restBp", re: /press[aã]o arterial|blood pressure|presi[oó]n arterial/gi, present: !!facts.has.restBp, recorded: "" },
    ];
    const subjectHits = subjects.flatMap((s) => all(s.re, c).map((m) => ({ ...m, ...s })));
    const negations = [
      ...all(/n[ãa]o (?:foi |foram |fue |fueron )?(?:document|registr|avali|aferi|mensur|medi|realiz|test|inform|evalu)\w*|not (?:documented|recorded|measured|assessed|performed|tested)|no se (?:document|registr|evalu|midi|realiz)\w*/gi, c).map((m) => ({ ...m, forwardOnly: false })),
      ...all(/sem (?:registro|documenta[cç][aã]o|medida|aferi[cç][aã]o|avalia[cç][aã]o)(?: d[eoa]s?)?|n[ãa]o h[áa] (?:registro|documenta[cç][aã]o|medida)(?: d[eoa]s?)?|sin registro(?: de(?:l| la)?)?|no (?:record|documentation|measurement) of/gi, c).map((m) => ({ ...m, forwardOnly: true })),
    ];
    for (const n of negations) {
      const after = subjectHits.filter((s) => s.index >= n.end && s.index - n.end <= 30).sort((a, b) => a.index - b.index)[0];
      const before = n.forwardOnly ? undefined : subjectHits.filter((s) => s.end <= n.index && n.index - s.end <= 25 && !/[,:(]/.test(c.slice(s.end, n.index))).sort((a, b) => b.index - a.index)[0];
      const subject = after ?? before;
      if (subject?.present) add("undocumented", subject.item, clause, Math.min(subject.index, n.index), Math.max(subject.end, n.end), subject.recorded);
    }
  }
  return issues.sort((a, b) => a.start - b.start);
}

/** Instrução de correção para uma nova redação: só os trechos acusados, com o valor dos campos. */
export function coherenceCorrection(issues: CoherenceIssue[]): string {
  if (!issues.length) return "";
  const why: Record<CoherenceKind, string> = {
    balance_time: "time cited for this balance position differs from the recorded field",
    balance_untested: "this balance position was not recorded; do not cite a time or a result for it",
    balance_reference: "balance cannot be called within reference: only a sustained tandem supports that",
    balance_sum: "never sum balance positions; describe each recorded position",
    trials: "number of trials differs from the recorded trials",
    undocumented: "the text says it was not documented, but the field holds a value",
    value: "value cited differs from the recorded field",
    side: "the value belongs to the other side",
  };
  return `\n\nCOHERENCE CHECK — a previous draft contradicted the recorded fields. Write the impression again from the fields; fix every item below and change nothing else in meaning:\n${issues.slice(0, 12).map((i) => `- "${i.excerpt.slice(0, 160)}": ${why[i.kind]}${i.recorded ? ` (recorded: ${i.recorded})` : " (field is blank)"}`).join("\n")}`;
}
