import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import {
  apiRequire, bracesRequire, forgeRequire, sprintfRequire,
  consumerRequire, isolatedCall,
} from "./dependency-helpers.mjs";

function boundedWorker(source) {
  const result = spawnSync(process.execPath, ["-e", source], {
    timeout: 5000, encoding: "utf8",
  });
  assert.ifError(result.error);
  assert.equal(result.status, 0, result.stderr);
}

test("lockfile removes vulnerable releases with upstream fixes", () => {
  const lock = readFileSync("pnpm-lock.yaml", "utf8");
  for (const entry of [
    "proxy-addr@2.0.7", "image-size@1.2.1", "source-map-js@1.2.1",
    "shell-quote@1.10.0", "uuid@3.4.0", "uuid@7.0.3", "uuid@8.3.2",
    "stream-json@1.9.1", "fast-copy@4.0.3",
    "postcss-selector-parser@6.0.10", "decode-uri-component@0.2.2",
  ]) assert.ok(!lock.includes(entry), `${entry} must not be resolved`);
  for (const name of ["braces@3.0.3", "deepmerge@4.3.1", "sprintf-js@1.0.3"]) {
    assert.ok(lock.includes(`${name}(patch_hash=`), `${name} must have its security patch`);
  }
});

test("braces bounds brace/parenthesis parsing and all public AST walkers", () => {
  const braces = bracesRequire("braces");
  assert.deepEqual(braces.expand("meal-{one,two}"), ["meal-one", "meal-two"]);
  for (const [open, close] of [["{", "}"], ["(", ")"]]) {
    assert.throws(() => braces(open.repeat(3000) + "a,b" + close.repeat(3000)),
      /maximum nesting depth/);
  }
  let ast = { type: "text", value: "x" };
  for (let i = 0; i < 3000; i++) ast = { type: "root", nodes: [ast] };
  for (const method of ["compile", "expand", "stringify"]) {
    assert.throws(() => braces[method](ast), /maximum nesting depth/);
  }
});

test("Forge rejects garbage inside the nested DigestAlgorithm sequence", () => {
  const forge = forgeRequire("node-forge");
  const { privateKey, publicKey } = forge.pki.rsa.generateKeyPair({ bits: 1024, e: 3 });
  for (const algorithm of ["sha256", "sha1", "md5"]) {
    const md = forge.md[algorithm].create().update("security regression");
    assert.equal(publicKey.verify(md.digest().getBytes(), privateKey.sign(md)), true);
  }
  const md = forge.md.sha256.create().update("security regression");
  const digest = md.digest().getBytes();
  const { asn1 } = forge;
  const element = (type, constructed, value) =>
    asn1.create(asn1.Class.UNIVERSAL, type, constructed, value);
  const oid = element(asn1.Type.OID, false, asn1.oidToDer(forge.oids.sha256).getBytes());
  const nullParameter = element(asn1.Type.NULL, false, "");
  for (const algorithm of [[oid], [oid, nullParameter]]) {
    const valid = element(asn1.Type.SEQUENCE, true, [
      element(asn1.Type.SEQUENCE, true, algorithm),
      element(asn1.Type.OCTETSTRING, false, digest),
    ]);
    assert.equal(publicKey.verify(digest, privateKey.sign(asn1.toDer(valid).getBytes(), "NONE")), true);
  }
  for (const algorithm of [
    [oid, nullParameter, nullParameter],
    [oid, nullParameter, element(asn1.Type.OCTETSTRING, false, "garbage")],
    [oid, element(asn1.Type.OCTETSTRING, false, "garbage")],
    [oid, element(asn1.Type.NULL, false, "garbage")],
  ]) {
    const malformed = element(asn1.Type.SEQUENCE, true, [
      element(asn1.Type.SEQUENCE, true, algorithm),
      element(asn1.Type.OCTETSTRING, false, digest),
    ]);
    const signature = privateKey.sign(asn1.toDer(malformed).getBytes(), "NONE");
    assert.throws(() => publicKey.verify(digest, signature), /DigestInfo/);
  }
});

