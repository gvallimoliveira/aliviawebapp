import { isPreventiveAssessment } from "@/lib/assessmentPurpose";
import { hasSeniorModule } from "@/lib/seniorSynthesis";
import { seniorFrontPage } from "@/lib/seniorPresentation";

/**
 * Agrupamento automático de avaliações em "condições" (casos clínicos).
 *
 * Regra (determinística, sem input do usuário):
 * 1. Cada região de dor é mapeada para um cluster corporal (com lateralidade).
 * 2. A avaliação entra no cluster da região principal (primeira região informada).
 * 3. Dentro do cluster, a avaliação entra no mesmo episódio se estiver a <= 180 dias
 *    da última avaliação do episódio OU se a hipótese for semelhante. Senão, abre
 *    um novo episódio ("Lombar — episódio 2").
 * 4. Sem região de dor (avaliação preventiva ou sem queixa dolorosa), a região
 *    vem das áreas de atenção registradas (historyRegions) e, na falta delas,
 *    das articulações medidas na ADM. Só sem nenhuma pista vai para "Geral".
 *    Essas regiões nunca viram região dolorosa: servem apenas para nomear o card.
 */

export const GENERAL_CONDITION_KEY = "general";
export const EPISODE_GAP_DAYS = 180;
export const INACTIVE_AFTER_DAYS = 90;

type Lang = "pt" | "en" | "es";

interface ClusterDef {
  id: string;
  side?: "right" | "left";
  labels: Record<Lang, string>;
}

const L = (pt: string, en: string, es: string): Record<Lang, string> => ({ pt, en, es });

const CLUSTERS: Record<string, ClusterDef> = {
  lumbar: { id: "lumbar", labels: L("Lombar", "Low back", "Lumbar") },
  cervical: { id: "cervical", labels: L("Cervical", "Neck", "Cervical") },
  thoracic: { id: "thoracic", labels: L("Torácica", "Thoracic spine", "Torácica") },
  head: { id: "head", labels: L("Cabeça", "Head", "Cabeza") },
  chest: { id: "chest", labels: L("Tórax", "Chest", "Tórax") },
  abdomen: { id: "abdomen", labels: L("Abdômen", "Abdomen", "Abdomen") },
  pelvis: { id: "pelvis", labels: L("Pelve / Glúteo", "Pelvis / Gluteal", "Pelvis / Glúteo") },
  shoulder: { id: "shoulder", labels: L("Ombro", "Shoulder", "Hombro") },
  elbow: { id: "elbow", labels: L("Cotovelo", "Elbow", "Codo") },
  wrist: { id: "wrist", labels: L("Punho / Mão", "Wrist / Hand", "Muñeca / Mano") },
  hip: { id: "hip", labels: L("Quadril", "Hip", "Cadera") },
  thigh: { id: "thigh", labels: L("Coxa", "Thigh", "Muslo") },
  knee: { id: "knee", labels: L("Joelho", "Knee", "Rodilla") },
  calf: { id: "calf", labels: L("Panturrilha", "Calf", "Pantorrilla") },
  ankle: { id: "ankle", labels: L("Tornozelo / Pé", "Ankle / Foot", "Tobillo / Pie") },
};

const SIDE_LABEL: Record<"right" | "left", Record<Lang, string>> = {
  right: L("D.", "R.", "D."),
  left: L("E.", "L.", "I."),
};

