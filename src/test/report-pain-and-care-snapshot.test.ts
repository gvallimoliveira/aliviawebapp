import { describe, expect, it } from "vitest";
import { buildAdmReport, reportIndicators, reportPain } from "@/lib/assessmentReportData";
import { buildCareSnapshot, pickCareAssessment } from "@/lib/patientCareSnapshot";

describe("pain intensity in reports", () => {
  const manual = { manualEntry: true, painRegions: ["left_foot", "left_ankle", "cervical"], painScoresPerRegion: { cervical: 5, left_foot: 7, left_ankle: 9 } };

  it("lists the regional scores of a manual assessment, in the order the regions were marked", () => {
    expect(reportPain({ ...manual, painScore: 9 })).toEqual({ score: 9, perRegion: [["left_foot", 7], ["left_ankle", 9], ["cervical", 5]], derived: false });
  });

  it("uses the highest regional score when the general intensity was left blank", () => {
    const pain = reportPain({ ...manual, painScore: null });
    expect(pain.score).toBe(9);
    expect(pain.derived).toBe(true);
    const [card] = reportIndicators({ anamnesis: { ...manual, painScore: null }, adm: buildAdmReport({}, "pt"), lang: "pt", preventive: false });
    expect(card).toMatchObject({ key: "pain", value: "9", note: "Maior nota entre 3 regiões" });
  });

  it("keeps ignoring leftovers of a patient form answered in general mode", () => {
    expect(reportPain({ painScoreMode: "general", painScore: 4, painScoresPerRegion: { a: 2, b: 8 } })).toEqual({ score: 4, perRegion: [], derived: false });
  });

  it("does not list a single region nor invent a score", () => {
    expect(reportPain({ manualEntry: true, painRegions: ["cervical"], painScore: 6, painScoresPerRegion: { cervical: 6 } }).perRegion).toEqual([]);
    expect(reportPain({ manualEntry: true, painRegions: ["cervical"] })).toEqual({ score: null, perRegion: [], derived: false });
  });
});

describe("patient Hoje summary", () => {
  const base = { status: "completed", professional_id: "p1", clinic_id: null, patient_released: true };
  const older = { ...base, id: "old", created_at: "2026-11-01T10:00:00Z", anamnesis_data: { manualEntry: true, painScore: 3 } };
  const newer = { ...base, id: "new", created_at: "2026-12-17T10:00:00Z", anamnesis_data: { manualEntry: true, painScore: 6 } };

  it("shows only an assessment the care team released", () => {
    const hidden = { ...newer, id: "hidden", created_at: "2026-12-18T10:00:00Z", patient_released: false };
    const own = { id: "self", status: "completed", created_at: "2026-12-19T10:00:00Z", professional_id: null, clinic_id: null, patient_released: false };
    expect(pickCareAssessment([older, hidden, own, newer])?.id).toBe("new");
    expect(pickCareAssessment([hidden, own])).toBeNull();
    expect(buildCareSnapshot(null, "pt")).toBeNull();
  });

  it("follows the provider the patient selected", () => {
    const clinic = { ...newer, id: "clinic", clinic_id: "c1", created_at: "2026-12-18T10:00:00Z" };
    expect(pickCareAssessment([newer, clinic], "professional:p1")?.id).toBe("new");
    expect(pickCareAssessment([newer, clinic], "clinic:c1")?.id).toBe("clinic");
  });

  it("carries the same indicators the report prints and nothing that was not measured", () => {
    const snap = buildCareSnapshot(newer, "pt")!;
    expect(snap.senior).toBe(false);
    expect(snap.indicators).toEqual(reportIndicators({ anamnesis: newer.anamnesis_data, painScore: 6, adm: buildAdmReport(newer.anamnesis_data, "pt"), lang: "pt", preventive: false }));
    expect(snap.indicators.map((i) => i.key)).toEqual(["pain"]);
  });
});
