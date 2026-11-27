import { afterEach,describe,expect,it,vi } from "vitest";
import { createAdminSessionToken,verifyAdminSessionToken } from "./admin-auth";
afterEach(()=>vi.unstubAllEnvs());
describe("admin session signing",()=>{
  it("uses the existing session secret when no chef-specific secret exists",()=>{
    vi.stubEnv("CHEF_SESSION_SECRET","");
    vi.stubEnv("SESSION_SECRET","unit-test-session-secret-not-a-real-credential");
    const token=createAdminSessionToken();
    expect(token).toBeTruthy();
    expect(verifyAdminSessionToken(token)).toBe(true);
    expect(verifyAdminSessionToken(`${token}altered`)).toBe(false);
  });
  it("prefers a dedicated secret and fails closed without either secret",()=>{
    vi.stubEnv("CHEF_SESSION_SECRET","dedicated-unit-test-only");
    vi.stubEnv("SESSION_SECRET","fallback-unit-test-only");
    const token=createAdminSessionToken();
    vi.stubEnv("CHEF_SESSION_SECRET","");
    expect(verifyAdminSessionToken(token)).toBe(false);
    vi.stubEnv("SESSION_SECRET","");
    expect(createAdminSessionToken()).toBeNull();
    expect(verifyAdminSessionToken(token)).toBe(false);
  });
});
