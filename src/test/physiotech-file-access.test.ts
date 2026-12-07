// @vitest-environment node
import { describe, it, expect, vi } from "vitest";
import { authorizedReportFileResponse } from "../../supabase/functions/physiotech-report-file/fileResponse";
function caller() {
  let permitted = true;
  const download = vi.fn(async () => permitted ? { data: new Blob(["%PDF-1.7\nTest-only report"], { type: "application/pdf" }), error: null } : { data: null, error: new Error("denied") });
  const chain = { select: () => chain, eq: () => chain, single: async () => permitted ? { data: { file_path: "patient:fixture/laudo.pdf" }, error: null } : { data: null, error: new Error("denied") } };
  return { client: { from: () => chain, storage: { from: () => ({ download }) } }, revoke: () => { permitted = false; }, download };
}
describe("report access is checked at each request", () => {
  it("returns PDF bytes, not a storage capability", async () => {
    const c = caller();
    const response = await authorizedReportFileResponse(c.client, "file", {});
    expect(response.status).toBe(200);
    expect(response.headers.get("Content-Type")).toBe("application/pdf");
    expect(response.headers.get("Cache-Control")).toBe("private, no-store");
    expect(await response.text()).toBe("%PDF-1.7\nTest-only report");
    expect(c.download).toHaveBeenCalledWith("patient:fixture/laudo.pdf");
  });
  it("rejects immediately after access is revoked", async () => {
    const c = caller();
    expect((await authorizedReportFileResponse(c.client, "file", {})).status).toBe(200);
    c.revoke();
    const denied = await authorizedReportFileResponse(c.client, "file", {});
    expect(denied.status).toBe(403);
    expect(await denied.json()).toEqual({ error: "forbidden" });
    expect(c.download).toHaveBeenCalledTimes(1);
  });
  it("honors a storage-policy denial even when the file row was readable", async () => {
    const c = caller();
    c.download.mockResolvedValueOnce({ data: null, error: new Error("withdrawn before download") });
    expect((await authorizedReportFileResponse(c.client, "file", {})).status).toBe(403);
  });
});
