import express from "express";
import type { Server } from "node:http";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import router from "./mobile-sms";

describe("Deferred SMS authentication fails closed", () => {
  let server: Server;
  let url: string;
  beforeAll(async () => {
    const app = express();
    app.use(express.json(), router);
    server = await new Promise<Server>(resolve => {
      const s = app.listen(0, "127.0.0.1", () => resolve(s));
    });
    const address = server.address();
    if (!address || typeof address === "string") throw new Error("No port");
    url = `http://127.0.0.1:${address.port}/auth/mobile/sms`;
  });
  afterAll(() => new Promise<void>((resolve, reject) => server.close(e => e ? reject(e) : resolve())));
  it("reports unavailable without cacheable auth state", async () => {
    const r = await fetch(`${url}/status`);
    expect(r.headers.get("cache-control")).toBe("no-store");
    expect((await r.json()).enabled).toBe(false);
  });
  it.each([
    ["request", {phone:"+919876543210"}, 503],
    ["request", {phone:"bad"}, 400],
    ["verify", {phone:"+919876543210",code:"123456"}, 503],
    ["verify", {phone:"+919876543210",code:"000000"}, 503],
    ["verify", {phone:"+919876543210",code:"abc"}, 400],
  ])("rejects %s without a provider", async (path, body, status) => {
    const r = await fetch(`${url}/${path}`, {method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(body)});
    expect(r.status).toBe(status);
    expect(r.headers.get("set-cookie")).toBeNull();
    const data = await r.json();
    expect(data.token).toBeUndefined();
    expect(data.challengeId).toBeUndefined();
    expect(data.error).toBeTruthy();
  });
});
