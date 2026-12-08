export type View = "front" | "back" | "left" | "right";

export interface ClickableRegion {
  id: string;
  label_pt: string;
  label_en: string;
  /** SVG path data – viewBox 0 0 200 440 */
  d: string;
}

// ─────────────────────────────────────────────────────────────────────────────
// All coordinates are hand-measured against each image using a 20-unit grid
// overlay (viewBox 0 0 200 440). The image is stretched to fill the same
// container as the SVG so coordinates match pixel-perfectly.
// ─────────────────────────────────────────────────────────────────────────────

/** Regiões clicáveis do mapa (o que o editor de debug salva e o paciente toca). */
export const clickableRegionsByView: Record<View, ClickableRegion[]> = {

  // ═══════════════════════════════════════════════════════════════════════════
  // FRONT VIEW
  // ═══════════════════════════════════════════════════════════════════════════
  front: [
    { id: "head", label_pt: "Cabeça", label_en: "Head",
      d: "M100,6 C86,6 78,14 78,24 C78,32 84,38 92,40 L108,40 C116,38 122,32 122,24 C122,14 114,6 100,6Z" },
    { id: "cervical_front", label_pt: "Pescoço (anterior)", label_en: "Neck (anterior)",
      d: "M84,58 L109,58 L112,75 L84,77 Z" },
    { id: "right_shoulder", label_pt: "Ombro Direito", label_en: "Right Shoulder",
      d: "M72,71 L76,72 C62,70 40,85 40,104 L59,103 C60,80 69,77 76,70 L78,70 Z" },
    { id: "left_shoulder", label_pt: "Ombro Esquerdo", label_en: "Left Shoulder",
      d: "M143,81 L151,87 C141,83 159,93 158,105 L138,107 C142,93 133,84 141,85 L136,79 Z" },
    { id: "chest", label_pt: "Tórax / Peitoral", label_en: "Chest",
      d: "M84,76 L104,81 L122,81 L132,80 L129,146 L69,141 L68,80 L78,78 Z" },
    { id: "right_arm", label_pt: "Braço Direito", label_en: "Right Arm",
      d: "M44,108 L58,105 L55,155 L41,150 Z" },
    { id: "left_arm", label_pt: "Braço Esquerdo", label_en: "Left Arm",
      d: "M137,114 L157,105 L161,150 L143,156 Z" },
    { id: "right_elbow", label_pt: "Cotovelo Direito", label_en: "Right Elbow",
      d: "M38,138 L52,142 L48,164 L34,160Z" },
    { id: "left_elbow", label_pt: "Cotovelo Esquerdo", label_en: "Left Elbow",
      d: "M148,142 L162,138 L166,160 L152,164Z" },
    { id: "right_forearm", label_pt: "Antebraço Direito", label_en: "Right Forearm",
      d: "M34,160 L48,164 L42,220 L28,216Z" },
    { id: "left_forearm", label_pt: "Antebraço Esquerdo", label_en: "Left Forearm",
      d: "M152,164 L166,160 L172,216 L158,220Z" },
    { id: "right_hand", label_pt: "Mão Direita", label_en: "Right Hand",
      d: "M21,210 L42,220 L38,250 C34,256 28,256 24,252 C8,241 4,221 17,214 Z" },
    { id: "left_hand", label_pt: "Mão Esquerda", label_en: "Left Hand",
      d: "M158,220 L182,208 L193,223 C196,247 178,252 174,256 C175,254 171,246 171,247 Z" },
    { id: "abdomen", label_pt: "Abdômen", label_en: "Abdomen",
      d: "M66,129 L129,130 L129,187 L69,187 Z" },
    { id: "right_hip", label_pt: "Quadril Direito", label_en: "Right Hip",
      d: "M69,178 L94,200 L95,227 L65,205 Z" },
    { id: "left_hip", label_pt: "Quadril Esquerdo", label_en: "Left Hip",
      d: "M102,200 L129,178 L133,207 L102,228 Z" },
    { id: "right_thigh_ant", label_pt: "Coxa Anterior Dir.", label_en: "Right Anterior Thigh",
      d: "M60,213 L93,216 L94,284 L64,278 Z" },
    { id: "left_thigh_ant", label_pt: "Coxa Anterior Esq.", label_en: "Left Anterior Thigh",
      d: "M103,222 L137,215 L136,278 L106,284 Z" },
    { id: "right_knee", label_pt: "Joelho Direito", label_en: "Right Knee",
      d: "M69,287 L94,284 L99,315 L72,311 Z" },
    { id: "left_knee", label_pt: "Joelho Esquerdo", label_en: "Left Knee",
      d: "M107,289 L133,291 L134,306 L108,310 Z" },
    { id: "right_shin", label_pt: "Canela Direita", label_en: "Right Shin",
      d: "M72,315 L92,310 L100,382 L86,378 Z" },
    { id: "left_shin", label_pt: "Canela Esquerda", label_en: "Left Shin",
      d: "M108,310 L134,306 L121,376 L104,385 Z" },
    { id: "right_ankle", label_pt: "Tornozelo Direito", label_en: "Right Ankle",
      d: "M85,380 L103,383 L99,399 L86,396 Z" },
    { id: "left_ankle", label_pt: "Tornozelo Esquerdo", label_en: "Left Ankle",
      d: "M103,379 L120,381 L122,393 L105,400 Z" },
    { id: "right_foot", label_pt: "Pé Direito", label_en: "Right Foot",
      d: "M84,393 L96,394 L98,417 C91,427 74,422 76,420 C77,414 70,409 78,401 Z" },
    { id: "left_foot", label_pt: "Pé Esquerdo", label_en: "Left Foot",
      d: "M107,394 L117,388 L127,400 C127,413 130,417 130,420 C126,422 116,429 108,416 Z" },
  ],

  // ═══════════════════════════════════════════════════════════════════════════
  // BACK VIEW
  // ═══════════════════════════════════════════════════════════════════════════
  back: [
    { id: "head_back", label_pt: "Cabeça (post.)", label_en: "Head (post.)",
      d: "M97,14 C86,14 78,14 78,22 C74,41 78,51 89,57 L111,52 C116,36 116,32 111,27 C113,20 108,17 100,15 Z" },
    // Coluna posterior dividida na linha média (x=98): esquerda do paciente = esquerda da imagem.
    { id: "cervical_post_left", label_pt: "Cervical Esq. (post.)", label_en: "L. Cervical (post.)",
      d: "M81,53 L98,54 L98,82 L79,82 Z" },
    { id: "cervical_post_right", label_pt: "Cervical Dir. (post.)", label_en: "R. Cervical (post.)",
      d: "M98,54 L109,55 L114,82 L98,82 Z" },
    { id: "left_shoulder_back", label_pt: "Ombro Esq. (post.)", label_en: "L. Shoulder (post.)",
      d: "M55,87 L59,97 C54,82 41,91 38,117 L60,118 C60,80 66,94 59,89 L62,94 Z" },
    { id: "right_shoulder_back", label_pt: "Ombro Dir. (post.)", label_en: "R. Shoulder (post.)",
      d: "M128,78 L138,86 C145,82 144,91 153,124 L127,115 C137,86 117,95 133,80 L122,83 Z" },
    { id: "thoracic_post_left", label_pt: "Torácica Esq.", label_en: "L. Thoracic",
      d: "M98,81 L98,146 L64,146 L61,86 L76,80 L96,81 Z" },
    { id: "thoracic_post_right", label_pt: "Torácica Dir.", label_en: "R. Thoracic",
      d: "M98,81 L110,80 L119,81 L132,80 L131,147 L98,146 Z" },
    { id: "lower_back_left", label_pt: "Lombar Esq.", label_en: "L. Lower Back",
      d: "M67,152 L98,152 L98,188 L69,187 Z" },
    { id: "lower_back_right", label_pt: "Lombar Dir.", label_en: "R. Lower Back",
      d: "M98,152 L129,152 L131,189 L98,188 Z" },
    { id: "left_sij", label_pt: "Sacroilíaca Esquerda", label_en: "Left Sacroiliac (SIJ)",
      d: "M87,188 L99,188 L99,210 L91,205 Z" },
    { id: "right_sij", label_pt: "Sacroilíaca Direita", label_en: "Right Sacroiliac (SIJ)",
      d: "M101,188 L113,188 L109,205 L101,210 Z" },
    { id: "sacrum", label_pt: "Sacro / Cóccix", label_en: "Sacrum / Coccyx",
      d: "M94,192 L106,192 L104,216 L96,216 Z" },
    { id: "left_arm_back", label_pt: "Braço Esq. (post.)", label_en: "L. Arm (post.)",
      d: "M38,117 L56,127 L53,167 L34,156 Z" },
    { id: "right_arm_back", label_pt: "Braço Dir. (post.)", label_en: "R. Arm (post.)",
      d: "M131,106 L157,112 L159,154 L141,156 Z" },
    { id: "left_elbow_back", label_pt: "Cotovelo Esq. (post.)", label_en: "L. Elbow (post.)",
      d: "M34,155 L55,167 L50,183 L29,176 Z" },
    { id: "right_elbow_back", label_pt: "Cotovelo Dir. (post.)", label_en: "R. Elbow (post.)",
      d: "M137,149 L159,146 L166,160 L145,173 Z" },
    { id: "left_forearm_back", label_pt: "Antebraço Esq. (post.)", label_en: "L. Forearm (post.)",
      d: "M34,160 L48,164 L42,220 L28,216Z" },
    { id: "right_forearm_back", label_pt: "Antebraço Dir. (post.)", label_en: "R. Forearm (post.)",
      d: "M152,164 L166,160 L172,216 L158,220Z" },
    { id: "left_hand_back", label_pt: "Mão Esq. (post.)", label_en: "L. Hand (post.)",
      d: "M28,216 L33,228 L26,255 C34,256 19,261 24,252 C0,252 0,234 13,221 Z" },
    { id: "right_hand_back", label_pt: "Mão Dir. (post.)", label_en: "R. Hand (post.)",
      d: "M158,220 L172,216 L195,234 C193,250 192,257 174,256 C170,256 164,256 174,251 Z" },
    { id: "left_gluteal", label_pt: "Glúteo Esquerdo", label_en: "Left Gluteal",
      d: "M69,188 L97,190 L100,210 C96,218 83,250 70,234 C54,231 68,204 68,194 Z" },
    { id: "right_gluteal", label_pt: "Glúteo Direito", label_en: "Right Gluteal",
      d: "M101,190 L125,186 L132,194 C132,204 134,230 125,236 C107,230 104,240 100,210 Z" },
    { id: "left_thigh_post", label_pt: "Coxa Posterior Esq.", label_en: "L. Posterior Thigh",
      d: "M59,237 C74,239 83,239 92,240 L97,242 L95,304 L67,301 Z" },
    { id: "right_thigh_post", label_pt: "Coxa Posterior Dir.", label_en: "R. Posterior Thigh",
      d: "M98,241 L106,239 C121,242 128,240 134,238 L127,301 L102,297 Z" },
    { id: "left_knee_back", label_pt: "Joelho Esq. (post.)", label_en: "L. Knee (post.)",
      d: "M67,293 L95,293 L92,310 L66,306 Z" },
    { id: "right_knee_back", label_pt: "Joelho Dir. (post.)", label_en: "R. Knee (post.)",
      d: "M100,291 L124,288 L124,311 L102,310 Z" },
    { id: "left_calf", label_pt: "Panturrilha Esquerda", label_en: "Left Calf",
      d: "M69,315 L92,310 L88,380 L84,379 Z" },
    { id: "right_calf", label_pt: "Panturrilha Direita", label_en: "Right Calf",
      d: "M103,319 L126,313 L114,377 L103,379 Z" },
    { id: "left_ankle_back", label_pt: "Tornozelo Esq. (post.)", label_en: "L. Ankle (post.)",
      d: "M70,376 L88,380 L86,396 L68,392Z" },
    { id: "right_ankle_back", label_pt: "Tornozelo Dir. (post.)", label_en: "R. Ankle (post.)",
      d: "M112,380 L130,376 L132,392 L114,396Z" },
    { id: "left_foot_back", label_pt: "Pé Esq. (post.)", label_en: "L. Foot (post.)",
      d: "M88,392 L93,389 L90,431 C80,420 74,422 82,420 C70,416 75,408 83,398 Z" },
    { id: "right_foot_back", label_pt: "Pé Dir. (post.)", label_en: "R. Foot (post.)",
      d: "M103,386 L108,397 L117,403 C117,409 110,420 117,419 C104,435 101,430 97,410 Z" },
  ],

  // ═══════════════════════════════════════════════════════════════════════════
  // LEFT LATERAL VIEW
  // ═══════════════════════════════════════════════════════════════════════════
  left: [
    { id: "head_left", label_pt: "Cabeça (lat. esq.)", label_en: "Head (left)",
      d: "M81,16 C81,19 76,12 52,24 C53,43 64,45 80,52 L97,52 C109,46 115,35 110,24 C98,21 91,18 89,16 Z" },
    { id: "cervical_left", label_pt: "Cervical (lat. esq.)", label_en: "Cervical (left)",
      d: "M69,58 L100,55 L95,74 L65,80 Z" },
    { id: "shoulder_left", label_pt: "Ombro Esquerdo (lat.)", label_en: "Left Shoulder (lat.)",
      d: "M103,74 L115,82 L118,94 L121,111 L96,115 L67,118 L72,90 L77,78 Z" },
    { id: "arm_left", label_pt: "Braço (lat. esq.)", label_en: "Arm (left lat.)",
      d: "M87,118 L119,112 L143,136 L116,154 Z" },
    { id: "elbow_left", label_pt: "Cotovelo (lat. esq.)", label_en: "Elbow (left lat.)",
      d: "M126,148 L150,144 L157,155 L154,164 Z" },
    { id: "forearm_left", label_pt: "Antebraço (lat. esq.)", label_en: "Forearm (left lat.)",
      d: "M121,166 L153,160 L156,213 L122,214 Z" },
    { id: "hand_left", label_pt: "Mão (lat. esq.)", label_en: "Hand (left lat.)",
      d: "M121,205 L148,199 L167,235 C165,243 156,246 152,249 C138,249 128,250 110,235 Z" },
    { id: "thoracic_left", label_pt: "Torácica (lat. esq.)", label_en: "Thoracic (left)",
      d: "M93,130 L95,152 L69,159 L57,128 Z" },
    { id: "lumbar_left", label_pt: "Lombar (lat. esq.)", label_en: "Lumbar (left)",
      d: "M63,159 L91,156 L98,183 L60,184 Z" },

    { id: "hip_left", label_pt: "Quadril (lat. esq.)", label_en: "Hip (left lat.)",
      d: "M19,185 L94,186 L105,230 L26,223 Z" },
    { id: "thigh_left", label_pt: "Coxa (lat. esq.)", label_en: "Thigh (left lat.)",
      d: "M12,223 L87,217 L84,288 L35,287 Z" },
    { id: "knee_left", label_pt: "Joelho (lat. esq.)", label_en: "Knee (left lat.)",
      d: "M33,290 L86,286 L86,308 L40,311 Z" },
    { id: "shin_left", label_pt: "Perna (lat. esq.)", label_en: "Leg (left lat.)",
      d: "M43,307 L93,299 L92,394 L51,391 Z" },
    { id: "ankle_left", label_pt: "Tornozelo (lat. esq.)", label_en: "Ankle (left lat.)",
      d: "M74,380 L124,380 L122,396 L76,396Z" },
    { id: "foot_left", label_pt: "Pé (lat. esq.)", label_en: "Foot (left lat.)",
      d: "M70,387 L89,385 L96,397 C109,403 102,412 99,413 C93,412 81,414 56,410 C32,410 20,423 16,400 Z" },

  ],

  // ═══════════════════════════════════════════════════════════════════════════
  // RIGHT LATERAL VIEW
  // ═══════════════════════════════════════════════════════════════════════════
  right: [
    { id: "head_right", label_pt: "Cabeça (lat. dir.)", label_en: "Head (right)",
      d: "M98,24 C91,24 80,25 76,22 C74,32 68,43 75,54 L124,42 C130,38 134,30 132,22 C124,26 119,23 105,21 Z" },
    { id: "cervical_right", label_pt: "Cervical (lat. dir.)", label_en: "Cervical (right)",
      d: "M82,59 L106,65 L102,84 L81,75 Z" },
    { id: "shoulder_right", label_pt: "Ombro Direito (lat.)", label_en: "Right Shoulder (lat.)",
      d: "M80,80 L95,92 L109,99 L103,118 L82,130 L54,118 L59,101 L65,88 Z" },
    { id: "arm_right", label_pt: "Braço (lat. dir.)", label_en: "Arm (right lat.)",
      d: "M60,112 L88,130 L60,156 L34,136 Z" },
    { id: "elbow_right", label_pt: "Cotovelo (lat. dir.)", label_en: "Elbow (right lat.)",
      d: "M31,148 L48,149 L57,175 L29,168 Z" },
    { id: "forearm_right", label_pt: "Antebraço (lat. dir.)", label_en: "Forearm (right lat.)",
      d: "M25,171 L57,175 L47,222 L26,214 Z" },
    { id: "hand_right", label_pt: "Mão (lat. dir.)", label_en: "Hand (right lat.)",
      d: "M26,214 L42,218 L56,255 C34,254 28,254 22,250 C18,244 20,234 24,220 Z" },
    { id: "thoracic_right", label_pt: "Torácica (lat. dir.)", label_en: "Thoracic (right)",
      d: "M97,112 L109,110 L112,153 L85,145 Z" },
    { id: "lumbar_right", label_pt: "Lombar (lat. dir.)", label_en: "Lumbar (right)",
      d: "M69,152 L98,153 L107,193 L67,194 Z" },
    { id: "hip_right", label_pt: "Quadril (lat. dir.)", label_en: "Hip (right lat.)",
      d: "M78,186 L121,199 L141,228 L63,233 Z" },
    { id: "thigh_right", label_pt: "Coxa (lat. dir.)", label_en: "Thigh (right lat.)",
      d: "M69,229 L130,216 L128,295 L83,296 Z" },
    { id: "knee_right", label_pt: "Joelho (lat. dir.)", label_en: "Knee (right lat.)",
      d: "M80,294 L120,299 L116,323 L71,318 Z" },
    { id: "shin_right", label_pt: "Perna (lat. dir.)", label_en: "Leg (right lat.)",
      d: "M72,310 L108,324 L100,402 L65,399 Z" },
    { id: "ankle_right", label_pt: "Tornozelo (lat. dir.)", label_en: "Ankle (right lat.)",
      d: "M76,380 L124,380 L122,396 L74,396Z" },
    { id: "foot_right", label_pt: "Pé (lat. dir.)", label_en: "Foot (right lat.)",
      d: "M76,402 L109,410 L126,414 C132,414 128,420 120,424 C108,428 90,426 67,430 C68,414 64,406 68,400 Z" },
  ],
};

