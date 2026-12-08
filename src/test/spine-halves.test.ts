import { describe, expect, it } from "vitest";
import { clickableRegionsByView, expandWholeSpineRegions, spineCounterparts, getAllRegions, regionsByView, spineWholeOf, SPINE_HALVES } from "@/components/assessment/painMapData";
import { computePainExtent, suggestDistribution } from "@/lib/painExtent";
import { resolveCluster } from "@/lib/painConditions";
import { getApplicableQuestionnaires } from "@/data/questionnaireData";
import { getTestsForRegions } from "@/data/functionalTestsData";
import { spineRegionsFrom } from "@/lib/spineBiomechanics";
import { formatPainRegions } from "../../supabase/functions/_shared/transactional-email-templates/followUpContent";

import { keepManualRegions, manualGroupOf } from "@/lib/manualRegionList";

const halves = Object.values(SPINE_HALVES).flat();

describe("posterior spine split into left and right", () => {
  it("offers only the halves on the clickable map and keeps whole regions readable", () => {
    const clickable = clickableRegionsByView.back.map((r) => r.id);
    for (const h of halves) expect(clickable).toContain(h);
    for (const whole of Object.keys(SPINE_HALVES)) {
      expect(clickable).not.toContain(whole);
      expect(regionsByView.back.map((r) => r.id)).toContain(whole);
      expect(getAllRegions()[whole]).toBeTruthy();
    }
  });

  it("splits each region at the same midline with left on the image left", () => {
    const xs = (id: string) => (clickableRegionsByView.back.find((r) => r.id === id)!.d.match(/[ML](\d+),/g) || []).map((m) => Number(m.slice(1, -1)));
    for (const [left, right] of Object.values(SPINE_HALVES)) {
      expect(Math.max(...xs(left))).toBe(98);
      expect(Math.min(...xs(right))).toBe(98);
    }
  });

  it("turns a whole region into both halves for the map and maps halves back", () => {
    expect(expandWholeSpineRegions(["lower_back", "right_hip"])).toEqual(["lower_back_left", "lower_back_right", "right_hip"]);
    const untouched = ["left_knee"];
    expect(expandWholeSpineRegions(untouched)).toBe(untouched);
    expect(spineWholeOf("cervical_post_left")).toBe("cervical");
    expect(spineWholeOf("cervical_left")).toBeNull();
  });

  it("counts both halves like the former whole region and one half as half the surface", () => {
    const whole = computePainExtent(["cervical", "thoracic", "lower_back"]);
    const both = computePainExtent(halves);
    expect(both.segmentCount).toBe(whole.segmentCount);
    expect(both.surfacePercent).toBe(whole.surfacePercent);
    expect(suggestDistribution(halves)).toBe(suggestDistribution(["cervical", "thoracic", "lower_back"]));
    expect(computePainExtent(["lower_back_left"]).surfacePercent).toBe(computePainExtent(["lower_back"]).surfacePercent / 2);
  });

  it("keeps the same condition, questionnaires, tests and spine exam as the whole region", () => {
    expect(resolveCluster(["lower_back_right"])).toEqual(resolveCluster(["lower_back"]));
    expect(resolveCluster(["cervical_post_left"])).toEqual(resolveCluster(["cervical"]));
    expect(resolveCluster(["thoracic_post_right"])).toEqual(resolveCluster(["thoracic"]));
    const ids = (r: string[]) => getApplicableQuestionnaires(r).map((q) => q.id).sort();
    const tests = (r: string[]) => getTestsForRegions(r).map((t) => t.id).sort();
    for (const [whole, [left, right]] of Object.entries(SPINE_HALVES)) {
      expect(ids([left])).toEqual(ids([whole]));
      expect(ids([right])).toEqual(ids([whole]));
      expect(tests([left])).toEqual(tests([whole]));
      expect(spineRegionsFrom([right])).toEqual(spineRegionsFrom([whole]));
    }
  });

  it("names the side in the follow-up e-mail", () => {
    expect(formatPainRegions(["lower_back_left"], "pt")).toBe("região lombar esquerda");
    expect(formatPainRegions(["cervical_post_right"], "pt")).toBe("região cervical direita");
    expect(formatPainRegions(["thoracic_post_left"], "en")).toBe("left thoracic region");
  });

  it("keeps a half marked by the patient when the professional opens the manual list", () => {
    expect(keepManualRegions(halves)).toEqual(halves);
    expect(manualGroupOf("cervical_post_left")).toBe("head_neck");
    for (const h of ["thoracic_post_left", "thoracic_post_right", "lower_back_left", "lower_back_right"]) expect(manualGroupOf(h)).toBe("trunk");
    for (const whole of Object.keys(SPINE_HALVES)) expect(manualGroupOf(whole)).toBeTruthy();
    // vistas laterais seguem fora da lista
    expect(manualGroupOf("cervical_left")).toBeNull();
  });

  it("never keeps a whole spine region together with its own halves", () => {
    expect(spineCounterparts("lower_back_left")).toEqual(["lower_back"]);
    expect(spineCounterparts("lower_back")).toEqual(["lower_back_left", "lower_back_right"]);
    expect(spineCounterparts("left_knee")).toEqual([]);
  });
});
