// @vitest-environment node
import { describe, expect, it, vi } from "vitest";
import { isPhysiotechFilePath, physiotechSharerCanRead } from "../../supabase/functions/_shared/physiotechFiles";
import { legacyReportLink } from "../../supabase/functions/physiotech-report-file/legacyLink";
function permissions(clinic = true) {
  const state = { exists: true, file: true, report: true, reportAccess: true, membership: true, proActive: true, proOwner: true };
  const admin = {
    auth: { admin: { getUserById: async () => ({ data: { user: state.exists ? { id: "actor" } : null } }) } },
    from: (table: string) => {
      const chain = { select: () => chain, eq: () => chain, maybeSingle: async () => ({ data:
        table === "patient_files" ? (state.file ? { id: "file", clinic_id: clinic ? "clinic" : null, professional_id: "pro" } : null) :
        table === "physiotech_reports" ? (state.report ? { patient_id: "patient" } : null) : { user_id: state.proOwner ? "actor" : "other" }, error: null,
      }) };
      return chain;
    },
    rpc: vi.fn(async (name: string) => ({ data: name === "can_access_patient" ? state.reportAccess : name === "is_clinic_member" ? state.membership : state.proActive, error: null })),
  };
  return { state, admin };
}
describe("old-client report relay", () => {
  it("matches only persisted PhysioTech PDF paths", () => {
    expect(isPhysiotechFilePath("clinic/id/patient/physiotech_abcd-1234.pdf")).toBe(true);
    expect(isPhysiotechFilePath("clinic/id/report.pdf")).toBe(false);
  });
  it("revokes the old client's link after clinic membership is removed, even if professional ownership remains", async () => {
    const p = permissions();
    expect(await physiotechSharerCanRead(p.admin, "actor", "path")).toBe(true);
    p.state.membership = false;
    expect(await physiotechSharerCanRead(p.admin, "actor", "path")).toBe(false);
  });
  it("revokes the solo link after PRO access ends", async () => {
    const p = permissions(false);
    expect(await physiotechSharerCanRead(p.admin, "actor", "path")).toBe(true);
    p.state.proActive = false;
    expect(await physiotechSharerCanRead(p.admin, "actor", "path")).toBe(false);
  });
  it.each(["exists", "file", "report", "reportAccess"] as const)("fails closed when %s is removed", async key => {
    const p = permissions(); p.state[key] = false;
    expect(await physiotechSharerCanRead(p.admin, "actor", "path")).toBe(false);
  });
  it("does not allow another professional's solo file", async () => {
    const p = permissions(false); p.state.proOwner = false;
    expect(await physiotechSharerCanRead(p.admin, "actor", "path")).toBe(false);
  });
  it("keeps old JSON shape with a relay link rather than a storage URL", async () => {
    const insert = vi.fn(async (_row: { created_by: string; expires_at: string }) => ({ error: null }));
    const caller = { from: () => ({ select: () => ({ eq: () => ({ single: async () => ({ data: { file_path: "path" } }) }) }) }) };
    const reply = await legacyReportLink(caller, { from: () => ({ insert }) }, "file", "actor", "https://test.invalid");
    expect(reply.ok).toBe(true);
    expect(reply.url).toMatch(/^https:\/\/test.invalid\/functions\/v1\/s\/[a-f0-9]{32}$/);
    const saved = insert.mock.calls[0][0];
    expect(saved.created_by).toBe("actor");
    expect(new Date(saved.expires_at).getTime() - Date.now()).toBeLessThanOrEqual(300_000);
  });
  it("never falls back to a signed URL on relay failure", async () => {
    const caller = { from: () => ({ select: () => ({ eq: () => ({ single: async () => ({ data: { file_path: "path" } }) }) }) }) };
    await expect(legacyReportLink(caller, { from: () => ({ insert: async () => ({ error: "failed" }) }) }, "file", "actor", "https://test.invalid")).rejects.toThrow("pdf_unavailable");
  });
});
