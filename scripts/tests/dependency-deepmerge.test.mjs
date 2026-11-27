import assert from "node:assert/strict";
import { test } from "node:test";
import { consumerRequire } from "./dependency-helpers.mjs";

const require = consumerRequire("cooknextdoor-mobile", "expo", "@expo/config");
const dangerousKeys = ["__proto__", "constructor", "prototype"];

function assertSafe(result) {
  assert.equal(Object.getPrototypeOf(result), Object.prototype);
  assert.equal(result.poisoned, undefined);
  for (const key of dangerousKeys) {
    assert.equal(Object.hasOwn(result, key), false, `${key} must not be copied`);
  }
  assert.equal(Object.prototype.poisoned, undefined);
}

for (const entry of ["deepmerge", "deepmerge/dist/umd.js"]) {
  const merge = require(entry);

  test(`${entry}: GHSA-gcqx-w48m-w2h4 cannot poison null-prototype or own-key targets`, () => {
    for (const key of dangerousKeys) {
      const source = JSON.parse(`{"${key}":{"poisoned":true},"safe":42}`);
      for (const target of [
        Object.create(null),
        JSON.parse(`{"${key}":{},"existing":true}`),
      ]) {
        for (const options of [{}, { clone: false }]) {
          const result = merge(target, source, options);
          assertSafe(result);
          assert.equal(result.safe, 42);
          // Neither operand is sanitized by mutating the caller's object.
          assert.equal(Object.hasOwn(source, key), true);
          assert.equal(source[key].poisoned, true);
          assert.equal(Object.getPrototypeOf(target),
            Object.hasOwn(target, "existing") ? Object.prototype : null);
        }
      }
    }
  });

  test(`${entry}: unsafe keys are rejected before getters or custom merge callbacks run`, () => {
    for (const key of dangerousKeys) {
      const malicious = { safe: 42 };
      Object.defineProperty(malicious, key, {
        enumerable: true,
        get() { assert.fail(`unsafe ${key} getter was evaluated`); },
      });
      const options = {
        customMerge(candidate) {
          assert.ok(!dangerousKeys.includes(candidate));
          return undefined;
        },
      };
      for (const result of [
        merge(malicious, {}, options),
        merge(Object.create(null), malicious, options),
        merge(JSON.parse(`{"${key}":{}}`), malicious, options),
      ]) {
        assertSafe(result);
        assert.equal(result.safe, 42);
      }
    }
  });

  test(`${entry}: recursive clones and array elements retain the security guard`, () => {
    const malicious = JSON.parse('{"__proto__":{"poisoned":true},"safe":42}');
    for (const result of [
      merge({ nested: malicious }, {}).nested,
      merge({}, { nested: malicious }).nested,
      merge([], [malicious])[0],
      merge([malicious], [])[0],
      merge([], malicious),
      merge.all([malicious, { retained: true }]),
    ]) {
      assertSafe(result);
      assert.equal(result.safe, 42);
    }
    assert.equal(Object.hasOwn(malicious, "__proto__"), true);
  });
}
