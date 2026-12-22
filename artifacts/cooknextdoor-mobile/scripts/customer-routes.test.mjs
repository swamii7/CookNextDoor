import test from 'node:test';
import assert from 'node:assert/strict';
import ts from 'typescript';
import { readFileSync } from 'node:fs';

const source = readFileSync(new URL('../lib/notificationRoute.ts', import.meta.url), 'utf8');
const js = ts.transpile(source, { module: ts.ModuleKind.ES2022 });
const { notificationRoute } = await import(`data:text/javascript;base64,${Buffer.from(js).toString('base64')}`);

test('current and old pickup notifications open the same native order detail', () => {
  assert.equal(notificationRoute('/orders/42'), '/order/42');
  assert.equal(notificationRoute('/orders/42?source=notification'), '/order/42');
  assert.equal(notificationRoute('/test-orders/42'), '/order/42');
  assert.equal(notificationRoute('/test-orders/42?source=notification'), '/order/42');
});
test('legacy paid orders cannot open unrelated pickup orders with the same id', () => {
  assert.equal(notificationRoute('/order/42'), '/historical-order/42');
});
test('chef portal links stay in notifications now that chef tools live in a separate app', () => {
  for (const route of ['/chef/orders', '/kitchen', '/kitchen/orders', '/chef-portal', '/chef-portal/orders']) {
    assert.equal(notificationRoute(route), '/notifications');
  }
});
test('unknown, external and malformed targets stay within notifications', () => {
  for (const route of [undefined, null, '', '//evil.example', 'https://evil.example', '/admin', '/orders/nope', '/orders/0', '/orders/-1', '/test-orders/nope', '/test-orders/-1']) {
    assert.equal(notificationRoute(route), '/notifications');
  }
});