/** region id -> [clusterId, side?] */
const REGION_TO_CLUSTER: Record<string, [string, ("right" | "left")?]> = {
  head: ["head"],
  neck: ["cervical"],
  cervical: ["cervical"],
  // Metades posteriores: mesma condição da coluna (sem lado), para não partir o histórico.
  cervical_post_left: ["cervical"],
  cervical_post_right: ["cervical"],
  thoracic_post_left: ["thoracic"],
  thoracic_post_right: ["thoracic"],
  lower_back_left: ["lumbar"],
  lower_back_right: ["lumbar"],
  upper_back: ["thoracic"],
  thoracic: ["thoracic"],
  mid_back: ["thoracic"],
  lower_back: ["lumbar"],
  lumbar: ["lumbar"],
  sacrum: ["lumbar"],
  chest: ["chest"],
  abdomen: ["abdomen"],
  pelvis: ["pelvis"],
  right_sij: ["pelvis", "right"],
  left_sij: ["pelvis", "left"],
  right_gluteal: ["pelvis", "right"],
  left_gluteal: ["pelvis", "left"],
  right_shoulder: ["shoulder", "right"],
  left_shoulder: ["shoulder", "left"],
  right_elbow: ["elbow", "right"],
  left_elbow: ["elbow", "left"],
  right_wrist: ["wrist", "right"],
  left_wrist: ["wrist", "left"],
  right_hand: ["wrist", "right"],
  left_hand: ["wrist", "left"],
  right_hip: ["hip", "right"],
  left_hip: ["hip", "left"],
  right_quadriceps: ["thigh", "right"],
  left_quadriceps: ["thigh", "left"],
  right_hamstring: ["thigh", "right"],
  left_hamstring: ["thigh", "left"],
  right_knee: ["knee", "right"],
  left_knee: ["knee", "left"],
  right_calf: ["calf", "right"],
  left_calf: ["calf", "left"],
  right_ankle: ["ankle", "right"],
  left_ankle: ["ankle", "left"],
  right_foot: ["ankle", "right"],
  left_foot: ["ankle", "left"],
};

export interface PainConditionAssessment {
  id: string;
  created_at: string;
  pain_score?: number | null;
  pain_regions?: string[] | null;
  diagnosis?: any;
  final_hypothesis?: string | null;
  status?: string | null;
  type?: string | null;
  archived_at?: string | null;
  [k: string]: any;
}

export interface PainCondition {
  /** chave estável usada no diário de dor e no localStorage */
  key: string;
  clusterId: string;
  side?: "right" | "left";
  episode: number;
  label: string;
  hypothesis?: string;
  assessments: PainConditionAssessment[]; // mais recente primeiro
  firstDate: string;
  lastDate: string;
  latestPainScore: number | null;
  firstPainScore: number | null;
  isActive: boolean;
  /** A avaliação mais recente é de prevenção/acompanhamento sem dor: não há nota de dor a exibir. */
  preventive: boolean;
  /** Presentation only: never changes the saved episode key or assessment membership. */
  functionalSummary?: string;
  attentionAreas?: string;
}

const normalize = (s: string) =>
  s
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();

const STOPWORDS = new Set([
  "de", "da", "do", "dos", "das", "com", "sem", "em", "por", "para", "e", "a", "o", "as", "os",
  "possivel", "provavel", "quadro", "dor", "sindrome", "componente", "the", "of", "with", "pain",
]);

export function hypothesisSimilarity(a?: string | null, b?: string | null): number {
  if (!a || !b) return 0;
  const tok = (s: string) =>
    new Set(normalize(s).split(" ").filter((w) => w.length > 2 && !STOPWORDS.has(w)));
  const ta = tok(a);
  const tb = tok(b);
  if (ta.size === 0 || tb.size === 0) return 0;
  let inter = 0;
  ta.forEach((w) => { if (tb.has(w)) inter++; });
  return inter / Math.min(ta.size, tb.size);
}

export function getAssessmentHypothesis(a: PainConditionAssessment): string | undefined {
  // The functional classification is not a condition: it must never group assessments.
  const v = (a.final_hypothesis || "").trim() || (a.diagnosis?.functionalOnly ? "" : a.diagnosis?.hypothesis) || "";
  return v ? String(v) : undefined;
}

export function resolveCluster(regions?: string[] | null): { clusterId: string; side?: "right" | "left" } | null {
  const list = (regions || []).filter(Boolean);
  for (const r of list) {
    const found = REGION_TO_CLUSTER[r];
    if (found) return { clusterId: found[0], side: found[1] };
  }
  return null;
}

