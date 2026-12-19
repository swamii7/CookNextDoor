import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import ts from 'typescript';

async function load(url) {
  const js = ts.transpile(readFileSync(url, 'utf8'), {module: ts.ModuleKind.ES2022, target: ts.ScriptTarget.ES2022});
  return import(`data:text/javascript;base64,${Buffer.from(js).toString('base64')}`);
}
const {inr, rupeeCart} = await load(new URL('../lib/market.ts', import.meta.url));
const {priceOf} = await load(new URL(import.meta.resolve('@workspace/api-client-react/money')));

test('mobile and web display rupees with Indian grouping and paise', () => {
  for (const [value, expected] of [[0,'₹0'], [125,'₹125'], [123456.5,'₹1,23,456.50']]) {
    assert.equal(inr(value), expected);
    assert.equal(priceOf({currency:'INR'}, value), expected);
  }
});

test('foreign receipts show an estimate and foreign items cannot be checked out', () => {
  assert.equal(priceOf({currency:'USD'}, 10), '≈ ₹957.80');
  assert.equal(rupeeCart([{currency:'INR'},{currency:'USD'}]), false);
  assert.equal(rupeeCart([{currency:'INR'}]), true);
});
