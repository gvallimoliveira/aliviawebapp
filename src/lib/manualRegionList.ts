// Lista de regiões da avaliação manual (sem a figura): grupos e ids que ficam de fora.
// Vive fora do modal para a regra "o que o paciente marca no mapa chega ao profissional" ter teste.
// ─── Body region grouping: proximal → distal, alphabetical within each group ───
export type RegionGroup = { key: string; label_pt: string; label_en: string; ids: string[] };

export const REGION_GROUPS_DEF: { key: string; label_pt: string; label_en: string; match: (id: string) => boolean }[] = [
  { key: "head_neck", label_pt: "Cabeça e Pescoço", label_en: "Head & Neck",
    match: (id) => id.startsWith("head") || id.startsWith("cervical") },
  { key: "trunk", label_pt: "Tronco (Tórax / Abdômen / Coluna)", label_en: "Trunk (Chest / Abdomen / Spine)",
    match: (id) => ["chest", "abdomen", "thoracic"].includes(id) || id.startsWith("lower_back") || id.startsWith("thoracic_") || id.startsWith("lumbar_") },
  { key: "upper_proximal", label_pt: "Membro Superior — Proximal (Ombro / Braço)", label_en: "Upper Limb — Proximal (Shoulder / Arm)",
    match: (id) => id.includes("shoulder") || (id.includes("arm") && !id.includes("forearm")) },
  { key: "upper_distal", label_pt: "Membro Superior — Distal (Cotovelo / Antebraço / Mão)", label_en: "Upper Limb — Distal (Elbow / Forearm / Hand)",
    match: (id) => id.includes("elbow") || id.includes("forearm") || id.includes("hand") },
  { key: "pelvis_hip", label_pt: "Pelve e Quadril (incl. Glúteo)", label_en: "Pelvis & Hip (incl. Gluteal)",
    match: (id) => id.includes("hip") || id.includes("gluteal") || id.includes("sij") || id.includes("sacr") },
  { key: "lower_proximal", label_pt: "Membro Inferior — Proximal (Coxa / Joelho)", label_en: "Lower Limb — Proximal (Thigh / Knee)",
    match: (id) => id.includes("thigh") || id.includes("knee") },
  { key: "lower_distal", label_pt: "Membro Inferior — Distal (Perna / Panturrilha / Tornozelo / Pé)", label_en: "Lower Limb — Distal (Leg / Calf / Ankle / Foot)",
    match: (id) => id.includes("shin") || id.includes("calf") || id.includes("ankle") || id.includes("foot") },
];

/**
 * IDs excluídos da tabela de seleção simplificada (1ª etapa do mapa).
 * Remove vistas laterais (left/right) e duplicatas da vista posterior
 * que já são cobertas pela vista frontal + refinamento anatômico.
 */
export const SIMPLIFIED_EXCLUDED_IDS = new Set<string>([
  // Vista lateral esquerda
  "head_left", "cervical_left", "shoulder_left", "arm_left", "elbow_left",
  "forearm_left", "hand_left", "thoracic_left", "lumbar_left", "hip_left",
  "thigh_left", "knee_left", "shin_left", "ankle_left", "foot_left",
  // Vista lateral direita
  "head_right", "cervical_right", "shoulder_right", "arm_right", "elbow_right",
  "forearm_right", "hand_right", "thoracic_right", "lumbar_right", "hip_right",
  "thigh_right", "knee_right", "shin_right", "ankle_right", "foot_right",
  // Vista posterior — duplicatas de cabeça e membros
  // (mantemos `cervical` da vista posterior, pois "dor cervical" é anatomicamente
  // posterior/postero-lateral; `cervical_front` permanece na lista como
  // "Pescoço (anterior)" para queixas antero-laterais.)
  "head_back",
  // As metades posteriores da coluna (esq./dir.) ficam NA lista: o paciente as marca no
  // mapa e excluí-las fazia a queixa chegar em branco ao profissional.
  "left_shoulder_back", "right_shoulder_back",
  "left_arm_back", "right_arm_back",
  "left_elbow_back", "right_elbow_back",
  "left_forearm_back", "right_forearm_back",
  "left_hand_back", "right_hand_back",
  "left_knee_back", "right_knee_back",
  "left_ankle_back", "right_ankle_back",
  "left_foot_back", "right_foot_back",
]);

/** Regiões de um registro que a lista manual consegue mostrar. */
export const keepManualRegions = (ids: string[]): string[] => ids.filter((id) => !SIMPLIFIED_EXCLUDED_IDS.has(id));

/** Grupo da lista manual em que a região aparece; nulo quando ela não é oferecida. */
export const manualGroupOf = (id: string): string | null =>
  SIMPLIFIED_EXCLUDED_IDS.has(id) ? null : REGION_GROUPS_DEF.find((g) => g.match(id))?.key ?? null;