/** Palavras que identificam a articulação medida na ADM (nomes livres, sem acento). */
const ROM_KEYWORDS: Array<[RegExp, string]> = [
  [/cervical|pescoco|neck/, "cervical"],
  [/lombar|lumbar/, "lumbar"],
  [/torac|thorac/, "thoracic"],
  [/ombro|shoulder|hombro/, "shoulder"],
  [/cotovelo|elbow|codo/, "elbow"],
  [/punho|wrist|muneca/, "wrist"],
  [/quadril|hip|cadera/, "hip"],
  [/joelho|knee|rodilla/, "knee"],
  [/tornozelo|ankle|tobillo|dorsiflex/, "ankle"],
];

const isPreventive = (a: PainConditionAssessment) => isPreventiveAssessment(a?.anamnesis_data);

/**
 * Região de acompanhamento da avaliação: dor informada primeiro; sem ela, as
 * áreas de atenção e depois a ADM medida. Uma única região de ADM é exigida
 * para não nomear o card por uma articulação entre várias.
 */
export function resolveAssessmentCluster(a: PainConditionAssessment): { clusterId: string; side?: "right" | "left" } | null {
  const byPain = resolveCluster(a.pain_regions);
  if (byPain) return byPain;
  const history = a?.anamnesis_data?.historyRegions;
  const byHistory = resolveCluster(Array.isArray(history) ? history : null);
  if (byHistory) return byHistory;
  const rom = a?.anamnesis_data?.romTable;
  if (!Array.isArray(rom)) return null;
  const found = new Set<string>();
  for (const row of rom) {
    const joint = typeof row?.joint === "string" ? normalize(row.joint) : "";
    const hit = joint && ROM_KEYWORDS.find(([re]) => re.test(joint));
    if (hit) found.add(hit[1]);
  }
  return found.size === 1 ? { clusterId: [...found][0] } : null;
}

export function clusterLabel(clusterId: string, side: "right" | "left" | undefined, lang: Lang = "pt"): string {
  const def = CLUSTERS[clusterId];
  const base = def ? def.labels[lang] : clusterId;
  return side ? `${base} ${SIDE_LABEL[side][lang]}` : base;
}

const daysBetween = (a: string, b: string) =>
  Math.abs(new Date(a).getTime() - new Date(b).getTime()) / 86400000;

const shortHypothesis = (h?: string) => {
  if (!h) return undefined;
  const clean = h.replace(/\s+/g, " ").trim();
  return clean.length > 46 ? `${clean.slice(0, 44)}…` : clean;
};

/**
 * Agrupa avaliações em condições. Retorna ordenado por atividade mais recente.
 */
