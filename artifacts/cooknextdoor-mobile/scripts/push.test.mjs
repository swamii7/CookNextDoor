import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import ts from 'typescript';

// Evaluate the real hook with local mocks, without loading native Expo modules.
function loadLib(name, modules = {}) {
  const source = readFileSync(new URL(`../lib/${name}.ts`, import.meta.url), 'utf8');
  const js = ts.transpile(source, { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 });
  const exports = {};
  const resolve = id => {
    if (!Object.hasOwn(modules, id)) throw new Error(`Unexpected import: ${id}`);
    return modules[id];
  };
  new Function('exports', 'require', js)(exports, resolve);
  return exports;
}

test('startup and live delivery open one screen per notification, even for the same order', () => {
  const tap = identifier => ({ notification: { request: {
    identifier, content: { data: { orderId: 42 } },
  } } });
  const routes = [];
  const cleanups = [];
  const subscription = () => ({ remove() {} });
  let listener;
  let pending = tap('first');
  let clears = 0;
  const modules = {
    react: { useEffect: effect => cleanups.push(effect()) },
    'react-native': { Platform: { OS: 'ios' }, AppState: { addEventListener: subscription } },
    '@tanstack/react-query': { useQueryClient: () => ({ invalidateQueries: async () => {} }) },
    '@workspace/api-client-react': { getListNotificationsQueryKey: () => ['notifications'] },
    '@react-native-async-storage/async-storage': { default: { getItem: async () => null } },
    'expo-constants': { default: { executionEnvironment: 'standalone' }, ExecutionEnvironment: { StoreClient: 'storeClient' } },
    'expo-device': { isDevice: true },
    'expo-router': { useRootNavigationState: () => ({ key: 'root' }), router: { push: path => routes.push(path) } },
    './notificationRoute': loadLib('notificationRoute'),
    'expo-notifications': {
      setNotificationHandler() {},
      getPermissionsAsync: async () => ({ granted: false }),
      addPushTokenListener: subscription,
      addNotificationReceivedListener: subscription,
      addNotificationResponseReceivedListener(callback) {
        listener = callback;
        return { remove() { listener = undefined; } };
      },
      getLastNotificationResponse: () => pending,
      clearLastNotificationResponse() { pending = null; clears++; },
    },
  };
  const start = () => loadLib('push', modules).usePush('customer');
  const stop = () => cleanups.splice(0).forEach(cleanup => cleanup?.());

  start();
  assert.deepEqual(routes, ['/order/42']);
  assert.equal(pending, null);
  listener(tap('first')); // Same identifier, separate response object.
  assert.deepEqual(routes, ['/order/42']);
  assert.equal(clears, 1);

  pending = tap('second');
  listener(pending);
  assert.deepEqual(routes, ['/order/42', '/order/42']);
  assert.equal(clears, 2);
  assert.equal(pending, null);
  stop();

  // A fresh JS runtime cannot rely on the previous module's in-memory tap ID.
  start();
  assert.deepEqual(routes, ['/order/42', '/order/42']);
  stop();
});