/**
 * Regiões inteiras da coluna posterior. Deixaram de ser clicáveis no mapa (foram
 * divididas em esquerda/direita), mas seguem válidas: avaliações antigas, a lista
 * da avaliação manual (ao lado das metades, para dor central ou bilateral) e importações externas as usam.
 */
export const wholeSpineRegions: ClickableRegion[] = [
  { id: "cervical", label_pt: "Cervical (posterior)", label_en: "Cervical (posterior)",
    d: "M81,53 L109,55 L114,82 L79,82 Z" },
  { id: "thoracic", label_pt: "Torácica", label_en: "Thoracic",
    d: "M96,81 L110,80 L119,81 L132,80 L131,147 L62,145 L56,88 L76,80 Z" },
  { id: "lower_back", label_pt: "Lombar", label_en: "Lower Back",
    d: "M67,152 L129,152 L131,189 L69,187 Z" },
];

/** Região inteira → [metade esquerda, metade direita]. */
export const SPINE_HALVES: Record<string, [string, string]> = {
  cervical: ["cervical_post_left", "cervical_post_right"],
  thoracic: ["thoracic_post_left", "thoracic_post_right"],
  lower_back: ["lower_back_left", "lower_back_right"],
};

const HALF_TO_WHOLE: Record<string, string> = Object.fromEntries(
  Object.entries(SPINE_HALVES).flatMap(([whole, halves]) => halves.map((h) => [h, whole])),
);

