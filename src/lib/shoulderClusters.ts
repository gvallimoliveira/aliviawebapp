/**
 * Conjuntos de testes de ombro sugeridos na avaliação manual.
 *
 * 1. Dor subacromial / relacionada ao manguito rotador ("síndrome do impacto"):
 *    cluster de Michener (Hawkins-Kennedy, Neer, arco doloroso, Jobe e rotação
 *    lateral resistida) + procedimento de modificação de sintomas do ombro
 *    (SSMP, Lewis), que orienta a conduta em vez de rotular a estrutura.
 *    Referência: Michener LA et al. (2009) — 3 ou mais positivos entre os 5:
 *    LR+ 2,93; menos de 3: LR− 0,34.
 * 2. Suspeita de lesão labral superior (SLAP): compressão passiva, distração
 *    passiva, uppercut e Yergason. Não há regra de combinação validada; nenhum
 *    teste isolado confirma ou descarta a lesão.
 *
 * Regras puras e determinísticas: sem IA e sem gravação. O resultado é sempre
 * uma hipótese clínica preliminar a ser confirmada pelo profissional.
 */
import type { TestSuggestion } from "./sacroiliacCluster";

type Lang = "pt" | "en" | "es";

export type ShoulderClusterId = "impingement" | "labral";

export interface ShoulderTestSuggestion extends TestSuggestion {
  /** Rótulo curto exibido no selo da sugestão. */
  clusterTag: string;
  clusterId: ShoulderClusterId;
}

const norm = (s: string) =>
  (s || "")
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");

/** Ids de região do mapa de dor que indicam queixa no ombro. */
const SHOULDER_REGION_IDS = [
  "right_shoulder",
  "left_shoulder",
  "right_shoulder_back",
  "left_shoulder_back",
  "shoulder_left",
  "shoulder_right",
  "shoulder_front",
  "shoulder_back",
  "shoulder_side",
  "shoulder",
];

const SHOULDER_KEYWORDS = [
  "ombro",
  "shoulder",
  "hombro",
  "manguito",
  "rotator cuff",
  "supraespin",
  "supraspin",
  "subacromial",
  "glenoumeral",
  "glenohumeral",
];

/**
 * Sinais de texto que levantam suspeita labral. Só valem com queixa de ombro:
 * "estalo" ou "arremesso" sozinhos não dizem de qual articulação se trata.
 */
const LABRAL_KEYWORDS = [
  "slap",
  "labral",
  "labrum",
  "labio glenoid",
  "labrum glenoid",
  "lesao do labio",
  "estalido",
  "estalo",
  "clique",
  "click",
  "clunk",
  "chasquido",
  "ressalto",
  "trava",
  "bloqueio articular",
  "catching",
  "locking",
  "arremess",
  "lancamento",
  "lanzamiento",
  "throw",
  "pitch",
  "saque",
  "luxa",
  "sublux",
  "disloc",
  "instabil",
  "inestabil",
  "unstable",
  "braco estendido",
  "brazo extendido",
  "outstretched",
  "tracao",
  "traccion",
  "traction",
  "biceps",
];

/**
 * Casa o termo só no início de palavra: "tracao" não pode casar "contracao",
 * nem "trava" casar "atravessar".
 */
const hasTerm = (blob: string, terms: string[]) =>
  !!blob && terms.some((k) => new RegExp(`\\b${k.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}`).test(blob));

export interface ShoulderDetectionInput {
  painRegionIds?: string[] | null;
  /** Textos livres: queixa principal, história, agravantes, refinamentos... */
  texts?: (string | null | undefined)[];
  /** O profissional pediu os testes labrais manualmente. */
  labralRequested?: boolean;
}

export interface ShoulderDetection {
  /** Há queixa de ombro: sugere o conjunto de dor subacromial. */
  impingement: boolean;
  /** Queixa de ombro com sinal labral (ou pedido do profissional). */
  labral: boolean;
  /** Queixa de ombro sem sinal labral: os testes labrais ficam a um toque. */
  labralAvailable: boolean;
}

export function detectShoulderClusters({
  painRegionIds,
  texts,
  labralRequested,
}: ShoulderDetectionInput): ShoulderDetection {
  const regions = (painRegionIds || []).map(norm);
  const blob = norm((texts || []).filter(Boolean).join(" \n "));
  const shoulder =
    regions.some((r) => SHOULDER_REGION_IDS.includes(r)) || hasTerm(blob, SHOULDER_KEYWORDS);
  if (!shoulder) return { impingement: false, labral: false, labralAvailable: false };
  const labralSignal = hasTerm(blob, LABRAL_KEYWORDS);
  const labral = labralSignal || !!labralRequested;
  return { impingement: true, labral, labralAvailable: !labralSignal };
}

