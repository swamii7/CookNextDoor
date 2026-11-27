import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { createRequire } from "node:module";
import { resolve } from "node:path";
import { test } from "node:test";
import { consumerRequire, apiRequire } from "./dependency-helpers.mjs";

test("no requested vulnerable release is resolved after installing from the lockfiles", () => {
  const lock = readFileSync("pnpm-lock.yaml", "utf8");
  for (const version of [
    "body-parser@2.3.0", "undici@6.29.0", "undici@7.29.1",
    "vite@7.3.5", "node-forge@1.4.0", "zod@3.25.76", "zod@4.6.5",
    "qs@6.16.0", "fast-uri@3.1.8", "@vitest/mocker@4.1.11",
  ]) assert.ok(!lock.includes(version), `${version} must not resolve`);
  assert.ok(lock.includes("deepmerge@4.3.1(patch_hash="));
  const pythonLock = readFileSync("uv.lock", "utf8");
  assert.ok(!pythonLock.includes('version = "12.3.0"'));
  assert.match(pythonLock, /name = "pillow"\nversion = "13\.0\.0"/);
});

test("deepmerge blocks prototype poisoning from either operand at both runtime entrypoints", () => {
  const require = consumerRequire("cooknextdoor-mobile", "expo", "@expo/config");
  const symbol = Symbol("retained");
  for (const entry of ["deepmerge", "deepmerge/dist/umd.js"]) {
    const merge = require(entry);
    for (const malicious of [
      JSON.parse('{"__proto__":{"poisoned":true},"constructor":{"prototype":{"poisoned":true}},"prototype":{"poisoned":true},"safe":42}'),
      Object.assign(Object.create(null), JSON.parse('{"__proto__":{"poisoned":true},"safe":42}')),
    ]) {
      for (const result of [
        merge({}, malicious), merge(malicious, {}), merge(Object.create(null), malicious),
        merge.all([{}, malicious]), merge({ nested: {} }, { nested: malicious }).nested,
      ]) {
        assert.equal(Object.getPrototypeOf(result), Object.prototype);
        assert.equal(result.poisoned, undefined);
        assert.equal(Object.hasOwn(result, "__proto__"), false);
        assert.equal(Object.hasOwn(result, "constructor"), false);
        assert.equal(Object.hasOwn(result, "prototype"), false);
        assert.equal(result.safe, 42);
      }
    }
    const input = { meals: ["one"], nested: { a: 1 }, [symbol]: "retained" };
    const output = merge(input, { meals: ["two"], nested: { b: 2 } });
    assert.deepEqual(output, { meals: ["one", "two"], nested: { a: 1, b: 2 }, [symbol]: "retained" });
    assert.deepEqual(input.meals, ["one"]);
    assert.deepEqual(merge({ meals: [1] }, { meals: [2] }, {
      customMerge: key => key === "meals" ? (_target, source) => source : undefined,
    }), { meals: [2] });
  }
});

test("Zod and regenerated API validators run with the consumer's Zod 4", async () => {
  const { z } = apiRequire("zod");
  assert.equal(z.object({ name: z.string() }).parse({ name: "meal" }).name, "meal");
  assert.equal(z.array(z.number()).safeParse(["invalid"]).success, false);
  const require = createRequire(resolve("lib/api-zod/package.json"));
  // Use the actual package's TS runtime; this also checks generated imports.
  const scriptsRequire = createRequire(resolve("scripts/package.json"));
  const result = spawnSync(process.execPath, ["--import", scriptsRequire.resolve("tsx/esm"), "--input-type=module", "-e", `
    import assert from "node:assert/strict";
    import * as schemas from "./lib/api-zod/src/generated/api.ts";
    let count = 0;
    for (const schema of Object.values(schemas)) {
      if (typeof schema?.safeParse === "function") { schema.safeParse(undefined); count++; }
    }
    assert.ok(count > 50);
    assert.deepEqual(schemas.HealthCheckResponse.parse({status: "ok"}), {status: "ok"});
  `], { encoding: "utf8", timeout: 15000, env: process.env,
    cwd: process.cwd() });
  assert.ifError(result.error);
  assert.equal(result.status, 0, result.stderr);
  assert.equal(require("zod/package.json").version, apiRequire("zod/package.json").version);
});
