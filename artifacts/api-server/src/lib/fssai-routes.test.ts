import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import express from "express";
import type { Server } from "node:http";

const state = vi.hoisted(() => ({
  row: { id: 990001, name: "Licence test chef", kitchenName: "Test kitchen", fssaiLicenseNumber: "", fssaiValidUntil: "", fssaiVerified: false },
  writes: 0,
}));
vi.mock("@workspace/db", async importOriginal => {
  const actual = await importOriginal<typeof import("@workspace/db")>();
  return { ...actual, db: {
    select: () => ({ from: () => ({ orderBy: async () => [state.row] }) }),
    update: () => ({ set: (changes: object) => ({ where: () => ({ returning: async () => {
      state.writes++;
      Object.assign(state.row, changes);
      return [state.row];
    } }) }) }),
  } };
});
vi.mock("../middleware/admin-auth", () => ({
  requireAdminAuth: (req: express.Request, res: express.Response, next: express.NextFunction) => {
    if (req.headers["x-test-admin"] !== "yes") { res.status(401).json({ error: "Admin sign-in required" }); return; }
    next();
  },
}));
import router from "../routes/fssai";
let server: Server;
let base: string;
beforeAll(async () => {
  const app = express();
  app.use(express.json(), router);
  server = app.listen(0, "127.0.0.1");
  await new Promise<void>(resolve => server.once("listening", resolve));
  const address = server.address();
  if (!address || typeof address === "string") throw new Error("No test server port");
  base = `http://127.0.0.1:${address.port}`;
});
afterAll(() => new Promise<void>((resolve, reject) => server.close(error => error ? reject(error) : resolve())));
beforeEach(() => {
  state.writes = 0;
  Object.assign(state.row, { fssaiLicenseNumber: "", fssaiValidUntil: "", fssaiVerified: false });
});
const patch = (body: unknown, admin = true) => fetch(`${base}/admin/fssai-licenses/990001`, {
  method: "PATCH", headers: { "Content-Type": "application/json", ...(admin ? { "x-test-admin": "yes" } : {}) },
  body: JSON.stringify(body),
});
describe("FSSAI licence admin routes", () => {
  it("applies admin middleware to reads and writes", async () => {
    expect((await fetch(`${base}/admin/fssai-licenses`)).status).toBe(401);
    expect((await patch({}, false)).status).toBe(401);
    expect(state.writes).toBe(0);
  });
  it("saves reviewed licence details, lists them and allows revocation", async () => {
    const data = { fssaiLicenseNumber: "12345678901234", fssaiValidUntil: "2099-12-31", fssaiVerified: true };
    const saved = await patch(data);
    expect(saved.status).toBe(200);
    expect(await saved.json()).toMatchObject({ ...data, eligible: true });
    const list = await fetch(`${base}/admin/fssai-licenses`, { headers: { "x-test-admin": "yes" } });
    expect(list.headers.get("cache-control")).toBe("no-store");
    expect(await list.json()).toEqual([expect.objectContaining({ eligible: true })]);
    expect(await (await patch({ ...data, fssaiVerified: false })).json()).toMatchObject({ eligible: false });
    expect(state.writes).toBe(2);
  });
  it("does not save malformed, impossible or expired verified records", async () => {
    for (const data of [
      { fssaiLicenseNumber: "123", fssaiValidUntil: "2099-12-31", fssaiVerified: true },
      { fssaiLicenseNumber: "12345678901234", fssaiValidUntil: "2099-02-30", fssaiVerified: true },
      { fssaiLicenseNumber: "12345678901234", fssaiValidUntil: "2000-01-01", fssaiVerified: true },
    ]) expect((await patch(data)).status).toBe(400);
    expect(state.writes).toBe(0);
  });
});
