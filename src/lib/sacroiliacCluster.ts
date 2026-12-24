/**
 * Cluster de Laslett para dor sacroilíaca.
 *
 * Regra clínica: quando a avaliação manual descreve dor/incômodo na região
 * sacroilíaca (sacro, pelve posterior, glúteo, lombar baixa, crista ilíaca
 * posterior / "dor abaixo de L5"), sugerir o cluster de provocação de Laslett.
 *
 * A regra e os números ficam só em `laslettCluster.ts` (2 de 4 testes; Gaenslen
 * direito e esquerdo são opcionais e abrem a regra de 3 de 6). Aqui ficam o
 * gatilho e os textos de apoio da tela.
 */

export interface TestSuggestion {
  name: string;
  category: string;
  rationale: string;
  cluster?: string;
}

import type { LaslettTestId } from "./laslettCluster";

type Lang = "pt" | "en" | "es";

/** Ids de região do mapa de dor que levantam suspeita sacroilíaca. */
const SIJ_REGION_IDS = [
  "sacrum",
  "pelvis",
  "sij",
  "right_sij",
  "left_sij",
  "right_gluteal",
  "left_gluteal",
  "gluteal",
  "lower_back",
  "lower_back_left",
  "lower_back_right",
  "lumbar",
  "right_hip",
  "left_hip",
];

/** Termos livres (queixa, história, refinamentos, texto de testes). */
const SIJ_KEYWORDS = [
  "sacroil",
  "sacro-il",
  "sij",
  "sacro",
  "gluteo",
  "gluteal",
  "nadega",
  "nadegas",
  "pelve",
  "pelvis",
  "buttock",
  "crista iliaca",
  "iliac crest",
  "eips",
  "psis",
  "lombar baixa",
  "low lumbar",
  "abaixo de l5",
  "below l5",
  "articulacao sacroiliaca",
  "sacroiliac",
];

const norm = (s: string) =>
  (s || "")
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");

export interface SijDetectionInput {
  painRegionIds?: string[] | null;
  /** Textos livres: queixa principal, história, refinamentos, agravantes... */
  texts?: (string | null | undefined)[];
}

/** Detecta suspeita de dor sacroilíaca a partir das regiões e do texto livre. */
export function detectSacroiliacPain({ painRegionIds, texts }: SijDetectionInput): boolean {
  const regions = (painRegionIds || []).map(norm);
  if (regions.some((r) => SIJ_REGION_IDS.includes(r))) return true;

  const blob = norm((texts || []).filter(Boolean).join(" \n "));
  if (!blob) return false;
  return SIJ_KEYWORDS.some((k) => blob.includes(k));
}

const CLUSTER_LABEL: Record<Lang, string> = {
  pt: "Cluster de Laslett (sacroilíaca)",
  en: "Laslett cluster (sacroiliac)",
  es: "Clúster de Laslett (sacroilíaca)",
};

export function sacroiliacClusterLabel(lang: Lang = "pt"): string {
  return CLUSTER_LABEL[lang] || CLUSTER_LABEL.pt;
}

/** Como aplicar cada teste; Gaenslen direito e esquerdo usam o mesmo texto. */
const HELP: Record<"distraction" | "thighThrust" | "compression" | "sacralThrust" | "gaenslen", Record<Lang, string>> = {
  distraction: {
    pt: "Pressão póstero-lateral nas EIAS em supino; distração anterior da sacroilíaca. Teste mais específico do cluster.",
    en: "Postero-lateral pressure on the ASIS in supine; anterior SIJ distraction. Most specific test of the cluster.",
    es: "Presión póstero-lateral en las EIAS en supino; distracción anterior de la sacroilíaca. Prueba más específica del clúster.",
  },
  thighThrust: {
    pt: "Cisalhamento póstero-anterior pelo fêmur, quadril a 90°. Teste mais sensível do cluster.",
    en: "Postero-anterior shear through the femur, hip at 90°. Most sensitive test of the cluster.",
    es: "Cizallamiento póstero-anterior a través del fémur, cadera a 90°. Prueba más sensible del clúster.",
  },
  compression: {
    pt: "Compressão medial do ilíaco em decúbito lateral.",
    en: "Medial compression of the ilium in side-lying.",
    es: "Compresión medial del ilíaco en decúbito lateral.",
  },
  sacralThrust: {
    pt: "Pressão ântero-posterior no centro do sacro em prono.",
    en: "Antero-posterior pressure over the mid-sacrum in prone.",
    es: "Presión ántero-posterior sobre el centro del sacro en prono.",
  },
  gaenslen: {
    pt: "Torção pélvica com um quadril em hiperextensão e o outro em flexão.",
    en: "Pelvic torsion with one hip hyperextended and the other flexed.",
    es: "Torsión pélvica con una cadera en hiperextensión y la otra en flexión.",
  },
};

export function laslettTestHelp(id: LaslettTestId, lang: Lang = "pt"): string {
  const key = id === "gaenslenRight" || id === "gaenslenLeft" ? "gaenslen" : id;
  return HELP[key][lang] || HELP[key].pt;
}

const HINT: Record<Lang, string> = {
  pt: "Positivo = reproduz a dor conhecida do paciente, não qualquer desconforto. Pode parar quando 2 testes forem positivos.",
  en: "Positive = reproduces the patient's familiar pain, not any discomfort. You may stop when 2 tests are positive.",
  es: "Positivo = reproduce el dolor conocido del paciente, no cualquier molestia. Puede parar cuando 2 pruebas sean positivas.",
};

export function sacroiliacClusterHint(lang: Lang = "pt"): string {
  return HINT[lang] || HINT.pt;
}

const CONTEXT: Record<Lang, string> = {
  pt: "Dor referida na região sacroilíaca/glútea",
  en: "Pain reported in the sacroiliac/gluteal region",
  es: "Dolor referido en la región sacroilíaca/glútea",
};
export const sacroiliacClusterContext = (lang: Lang = "pt"): string => CONTEXT[lang] || CONTEXT.pt;

const GAENSLEN_OFFER: Record<Lang, [string, string]> = {
  pt: ["Adicionar Gaenslen (D e E)", "Remover Gaenslen"],
  en: ["Add Gaenslen (R and L)", "Remove Gaenslen"],
  es: ["Añadir Gaenslen (D e I)", "Quitar Gaenslen"],
};
export const gaenslenOfferLabel = (shown: boolean, lang: Lang = "pt"): string => (GAENSLEN_OFFER[lang] || GAENSLEN_OFFER.pt)[shown ? 1 : 0];

/** Nomes pelos quais uma sugestão da IA repetiria um teste do bloco. */
const CLUSTER_NAMES = ["distracao", "distraction", "distraccion", "gapping", "thigh thrust", "compressao pelvica", "pelvic compression", "compresion pelvica", "sacral thrust", "gaenslen"];

/**
 * Com o cluster em tela (bloco próprio de registro), retira das sugestões da IA
 * os testes que ele já oferece; nada é acrescentado à lista.
 */
export function mergeSacroiliacCluster(
  aiSuggestions: TestSuggestion[],
  detected: boolean,
  _lang: Lang = "pt",
): TestSuggestion[] {
  if (!detected) return aiSuggestions;
  return (aiSuggestions || []).filter((s) => {
    const n = norm(s.name);
    // "Distração cervical" é outro teste: só sai o que provoca a pelve.
    return /cervic/.test(n) || !CLUSTER_NAMES.some((c) => n.includes(c));
  });
}