/** Metade posterior da coluna → região inteira; demais ids voltam nulos. */
export const spineWholeOf = (id: string): string | null => HALF_TO_WHOLE[id] ?? null;

/** Ids que não convivem com este na mesma seleção: a região inteira para uma metade, as metades para a inteira. */
export const spineCounterparts = (id: string): string[] => {
  const whole = HALF_TO_WHOLE[id];
  return whole ? [whole] : SPINE_HALVES[id] ?? [];
};

/** Troca a região inteira pelas duas metades, para o mapa clicável. Devolve a mesma lista quando nada muda. */
export function expandWholeSpineRegions(ids: string[]): string[] {
  if (!ids.some((id) => SPINE_HALVES[id])) return ids;
  return Array.from(new Set(ids.flatMap((id) => SPINE_HALVES[id] ?? [id])));
}

/** Todas as regiões conhecidas (clicáveis + inteiras da coluna): rótulos e desenho de qualquer registro. */
export const regionsByView: Record<View, ClickableRegion[]> = {
  ...clickableRegionsByView,
  back: [...wholeSpineRegions, ...clickableRegionsByView.back],
};

/** Helper to get all regions across all views for chip display */
export function getAllRegions(): Record<string, { label_pt: string; label_en: string }> {
  const all: Record<string, { label_pt: string; label_en: string }> = {};
  for (const view of Object.values(regionsByView)) {
    for (const region of view) {
      all[region.id] = { label_pt: region.label_pt, label_en: region.label_en };
    }
  }
  return all;
}