const LABEL: Record<ShoulderClusterId, Record<Lang, string>> = {
  impingement: {
    pt: "Cluster de Michener + SSMP (dor subacromial)",
    en: "Michener cluster + SSMP (subacromial pain)",
    es: "Clúster de Michener + SSMP (dolor subacromial)",
  },
  labral: {
    pt: "Testes para suspeita de lesão labral (SLAP)",
    en: "Tests for suspected labral tear (SLAP)",
    es: "Pruebas para sospecha de lesión labral (SLAP)",
  },
};

const TAG: Record<ShoulderClusterId, string> = {
  impingement: "Michener",
  labral: "SLAP",
};

export function shoulderClusterLabel(id: ShoulderClusterId, lang: Lang = "pt"): string {
  return LABEL[id][lang] || LABEL[id].pt;
}

const CONTEXT: Record<ShoulderClusterId, Record<Lang, string>> = {
  impingement: {
    pt: "Queixa no ombro",
    en: "Shoulder complaint",
    es: "Queja en el hombro",
  },
  labral: {
    pt: "Sinais compatíveis com suspeita labral",
    en: "Signs compatible with a labral suspicion",
    es: "Signos compatibles con sospecha labral",
  },
};

export function shoulderClusterContext(id: ShoulderClusterId, lang: Lang = "pt"): string {
  return CONTEXT[id][lang] || CONTEXT[id].pt;
}

const HINT: Record<ShoulderClusterId, Record<Lang, string>> = {
  impingement: {
    pt: "3 ou mais testes positivos entre os 5 aumentam a probabilidade de dor subacromial (LR+ 2,93); menos de 3 a reduzem (LR− 0,34) — Michener, 2009. O SSMP não confirma estrutura: mostra qual correção alivia o sintoma e orienta a conduta.",
    en: "Three or more positive tests out of five raise the probability of subacromial pain (LR+ 2.93); fewer than three lower it (LR− 0.34) — Michener, 2009. The SSMP does not confirm a structure: it shows which correction eases the symptom and guides management.",
    es: "Tres o más pruebas positivas de cinco aumentan la probabilidad de dolor subacromial (LR+ 2,93); menos de tres la reducen (LR− 0,34) — Michener, 2009. El SSMP no confirma una estructura: muestra qué corrección alivia el síntoma y orienta la conducta.",
  },
  labral: {
    pt: "Não há combinação validada: um teste positivo reforça a suspeita e um negativo não descarta a lesão, principalmente o Yergason, pouco sensível. Interprete junto com a história (tração, queda com o braço estendido, arremesso, estalido doloroso).",
    en: "There is no validated combination: a positive test strengthens the suspicion and a negative one does not rule the lesion out, especially Yergason, which has low sensitivity. Interpret with the history (traction, fall on an outstretched arm, throwing, painful clicking).",
    es: "No hay combinación validada: una prueba positiva refuerza la sospecha y una negativa no descarta la lesión, sobre todo Yergason, poco sensible. Interprete junto con la historia (tracción, caída con el brazo extendido, lanzamiento, chasquido doloroso).",
  },
};

export function shoulderClusterHint(id: ShoulderClusterId, lang: Lang = "pt"): string {
  return HINT[id][lang] || HINT[id].pt;
}

const LABRAL_OFFER: Record<Lang, { add: string; remove: string }> = {
  pt: { add: "Suspeita de lesão labral? Incluir testes de SLAP", remove: "Remover testes de SLAP" },
  en: { add: "Labral tear suspected? Add SLAP tests", remove: "Remove SLAP tests" },
  es: { add: "¿Sospecha de lesión labral? Incluir pruebas de SLAP", remove: "Quitar pruebas de SLAP" },
};

export function labralOfferLabel(active: boolean, lang: Lang = "pt"): string {
  const l = LABRAL_OFFER[lang] || LABRAL_OFFER.pt;
  return active ? l.remove : l.add;
}

interface TestDef {
  id: string;
  cluster: ShoulderClusterId;
  category: string;
  /** Trechos (sem acento) que identificam o mesmo teste em outro texto. */
  aliases: string[];
  name: Record<Lang, string>;
  rationale: Record<Lang, string>;
}

