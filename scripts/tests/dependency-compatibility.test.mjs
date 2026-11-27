import assert from "node:assert/strict";
import { mkdtempSync, writeFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { spawnSync } from "node:child_process";
import { test } from "node:test";
import { consumerRequire, mobileRequire, isolatedCall } from "./dependency-helpers.mjs";

const png = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/l2kAAAAASUVORK5CYII=",
  "base64",
);

test("both Metro versions process buffer assets, filesystem images and non-images", async () => {
  const requires = [
    consumerRequire("cooknextdoor-mobile", "react-native", "@react-native/community-cli-plugin", "metro"),
    consumerRequire("cooknextdoor-mobile", "expo", "@expo/cli", "@expo/metro-config", "@expo/metro/metro", "metro"),
  ];
  const folder = mkdtempSync(join(tmpdir(), "metro-security-"));
  try {
    writeFileSync(join(folder, "test.png"), png);
    writeFileSync(join(folder, "test@2x.png"), png);
    writeFileSync(join(folder, "test.ttf"), "font fixture");
    for (const require of requires) {
      const { getAssetData, getAssetSize } = require("./Assets.js");
      assert.deepEqual(getAssetSize("png", png, "test.png"), { width: 1, height: 1 });
      const image = await getAssetData(join(folder, "test.png"), ".", [], null, "/assets");
      assert.equal(image.width, 1);
      assert.equal(image.height, 1);
      assert.deepEqual(image.scales, [1, 2]);
      const font = await getAssetData(join(folder, "test.ttf"), ".", [], null, "/assets");
      assert.equal(font.width, undefined);
      assert.equal(font.type, "ttf");
    }
  } finally {
    rmSync(folder, { recursive: true, force: true });
  }
});

test("query-string keeps CommonJS decoding and bounds malformed URI work", () => {
  const require = consumerRequire("cooknextdoor-mobile", "expo-auth-session", "query-string");
  const query = require("./index.js");
  assert.equal(query.parse("food=caf%C3%A9&space=hello+world").food, "café");
  assert.equal(query.parse("space=hello+world").space, "hello world");
  assert.equal(query.stringify({ food: "café" }), "food=caf%C3%A9");
  const result = spawnSync(process.execPath, ["-e", isolatedCall(require, "decode-uri-component", `
    const output = dependency.default("%FF".repeat(20000));
    require("node:assert/strict").equal(typeof output, "string");
  `)], { timeout: 5000, encoding: "utf8" });
  assert.ifError(result.error);
  assert.equal(result.status, 0, result.stderr);
});

test("Jayson 5 retains Solana JSON-RPC browser request/response behavior", async () => {
  const require = consumerRequire("cooknextdoor-mobile", "@solana/web3.js", "jayson/lib/client/browser");
  const Client = require("./index.js");
  const client = new Client((request, callback) => {
    const parsed = JSON.parse(request);
    assert.equal(parsed.method, "getBalance");
    assert.deepEqual(parsed.params, ["address"]);
    assert.match(parsed.id, /^[0-9a-f-]{36}$/);
    callback(null, JSON.stringify({ jsonrpc: "2.0", id: parsed.id, result: 42 }));
  });
  const response = await new Promise((resolve, reject) => {
    client.request("getBalance", ["address"], (error, response) => error ? reject(error) : resolve(response));
  });
  assert.equal(response.result, 42);
  assert.ok(mobileRequire("@solana/web3.js").Connection);
});

test("Tailwind typography remains compatible with selector-parser 7", () => {
  const require = consumerRequire("cooknextdoor", "@tailwindcss/typography");
  const parser = require("postcss-selector-parser");
  assert.equal(parser().processSync(".prose :where(p):not(:where(.not-prose *))"),
    ".prose :where(p):not(:where(.not-prose *))");
  const result = spawnSync(process.execPath, ["-e", isolatedCall(require, "postcss-selector-parser", `
    dependency().processSync(".a".repeat(200000));
  `)], { timeout: 5000, encoding: "utf8" });
  assert.ifError(result.error);
  assert.equal(result.status, 0, result.stderr);
});