test("sprintf clamps excessive precision without native RangeError", () => {
  const { sprintf } = sprintfRequire("sprintf-js");
  assert.equal(sprintf("%.2f", 1.25), "1.25");
  assert.equal(sprintf("%s: %d", "count", 4), "count: 4");
  for (const specifier of ["e", "f", "g"]) {
    assert.ok(sprintf(`%.9999999999999999999999999999${specifier}`, 1.25).length < 110);
  }
  assert.doesNotThrow(() => sprintf("%.0g", 1.25));
});

test("UUID consumers throw on short buffers and preserve normal generation", () => {
  for (const parent of ["@expo/ngrok", "expo"]) {
    const require = parent === "expo"
      ? consumerRequire("cooknextdoor-mobile", "expo", "@expo/config", "@expo/config-plugins", "xcode")
      : consumerRequire("cooknextdoor-mobile", parent);
    const uuid = require("uuid");
    assert.equal(uuid.validate(uuid.v4()), true);
    for (const version of ["v3", "v5"]) {
      assert.throws(() => uuid[version]("x", uuid[version].DNS, new Uint8Array(8), 4), RangeError);
    }
  }
});

test("image-size rejects zero-length ICNS/JXL/HEIF boxes without hanging", () => {
  const require = consumerRequire("cooknextdoor-mobile", "react-native", "@react-native/community-cli-plugin", "metro");
  boundedWorker(isolatedCall(require, "image-size", `
    const assert = require("node:assert/strict");
    const icns = Buffer.alloc(16); icns.write("icns"); icns.writeUInt32BE(16, 4); icns.write("ic07", 8);
    const jxl = Buffer.concat([Buffer.from([0,0,0,12,0x4a,0x58,0x4c,0x20,13,10,135,10]), Buffer.alloc(4), Buffer.from("jxlc")]);
    const heif = Buffer.alloc(40); heif.writeUInt32BE(24, 0); heif.write("ftyp", 4); heif.write("heic", 8); heif.write("mif1", 16); heif.write("meta", 28);
    for (const buffer of [icns, jxl, heif]) assert.throws(() => dependency.imageSize(buffer));
  `));
});

test("fast-copy reports controlled depth errors", () => {
  const require = consumerRequire("api-server", "pino-pretty");
  const { copy, copyStrict } = require("fast-copy");
  assert.deepEqual(copy({ a: [1, 2] }), { a: [1, 2] });
  let input = {};
  for (let i = 0; i < 4000; i++) input = { child: input };
  for (const copier of [copy, copyStrict]) {
    assert.throws(() => copier(input), { name: "MaxDepthExceededError" });
  }
});

test("source-map indexed offsets cannot force unbounded source-node iteration", () => {
  const require = consumerRequire("cooknextdoor", "@tailwindcss/vite", "@tailwindcss/node");
  boundedWorker(isolatedCall(require, "source-map-js", `
    const assert = require("node:assert/strict");
    const indexedMap = line => ({
      version: 3,
      sections: [{
        offset: { line, column: 0 },
        map: { version: 3, sources: ["input.js"], names: [], mappings: "AAAA" }
      }]
    });
    assert.throws(() => new dependency.SourceMapConsumer(indexedMap(1000000000)), /offset line/);
    // Exercise the SourceNode loop independently of indexed-map source-content
    // lookup, which has unrelated edge cases when no content is supplied.
    const map = {
      sources: [],
      eachMapping(callback) {
        callback({ generatedLine: 1000000, generatedColumn: 0,
          originalLine: 1, originalColumn: 0, source: "input.js" });
      }
    };
    const result = dependency.SourceNode.fromStringWithSourceMap("x", map);
    assert.equal(result.toString(), "x");
  `));
});

test("shell-quote and proxy-addr use their patched upstream releases", () => {
  const expressRequire = consumerRequire("api-server", "express");
  assert.equal(expressRequire("proxy-addr/package.json").version, "2.0.8");
  const require = consumerRequire("cooknextdoor-mobile", "react-native", "@react-native/community-cli-plugin");
  // shell-quote is consumed further down the React Native toolchain.
  const lock = readFileSync("pnpm-lock.yaml", "utf8");
  assert.ok(lock.includes("shell-quote@1.11.0:"));
  assert.ok(apiRequire("express"));
  assert.ok(require("metro"));
});