const TESTS: TestDef[] = [
  {
    id: "hawkins_kennedy",
    cluster: "impingement",
    category: "orthopedic",
    aliases: ["hawkins"],
    name: { pt: "Hawkins-Kennedy", en: "Hawkins-Kennedy", es: "Hawkins-Kennedy" },
    rationale: {
      pt: "Ombro e cotovelo a 90° de flexão, rotação medial passiva; positivo se reproduz a dor.",
      en: "Shoulder and elbow at 90° of flexion, passive internal rotation; positive if it reproduces the pain.",
      es: "Hombro y codo a 90° de flexión, rotación interna pasiva; positivo si reproduce el dolor.",
    },
  },
  {
    id: "neer",
    cluster: "impingement",
    category: "orthopedic",
    aliases: ["neer"],
    name: { pt: "Neer", en: "Neer", es: "Neer" },
    rationale: {
      pt: "Elevação passiva em rotação medial com a escápula estabilizada; positivo se reproduz a dor.",
      en: "Passive elevation in internal rotation with the scapula stabilised; positive if it reproduces the pain.",
      es: "Elevación pasiva en rotación interna con la escápula estabilizada; positivo si reproduce el dolor.",
    },
  },
  {
    id: "painful_arc",
    cluster: "impingement",
    category: "orthopedic",
    aliases: ["arco doloroso", "painful arc", "arco de dor"],
    name: { pt: "Arco doloroso", en: "Painful arc", es: "Arco doloroso" },
    rationale: {
      pt: "Abdução ativa; positivo se a dor surge entre 60° e 120° e alivia fora dessa faixa.",
      en: "Active abduction; positive if pain appears between 60° and 120° and eases outside that range.",
      es: "Abducción activa; positivo si el dolor aparece entre 60° y 120° y alivia fuera de ese rango.",
    },
  },
  {
    id: "jobe",
    cluster: "impingement",
    category: "orthopedic",
    aliases: ["jobe", "empty can", "lata vazia", "lata vacia"],
    name: { pt: "Jobe (lata vazia)", en: "Jobe (empty can)", es: "Jobe (lata vacía)" },
    rationale: {
      pt: "Resistência à elevação a 90° no plano da escápula com rotação medial; positivo se há dor ou fraqueza.",
      en: "Resisted elevation at 90° in the scapular plane with internal rotation; positive if painful or weak.",
      es: "Resistencia a la elevación a 90° en el plano escapular con rotación interna; positivo si hay dolor o debilidad.",
    },
  },
  {
    id: "resisted_external_rotation",
    cluster: "impingement",
    category: "orthopedic",
    aliases: [
      "rotacao lateral resistida",
      "rotacao externa resistida",
      "resisted external rotation",
      "external rotation resist",
      "rotacion externa resistida",
    ],
    name: {
      pt: "Rotação lateral resistida",
      en: "Resisted external rotation",
      es: "Rotación externa resistida",
    },
    rationale: {
      pt: "Braço junto ao corpo e cotovelo a 90°, resistência à rotação lateral; positivo se há dor ou fraqueza.",
      en: "Arm at the side and elbow at 90°, resisted external rotation; positive if painful or weak.",
      es: "Brazo junto al cuerpo y codo a 90°, resistencia a la rotación externa; positivo si hay dolor o debilidad.",
    },
  },
  {
    id: "ssmp",
    cluster: "impingement",
    category: "functional",
    aliases: ["ssmp", "symptom modification", "modificacao de sintomas", "modificacion de sintomas"],
    name: {
      pt: "SSMP — modificação de sintomas do ombro",
      en: "SSMP — shoulder symptom modification",
      es: "SSMP — modificación de síntomas del hombro",
    },
    rationale: {
      pt: "Repita o movimento doloroso corrigindo, em ordem, a cifose torácica, a posição da escápula e a cabeça do úmero; registre qual correção alivia.",
      en: "Repeat the painful movement while correcting, in order, thoracic kyphosis, scapular position and the humeral head; record which correction eases it.",
      es: "Repita el movimiento doloroso corrigiendo, en orden, la cifosis torácica, la posición de la escápula y la cabeza del húmero; registre qué corrección alivia.",
    },
  },
  {
    id: "passive_compression",
    cluster: "labral",
    category: "orthopedic",
    aliases: ["compressao passiva", "passive compression", "compresion pasiva"],
    name: {
      pt: "Compressão passiva",
      en: "Passive compression test",
      es: "Compresión pasiva",
    },
    rationale: {
      pt: "Decúbito lateral, ombro a 30° de abdução em rotação lateral; compressão axial pelo cotovelo levando à extensão. Positivo se há dor ou estalido doloroso.",
      en: "Side-lying, shoulder at 30° of abduction in external rotation; axial compression through the elbow while extending. Positive if painful or with a painful click.",
      es: "Decúbito lateral, hombro a 30° de abducción en rotación externa; compresión axial por el codo llevando a la extensión. Positivo si hay dolor o chasquido doloroso.",
    },
  },
  {
    id: "passive_distraction",
    cluster: "labral",
    category: "orthopedic",
    aliases: ["distracao passiva", "passive distraction", "distraccion pasiva"],
    name: {
      pt: "Distração passiva",
      en: "Passive distraction test",
      es: "Distracción pasiva",
    },
    rationale: {
      pt: "Supino, ombro a 150° de elevação, cotovelo estendido e antebraço supinado; pronação passiva sem rodar o úmero. Positivo se há dor profunda.",
      en: "Supine, shoulder at 150° of elevation, elbow extended and forearm supinated; passive pronation without rotating the humerus. Positive if there is deep pain.",
      es: "Supino, hombro a 150° de elevación, codo extendido y antebrazo supinado; pronación pasiva sin rotar el húmero. Positivo si hay dolor profundo.",
    },
  },
  {
    id: "uppercut",
    cluster: "labral",
    category: "orthopedic",
    aliases: ["uppercut"],
    name: { pt: "Uppercut", en: "Uppercut test", es: "Uppercut" },
    rationale: {
      pt: "Cotovelo a 90°, antebraço supinado e punho fechado; resistência ao soco ascendente em direção ao queixo. Positivo se há dor anterior ou estalido.",
      en: "Elbow at 90°, forearm supinated and fist closed; resisted upward punch towards the chin. Positive if there is anterior pain or a click.",
      es: "Codo a 90°, antebrazo supinado y puño cerrado; resistencia al golpe ascendente hacia el mentón. Positivo si hay dolor anterior o chasquido.",
    },
  },
  {
    id: "yergason",
    cluster: "labral",
    category: "orthopedic",
    aliases: ["yergason"],
    name: { pt: "Yergason", en: "Yergason", es: "Yergason" },
    rationale: {
      pt: "Cotovelo a 90° junto ao corpo, resistência à supinação; positivo se há dor no sulco bicipital. Negativo não descarta a lesão.",
      en: "Elbow at 90° at the side, resisted supination; positive if there is pain in the bicipital groove. A negative result does not rule the lesion out.",
      es: "Codo a 90° junto al cuerpo, resistencia a la supinación; positivo si hay dolor en la corredera bicipital. Negativo no descarta la lesión.",
    },
  },
];