export function groupAssessmentsByCondition(
  assessments: PainConditionAssessment[],
  lang: Lang = "pt",
): PainCondition[] {
  const valid = (assessments || []).filter((a) => a && a.id && a.created_at && !a.archived_at);

  // agrupa por cluster+lado
  const buckets = new Map<string, PainConditionAssessment[]>();
  for (const a of valid) {
    const c = resolveAssessmentCluster(a);
    const bucketKey = c ? `${c.clusterId}${c.side ? `-${c.side}` : ""}` : GENERAL_CONDITION_KEY;
    const arr = buckets.get(bucketKey) || [];
    arr.push(a);
    buckets.set(bucketKey, arr);
  }

  const conditions: PainCondition[] = [];
  const now = Date.now();

  for (const [bucketKey, itemsRaw] of buckets.entries()) {
    const items = [...itemsRaw].sort(
      (x, y) => new Date(x.created_at).getTime() - new Date(y.created_at).getTime(),
    );

    // Geral nunca é dividido em episódios
    if (bucketKey === GENERAL_CONDITION_KEY) {
      conditions.push(buildCondition(GENERAL_CONDITION_KEY, GENERAL_CONDITION_KEY, undefined, 1, items, lang, now));
      continue;
    }

    const [clusterId, sideRaw] = bucketKey.split("-");
    const side = (sideRaw as "right" | "left" | undefined) || undefined;

    const episodes: PainConditionAssessment[][] = [];
    for (const a of items) {
      const current = episodes[episodes.length - 1];
      if (!current) {
        episodes.push([a]);
        continue;
      }
      const last = current[current.length - 1];
      const gap = daysBetween(a.created_at, last.created_at);
      const similar =
        hypothesisSimilarity(getAssessmentHypothesis(a), getAssessmentHypothesis(last)) >= 0.5;
      if (gap <= EPISODE_GAP_DAYS || similar) current.push(a);
      else episodes.push([a]);
    }

    episodes.forEach((eps, idx) => {
      const key = `${bucketKey}#${idx + 1}`;
      conditions.push(buildCondition(key, clusterId, side, idx + 1, eps, lang, now, episodes.length > 1));
    });
  }

  return conditions.sort(
    (a, b) => new Date(b.lastDate).getTime() - new Date(a.lastDate).getTime(),
  );
}

function buildCondition(
  key: string,
  clusterId: string,
  side: "right" | "left" | undefined,
  episode: number,
  itemsAsc: PainConditionAssessment[],
  lang: Lang,
  now: number,
  showEpisode = false,
): PainCondition {
  const desc = [...itemsAsc].reverse();
  const latest = desc[0];
  const first = itemsAsc[0];
  const hypothesis = desc.map(getAssessmentHypothesis).find(Boolean);

  const generalLabels: Record<Lang, string> = L("Geral", "General", "General");
  const episodeWord: Record<Lang, string> = L("episódio", "episode", "episodio");

  let label: string;
  if (key === GENERAL_CONDITION_KEY) {
    label = generalLabels[lang];
  } else {
    label = clusterLabel(clusterId, side, lang);
    const short = shortHypothesis(hypothesis);
    if (short) label += ` — ${short}`;
    if (showEpisode) label += ` (${episodeWord[lang]} ${episode})`;
  }

  const preventive = isPreventive(latest);
  const anamnesis = latest.anamnesis_data || {};
  const senior = preventive && hasSeniorModule(anamnesis);
  // An attention site is not the reason for preventive follow-up. Keep the
  // episode identity intact, but name the care context rather than the joint.
  if (preventive) label = senior
    ? L("Acompanhamento funcional e prevenção de quedas", "Functional follow-up and fall prevention", "Seguimiento funcional y prevención de caídas")[lang]
    : L("Acompanhamento e prevenção", "Follow-up and prevention", "Seguimiento y prevención")[lang];
  const attentionRegions = Array.isArray(anamnesis.historyRegions) ? anamnesis.historyRegions : [];
  const attentionAreas = [...new Set(attentionRegions.map((region: string) => {
    const c = resolveCluster([region]);
    return c ? clusterLabel(c.clusterId, c.side, lang) : null;
  }).filter(Boolean))].join(" · ");

  const scored = desc.filter((a) => a.pain_score != null);
  const scoredAsc = itemsAsc.filter((a) => a.pain_score != null);

  return {
    key,
    clusterId,
    side,
    episode,
    label,
    hypothesis,
    assessments: desc,
    firstDate: first.created_at,
    lastDate: latest.created_at,
    latestPainScore: !preventive && scored.length ? (scored[0].pain_score as number) : null,
    firstPainScore: !preventive && scoredAsc.length ? (scoredAsc[0].pain_score as number) : null,
    isActive: (now - new Date(latest.created_at).getTime()) / 86400000 <= INACTIVE_AFTER_DAYS,
    preventive,
    functionalSummary: senior ? seniorFrontPage(anamnesis, lang).summary : undefined,
    attentionAreas: preventive ? attentionAreas || undefined : undefined,
  };
}
