import { afterEach, describe, expect, it, vi } from "vitest";
import type { Request } from "express";
import { hashPassword, verifyPassword, testAuthEnabled, sessionToken, getAuth } from "./test-auth";
afterEach(() => vi.unstubAllEnvs());
describe("temporary test authentication safety", () => {
  it("requires explicit development enablement", () => {
    vi.stubEnv("TEST_AUTH_ENABLED", "false");
    expect(testAuthEnabled()).toBe(false);
    vi.stubEnv("TEST_AUTH_ENABLED", "true");
    vi.stubEnv("NODE_ENV", "development");
    vi.stubEnv("REPLIT_DEPLOYMENT", "0");
    expect(testAuthEnabled()).toBe(true);
    vi.stubEnv("NODE_ENV", "production");
    expect(testAuthEnabled()).toBe(false);
    vi.stubEnv("NODE_ENV", "development");
    vi.stubEnv("REPLIT_DEPLOYMENT", "1");
    expect(testAuthEnabled()).toBe(false);
  });
  it("salts passwords and rejects wrong credentials", async () => {
    const a = await hashPassword("fixture-password");
    const b = await hashPassword("fixture-password");
    expect(a).not.toBe(b);
    expect(await verifyPassword("fixture-password", a)).toBe(true);
    expect(await verifyPassword("incorrect", a)).toBe(false);
    expect(await verifyPassword("fixture-password", "invalid")).toBe(false);
  });
  it("ignores browser-provided identity headers and malformed tokens", () => {
    vi.stubEnv("TEST_AUTH_ENABLED", "true");
    vi.stubEnv("NODE_ENV", "development");
    vi.stubEnv("REPLIT_DEPLOYMENT", "0");
    const req = { get: () => "Bearer forged", cookies: { cnd_test_session: ["bad"] }, headers: { "x-test-user": "admin" } } as unknown as Request;
    expect(sessionToken(req)).toBeUndefined();
    expect(getAuth(req).userId).toBeNull();
  });
});
