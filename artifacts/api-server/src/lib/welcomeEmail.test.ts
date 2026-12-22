import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import express from "express";
import type { Server } from "node:http";
import type { AddressInfo } from "node:net";
import { randomUUID } from "node:crypto";
import { eq, sql } from "drizzle-orm";
import { db, marketProfiles } from "@workspace/db";

const proxy = vi.hoisted(() => vi.fn());
vi.mock("@replit/connectors-sdk", () => ({ ReplitConnectors: class { proxy = proxy; } }));
vi.mock("./test-auth", () => ({ getAuth: (req: express.Request) => ({ userId: req.get("x-test-user") }) }));
import router from "../routes/market-account";
import { cleanEmail, sendWelcomeEmail } from "./welcomeEmail";

const user = `welcome-test-${randomUUID()}`;
let server: Server, base: string;
const put = (body: object) => fetch(`${base}/profile`, {
  method: "PUT", headers: { "Content-Type": "application/json", "x-test-user": user },
  body: JSON.stringify({ name: "Asha http://spam.example", phone: "9800000000", ...body }),
});
const row = async () => (await db.select().from(marketProfiles).where(eq(marketProfiles.userId, user)))[0];
const makeDue = () => db.update(marketProfiles).set({ welcomeNextAttemptAt: sql`now() - interval '1 second'` }).where(eq(marketProfiles.userId, user));

beforeAll(async () => {
  const app = express().use(express.json()).use(router);
  await new Promise<void>(resolve => { server = app.listen(0, "127.0.0.1", resolve); });
  base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
});
beforeEach(async () => {
  await db.delete(marketProfiles).where(eq(marketProfiles.userId, user));
  proxy.mockReset().mockImplementation(async () => Response.json({ id: "1" }));
  vi.stubEnv("EMAIL_FROM", "Cook Next Door <hello@cooknextdoor.ai>");
});
afterAll(async () => {
  vi.unstubAllEnvs();
  await db.delete(marketProfiles).where(eq(marketProfiles.userId, user));
  server.close();
});

describe("welcome email", () => {
  it("sends once per account, without repeating what the customer typed", async () => {
    expect(await (await put({ email: " asha@example.com " })).json()).toMatchObject({ email: "asha@example.com" });
    await vi.waitFor(async () => expect((await row()).welcomeStatus).toBe("sent"));
    await put({ email: "new@example.com" });
    await sendWelcomeEmail(user);
    expect(proxy).toHaveBeenCalledTimes(1);
    const body = String(proxy.mock.calls[0][2].body);
    expect(JSON.parse(body).to).toEqual(["asha@example.com"]);
    expect(body).not.toContain("spam.example");
  });
  it("sends nothing without an email, and older apps don't erase a saved one", async () => {
    expect((await put({})).status).toBe(200);
    expect((await row()).welcomeStatus).toBeNull();
    await put({ email: "asha@example.com" });
    await vi.waitFor(async () => expect((await row()).welcomeStatus).toBe("sent"));
    expect(await (await put({})).json()).toMatchObject({ email: "asha@example.com" });
    expect(await (await put({ email: "" })).json()).toMatchObject({ email: "" });
    expect(proxy).toHaveBeenCalledTimes(1);
  });
  it("rejects a bad address and saves nothing", async () => {
    expect((await put({ email: "not-an-email" })).status).toBe(400);
    expect(await row()).toBeUndefined();
    expect(cleanEmail("a@b.co, c@d.co")).toBeNull();
  });
  it("retries outages, then gives up after five attempts", async () => {
    proxy.mockImplementation(async () => new Response("", { status: 503 }));
    await put({ email: "asha@example.com" });
    await vi.waitFor(async () => expect(await row()).toMatchObject({ welcomeStatus: "due", welcomeAttempts: 1 }));
    await sendWelcomeEmail(user); // not due yet
    expect(proxy).toHaveBeenCalledTimes(1);
    for (let i = 0; i < 4; i++) { await makeDue(); await sendWelcomeEmail(user); }
    expect(await row()).toMatchObject({ welcomeStatus: "failed", welcomeAttempts: 5 });
  });
  it("keeps the email queued while sending is not set up", async () => {
    vi.stubEnv("EMAIL_FROM", "");
    await put({ email: "asha@example.com" });
    await sendWelcomeEmail(user);
    expect(proxy).not.toHaveBeenCalled();
    expect((await row()).welcomeStatus).toBe("due");
  });
  it("sends only once when two workers race", async () => {
    vi.stubEnv("EMAIL_FROM", "");
    await put({ email: "asha@example.com" });
    vi.stubEnv("EMAIL_FROM", "Cook Next Door <hello@cooknextdoor.ai>");
    await Promise.all([sendWelcomeEmail(user), sendWelcomeEmail(user)]);
    expect(proxy).toHaveBeenCalledTimes(1);
  });
});
