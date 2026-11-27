import test from 'node:test';
import assert from 'node:assert/strict';
import ts from 'typescript';
import { readFileSync } from 'node:fs';

const source = readFileSync(new URL('../lib/notificationRoute.ts', import.meta.url), 'utf8');
const js = ts.transpile(source, { module: ts.ModuleKind.ES2022 });
const { notificationRoute } = await import(`data:text/javascript;base64,${Buffer.from(js).toString('base64')}`);

test('test order notifications open the native test detail', () => {
  assert.equal(notificationRoute('/test-orders/42'), '/order/42');
  assert.equal(notificationRoute('/test-orders/42?source=notification'), '/order/42');
});
test('legacy paid orders cannot open unrelated test orders with the same id', () => {
  assert.equal(notificationRoute('/order/42'), '/historical-order/42');
});
test('kitchen aliases point to existing native routes', () => {
  for (const route of ['/chef/orders', '/kitchen/orders', '/chef-portal/orders']) {
    assert.equal(notificationRoute(route), '/chef-portal/orders');
  }
  assert.equal(notificationRoute('/kitchen'), '/chef-portal');
});
test('unknown, external and malformed targets stay within notifications', () => {
  for (const route of [undefined, null, '', '//evil.example', 'https://evil.example', '/admin', '/test-orders/nope', '/test-orders/-1']) {
    assert.equal(notificationRoute(route), '/notifications');
  }
});
