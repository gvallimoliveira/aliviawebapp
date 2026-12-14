// Pain score rules shared by the manual assessment.
// With a single marked region there is nothing to tell apart: the general
// intensity IS that region's score, so the form asks it only once.
// A score is null until the professional sets it: the scale starts empty and
// "no pain" is an explicit 0, never a default.

type Scores = Record<string, number>;

/** Keeps the lone region's score equal to the general intensity.
 *  Returns the same object when nothing changes (safe inside setState). */
export function syncSingleRegionScore(regions: string[], general: number | null, perRegion: Scores): Scores {
  if (regions.length !== 1 || general == null) return perRegion;
  const only = regions[0];
  if (perRegion[only] === general) return perRegion;
  return { ...perRegion, [only]: general };
}

/** General intensity shown when a saved assessment is opened: a single region
 *  keeps the score already recorded for it, so history is not rewritten. */
export function generalScoreOnLoad(rowScore: unknown, regions: string[], perRegion: Scores | null | undefined): number | null {
  if (regions.length === 1) {
    const saved = perRegion?.[regions[0]];
    if (typeof saved === "number" && Number.isFinite(saved)) return saved;
  }
  return typeof rowScore === "number" && Number.isFinite(rowScore) ? rowScore : null;
}

/** Score saved on the assessment row: the general intensity for zero or one
 *  region, the highest regional score when several regions were rated. */
export function aggregatePainScore(regions: string[], general: number | null, perRegion: Scores): number | null {
  if (regions.length <= 1) return general;
  const vals = regions.map((r) => perRegion[r]).filter((v): v is number => typeof v === "number");
  return vals.length > 0 ? Math.max(...vals) : general;
}