/** Sugestões de um conjunto, já marcadas com o rótulo e o selo curto. */
export function getShoulderClusterSuggestions(
  id: ShoulderClusterId,
  lang: Lang = "pt",
): ShoulderTestSuggestion[] {
  const cluster = shoulderClusterLabel(id, lang);
  return TESTS.filter((t) => t.cluster === id).map((t) => ({
    name: t.name[lang] || t.name.pt,
    category: t.category,
    rationale: t.rationale[lang] || t.rationale.pt,
    cluster,
    clusterTag: TAG[id],
    clusterId: id,
  }));
}

const aliasesOf = (id: ShoulderClusterId) =>
  TESTS.filter((t) => t.cluster === id).flatMap((t) => t.aliases);

/**
 * Junta os conjuntos detectados às demais sugestões, sem repetir o mesmo teste
 * com outro nome (ex.: "Teste de Neer", "Empty can"). Os conjuntos vêm antes.
 */
export function mergeShoulderClusters<T extends TestSuggestion>(
  suggestions: T[],
  detection: Pick<ShoulderDetection, "impingement" | "labral">,
  lang: Lang = "pt",
): (T | ShoulderTestSuggestion)[] {
  const ids: ShoulderClusterId[] = [];
  if (detection.impingement) ids.push("impingement");
  if (detection.labral) ids.push("labral");
  if (ids.length === 0) return suggestions;
  const cluster = ids.flatMap((id) => getShoulderClusterSuggestions(id, lang));
  const aliases = ids.flatMap(aliasesOf);
  const rest = (suggestions || []).filter((s) => {
    const n = norm(s.name);
    return !aliases.some((a) => n.includes(a));
  });
  return [...cluster, ...rest];
}
