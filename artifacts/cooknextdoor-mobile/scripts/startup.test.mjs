import assert from 'node:assert/strict';
import test from 'node:test';
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
import ts from 'typescript';

const require = createRequire(import.meta.url);
const app = require('../app.json').expo;
const matrix = require('../node_modules/expo/bundledNativeModules.json');

test('React and React DOM match the mobile runtime, not the website catalog', () => {
  for (const name of ['react', 'react-dom']) {
    assert.equal(require(`${name}/package.json`).version, matrix[name]);
  }
});

test('mobile startup keeps the splash image and order channel', () => {
  const options = name => app.plugins.find(plugin => plugin[0] === name)?.[1];
  assert.equal(options('expo-splash-screen').image, app.icon);
  assert.equal(options('expo-notifications').defaultChannel, 'orders');
  assert.notEqual(options('expo-build-properties').ios?.enableSceneSupport, false);
});

test('Android release keeps native startup classes intact', () => {
  const props = app.plugins.find(plugin => plugin[0] === 'expo-build-properties')?.[1];
  assert.equal(props?.android?.enableMinifyInReleaseBuilds, false);
  assert.notEqual(props?.android?.enableShrinkResourcesInReleaseBuilds, true);
});

const source = readFileSync(new URL('../lib/phoneAuth.ts', import.meta.url), 'utf8');
const js = ts.transpile(source, { module: ts.ModuleKind.ES2022, target: ts.ScriptTarget.ES2022 });
const auth = await import(`data:text/javascript;base64,${Buffer.from(js).toString('base64')}`);

test('phone sign-in prepares one code and completes the same challenge', async () => {
  let requests = 0;
  const signIn = {
    id: 'signin', create: async () => signIn,
    supportedFirstFactors: [{ strategy: 'phone_code', phoneNumberId: 'phone' }],
    prepareFirstFactor: async options => {
      assert.deepEqual(options, { strategy: 'phone_code', phoneNumberId: 'phone' });
      requests++;
    },
    attemptFirstFactor: async () => ({ status: 'complete', createdSessionId: 'session' }),
  };
  await auth.requestCode('phone', signIn, {});
  await auth.requestCode('phone', signIn, {});
  assert.equal(requests, 1);
  assert.equal(await auth.submitChallenge(auth.getChallenge(), signIn, {}, '123456'), 'session');
  auth.clearChallenge();
});
