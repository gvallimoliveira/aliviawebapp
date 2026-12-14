import { describe, expect, it } from "vitest";
import { aggregatePainScore, generalScoreOnLoad, syncSingleRegionScore } from "@/lib/regionPainScores";
import { pickPsychosocialOffer } from "@/lib/psychosocialOffer";
import { PSYCHOSOCIAL_QUESTIONNAIRES } from "@/data/specialtyQuestionnaires";

describe("manual assessment pain score with one region", () => {
  it("uses the general intensity as the single region's score", () => {
    expect(syncSingleRegionScore(["right_shoulder"], 7, { right_shoulder: 5 })).toEqual({ right_shoulder: 7 });
    expect(aggregatePainScore(["right_shoulder"], 7, { right_shoulder: 5 })).toBe(7);
  });
  it("leaves separate scores alone when several regions are marked", () => {
    const scores = { right_shoulder: 5, neck: 8 };
    expect(syncSingleRegionScore(["right_shoulder", "neck"], 7, scores)).toBe(scores);
    expect(aggregatePainScore(["right_shoulder", "neck"], 7, scores)).toBe(8);
  });
  it("opens a saved single-region assessment with the score recorded for that region", () => {
    expect(generalScoreOnLoad(7, ["right_shoulder"], { right_shoulder: 5 })).toBe(5);
    expect(generalScoreOnLoad(7, ["right_shoulder", "neck"], { right_shoulder: 5 })).toBe(7);
  });
  it("starts empty: no score is invented when none was recorded", () => {
    expect(generalScoreOnLoad(null, [], {})).toBeNull();
    expect(generalScoreOnLoad(undefined, ["neck"], {})).toBeNull();
    expect(aggregatePainScore([], null, {})).toBeNull();
    expect(aggregatePainScore(["neck"], null, {})).toBeNull();
    const scores = {};
    expect(syncSingleRegionScore(["neck"], null, scores)).toBe(scores);
  });
  it("keeps an explicit 'no pain' as zero, distinct from empty", () => {
    expect(generalScoreOnLoad(0, [], {})).toBe(0);
    expect(aggregatePainScore(["neck"], 0, {})).toBe(0);
    expect(syncSingleRegionScore(["neck"], 0, {})).toEqual({ neck: 0 });
  });
  it("uses only the regions that were rated when several are marked", () => {
    expect(aggregatePainScore(["neck", "right_shoulder"], null, { neck: 3 })).toBe(3);
    expect(aggregatePainScore(["neck", "right_shoulder"], null, {})).toBeNull();
  });
});

describe("psychosocial questionnaire offer", () => {
  const ids = (list: { id: string }[]) => list.map((q) => q.id);
  it("offers only the full FABQ, never both versions", () => {
    expect(ids(PSYCHOSOCIAL_QUESTIONNAIRES)).toEqual(expect.arrayContaining(["fabq_brasil", "fabq_pa"]));
    expect(ids(pickPsychosocialOffer(PSYCHOSOCIAL_QUESTIONNAIRES, [], []))).toEqual(["fabq_brasil"]);
  });
  it("offers nothing more once a FABQ is suggested or applied", () => {
    expect(pickPsychosocialOffer(PSYCHOSOCIAL_QUESTIONNAIRES, [], ["fabq_brasil"])).toEqual([]);
    expect(pickPsychosocialOffer(PSYCHOSOCIAL_QUESTIONNAIRES, ["fabq_brasil"], [])).toEqual([]);
    expect(pickPsychosocialOffer(PSYCHOSOCIAL_QUESTIONNAIRES, ["fabq_pa"], [])).toEqual([]);
  });
});
