import assert from 'node:assert/strict';
import test from 'node:test';
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
import ts from 'typescript';

const require = createRequire(import.meta.url);
const app = require('../app.json').expo;
const matrix = require('../node_modules/expo/bundledNativeModules.json');

test('release bundling resolves the Expo preset from the mobile package', () => {
  const { dependencies } = require('../package.json');
  assert.ok(dependencies['babel-preset-expo']);
  const config = require('../babel.config.js')({ cache() {} });
  assert.equal(config.presets[0][0], require.resolve('babel-preset-expo'));
  const result = require('@babel/core').transformFileSync(require.resolve('../app/_layout.tsx'), {
    configFile: require.resolve('../babel.config.js'),
    envName: 'production',
    caller: { name: 'metro', platform: 'ios', isDev: false },
  });
  assert.ok(result.code.length > 0);
});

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

test('Android release shrinks code but preserves reflected Expo and React Native JNI entry points', () => {
  const android = app.plugins.find(plugin => plugin[0] === 'expo-build-properties')?.[1].android;
  assert.equal(android.enableMinifyInReleaseBuilds, true);
  const rules = android.extraProguardRules.split('\n').map(line => line.trim());
  for (const group of ['expo.modules', 'com.facebook.react', 'com.facebook.hermes', 'com.facebook.jni', 'com.swmansion', 'com.reactnativecommunity.asyncstorage']) {
    assert.ok(rules.includes(`-keep class ${group}.** { *; }`), `Missing native protection for ${group}`);
  }
  assert.ok(rules.includes('-keep class kotlin.Metadata { *; }'));
  assert.ok(rules.includes('-keepattributes *Annotation*,Signature,InnerClasses,EnclosingMethod,Exceptions'));
  assert.ok(rules.includes('-keep class expo.modules.ExpoModulesPackageList { *; }'));
  assert.ok(rules.includes('-keep interface com.facebook.react.interfaces.TaskInterface'));
  assert.ok(rules.includes('-keepclassmembers class com.facebook.react.runtime.ReactHostImpl { com.facebook.react.interfaces.TaskInterface reload(java.lang.String); }'));
  assert.ok(!rules.some(line => /^-dont(shrink|optimize|obfuscate)\b/.test(line)));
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
