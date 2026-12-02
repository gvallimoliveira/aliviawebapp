// Which psychosocial (yellow flags) instrument the manual assessment offers.
// The catalog holds the full FABQ and its short physical-activity form; they
// overlap, so only one is ever offered and never beside one already in play.

export const PREFERRED_PSYCHOSOCIAL_ID = "fabq_brasil";

export function pickPsychosocialOffer<T extends { id: string }>(
  catalog: T[],
  appliedIds: string[],
  suggestedIds: string[],
): T[] {
  const inPlay = new Set([...appliedIds, ...suggestedIds]);
  if (catalog.some((q) => inPlay.has(q.id))) return [];
  const preferred = catalog.find((q) => q.id === PREFERRED_PSYCHOSOCIAL_ID) ?? catalog[0];
  return preferred ? [preferred] : [];
}
