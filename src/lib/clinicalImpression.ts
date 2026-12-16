export interface ClinicalImpression {
  overview: string;
  therapeuticObjectives: string[];
}

/**
 * Seções geradas (subtítulos do laudo) só valem enquanto o texto é o gerado:
 * depois de editado à mão, o laudo imprime o texto do profissional, nunca as seções antigas.
 */
function withoutStaleSections<T extends Record<string, any>>(impression: T, originalOverview?: string | null): T {
  if ((originalOverview ?? "").trim() === String(impression.overview ?? "").trim()) return impression;
  const { sections: _sections, ...rest } = impression as any;
  return rest as T;
}

/** Save the edited overview while retaining generated objectives. */
export function savedClinicalImpression(overview: string, generated?: ClinicalImpression | null): ClinicalImpression | undefined {
  if (!overview.trim()) return undefined;
  return withoutStaleSections({ ...generated, overview, therapeuticObjectives: generated?.therapeuticObjectives ?? [] }, generated?.overview);
}

/**
 * Impressão clínica escrita ou corrigida pelo profissional no prontuário (sem IA):
 * texto livre e objetivos, um por linha. Texto vazio remove a impressão.
 */
export function editedClinicalImpression(
  current: (ClinicalImpression & Record<string, any>) | null | undefined,
  text: string,
  goals: string,
): (ClinicalImpression & Record<string, any>) | undefined {
  const overview = text.trim();
  if (!overview) return undefined;
  const therapeuticObjectives = [...new Set(goals.split(/\r?\n/).map((line) => line.trim()).filter(Boolean))];
  const unchanged = overview === String(current?.overview ?? "").trim();
  return withoutStaleSections(
    { ...(current || {}), overview, therapeuticObjectives, ...(unchanged ? {} : { editedByProfessional: true }) },
    current?.overview,
  );
}
