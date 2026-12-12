import { describe, it, expect } from "vitest";
import { spreadCandidates, defaultSpreadIds, samePatient, type SpreadRow } from "@/lib/appointmentServiceSpread";

const row = (id: string, date: string, over: Partial<SpreadRow> = {}): SpreadRow => ({
  id, patient_name: "Ana Costa", patient_email: "ana@x.com", appointment_date: date,
  appointment_time: "09:00", status: "scheduled", service_type: "fisioterapia", service_id: null, ...over,
});
const today = "2026-12-10";
const before = row("a", "2026-12-10");
const pilates = { service_type: "pilates", service_id: null };

describe("replicating a service change across the patient's cards", () => {
  it("offers the patient's other open cards and never realized, missed or cancelled ones", () => {
    const rows = [before, row("b", "2026-12-12"), row("c", "2026-12-08", { status: "completed" }),
      row("d", "2026-12-15", { status: "no_show" }), row("e", "2026-12-17", { status: "cancelled" }), row("f", "2026-12-19")];
    expect(spreadCandidates({ before, after: pilates, rows, today }).map((c) => c.id)).toEqual(["b", "f"]);
  });
  it("asks nothing when the service did not change or a commitment is involved", () => {
    const rows = [before, row("b", "2026-12-12")];
    expect(spreadCandidates({ before, after: { service_type: "fisioterapia" }, rows, today })).toEqual([]);
    expect(spreadCandidates({ before, after: { service_type: "compromisso" }, rows, today })).toEqual([]);
    expect(spreadCandidates({ before, after: pilates, rows: [before, row("b", "2026-12-12", { service_type: "compromisso" })], today })).toEqual([]);
  });
  it("does not cross patients: another e-mail, or a namesake with e-mail when the card has none", () => {
    const rows = [before, row("b", "2026-12-12", { patient_email: "outra@x.com" }), row("c", "2026-12-13", { patient_email: "ANA@x.com " })];
    expect(spreadCandidates({ before, after: pilates, rows, today }).map((c) => c.id)).toEqual(["c"]);
    const noMail = row("n", "2026-12-10", { patient_email: null });
    expect(samePatient(noMail, row("x", "2026-12-12", { patient_email: null, patient_name: " ana costa" }))).toBe(true);
    expect(samePatient(noMail, row("y", "2026-12-12"))).toBe(false);
  });
  it("'all upcoming' takes only future cards that still have the wrong service; the rest is manual choice", () => {
    const rows = [before, row("past", "2026-12-03"), row("b", "2026-12-12"),
      row("rpg", "2026-12-14", { service_type: "rpg" }), row("done", "2026-12-16", { service_type: "pilates" })];
    const cands = spreadCandidates({ before, after: pilates, rows, today });
    expect(cands.map((c) => c.id)).toEqual(["past", "b", "rpg"]);
    expect(defaultSpreadIds(cands)).toEqual(["b"]);
  });
  it("tells catalog services of the same type apart", () => {
    const b4 = row("a", "2026-12-10", { service_type: "personalizado", service_id: "s1" });
    const rows = [b4, row("b", "2026-12-12", { service_type: "personalizado", service_id: "s2" }), row("c", "2026-12-13", { service_type: "personalizado", service_id: "s1" })];
    const cands = spreadCandidates({ before: b4, after: { service_type: "personalizado", service_id: "s2" }, rows, today });
    expect(cands.map((c) => c.id)).toEqual(["c"]);
  });
  it("skips later dates of a series that the same save rebuilds", () => {
    const b4 = row("a", "2026-12-10", { series_id: "S" });
    const rows = [b4, row("b", "2026-12-17", { series_id: "S" }), row("c", "2026-12-18")];
    expect(spreadCandidates({ before: b4, after: pilates, rows, today, seriesRebuiltAfter: "2026-12-10" }).map((c) => c.id)).toEqual(["c"]);
  });
});
