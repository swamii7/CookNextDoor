import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import React, { act, isValidElement } from 'react';
import { createRoot } from 'react-dom/client';
import ts from 'typescript';

// Load the real provider and screen logic without booting Metro or native views.
function load(path, modules) {
  const source = readFileSync(new URL(`../${path}`, import.meta.url), 'utf8');
  const js = ts.transpile(source, {
    jsx: ts.JsxEmit.React, target: ts.ScriptTarget.ES2022,
    module: ts.ModuleKind.CommonJS, esModuleInterop: true,
  }, path);
  const exports = {};
  new Function('exports', 'require', js)(exports, (id) => {
    assert.ok(id in modules, `Unexpected import: ${id}`);
    return modules[id];
  });
  return exports;
}

function nodes(tree) {
  return React.Children.toArray(tree).flatMap(child =>
    isValidElement(child) ? [child, ...nodes(child.props.children)] : []);
}

test('a restored sample missing from the menu cannot be ordered; removing it preserves the rest', async t => {
  const chefId = 17;
  const sample = { dishId: 10, name: 'Sample curry', image: '', chefName: 'Cook', price: 90, quantity: 1 };
  const meal = { ...sample, dishId: 11, name: 'Dal', price: 125, quantity: 2 };
  const key = 'cnd_cart:customer';
  const saved = new Map([[key, JSON.stringify({ chefId, items: [sample, meal] })]]);
  const orders = [];
  // Even stale pickup inventory offering BOTH dishes must not override the menu.
  const at = new Date(Date.now() + 86400000).toISOString();
  const stock = [sample, meal].map(({ dishId }) => ({ dishId, remaining: 5, preparationMinutes: 30 }));
  const queryKey = () => [];
  const modules = {
    react: React,
    '@react-native-async-storage/async-storage': {
      getItem: async k => saved.get(k), setItem: async (k, v) => { saved.set(k, v); },
    },
    '@/lib/auth': { useAuth: () => ({ userId: 'customer', isSignedIn: true }) },
    'react-native': { StyleSheet: { create: s => s }, View: 'View', Text: 'Text', Pressable: 'Pressable', ScrollView: 'ScrollView' },
    'react-native-safe-area-context': { useSafeAreaInsets: () => ({ bottom: 0 }) },
    '@expo/vector-icons': { Feather: 'Feather' },
    'expo-image': { Image: 'Image' },
    'expo-router': {},
    '@/hooks/useColors': { useColors: () => ({}) },
    '@/hooks/useCustomerLocation': { useCustomerLocation: () => ({}) },
    '@/lib/assetUrl': { resolveAssetUrl: url => url },
    '@/lib/market': load('lib/market.ts', {}),
    '@/components/kit': new Proxy({}, { get: (_, name) => name }),
    '@/components/KeyboardAwareScrollViewCompat': { KeyboardAwareScrollViewCompat: 'KeyboardScroll' },
    '@tanstack/react-query': { useQueryClient: () => ({}) },
    '@workspace/api-client-react': {
      getGetChefQueryKey: queryKey, getGetKitchenAvailabilityQueryKey: queryKey,
      getListKitchenSlotsQueryKey: queryKey, getGetMarketProfileQueryKey: queryKey,
      getListMarketAddressesQueryKey: queryKey,
      useGetChef: id => ({ data: id === chefId ? { dishes: [
        { id: meal.dishId, published: true, price: meal.price, quantityAvailable: 5 },
      ] } : undefined }),
      useGetKitchenAvailability: () => ({ data: { available: true, settings: { paused: false } } }),
      useListKitchenSlots: () => ({ data: [{ at, remaining: 10, stock }] }),
      useGetMarketProfile: () => ({ data: { name: 'Customer', phone: '0000000000' } }),
      useListMarketAddresses: () => ({ data: [{ id: 1, label: 'Home', lat: 19, lng: 73 }] }),
      usePlaceTestOrder: () => ({ mutate: ({ data }) => orders.push(data) }),
    },
  };
  const context = load('context/CartContext.tsx', modules);
  modules['@/context/CartContext'] = context;
  const { CartScreen } = load('app/cart.tsx', modules);
  const { default: CheckoutScreen } = load('app/checkout.tsx', modules);

  // React runs state, context, persistence and cleanup effects. Capture the JSX
  // before host rendering so the test can press the screens' actual handlers.
  globalThis.IS_REACT_ACT_ENVIRONMENT = true;
  globalThis.window = { HTMLIFrameElement: class {} };
  const root = createRoot({ nodeType: 1, tagName: 'DIV', addEventListener() {},
    ownerDocument: { addEventListener() {}, defaultView: window } });
  t.after(async () => {
    await act(() => root.unmount());
    delete globalThis.window;
    delete globalThis.IS_REACT_ACT_ENVIRONMENT;
  });
  let cart, cartView, checkout;
  function Probe() {
    cart = context.useCart();
    cartView = nodes(CartScreen({}));
    checkout = nodes(CheckoutScreen());
    return null;
  }
  const restore = id => act(async () => {
    root.render(React.createElement(context.CartProvider, { key: id }, React.createElement(Probe)));
  });
  const control = id => checkout.find(n => n.props.testID === id)?.props;
  async function attemptOrder() {
    await act(() => control(`slot-${at}`).onPress());
    await act(() => control('checkbox-cash-pickup').onToggle());
    await act(() => control('button-place-order').onPress());
  }

  await restore('initial');
  assert.deepEqual(cart.items, [sample, meal]);
  const cards = cartView.filter(n => n.type === 'Card');
  const sampleRow = cards.map(card => nodes(card.props.children))
    .find(row => row.some(n => n.props.children === sample.name));
  assert.ok(sampleRow.some(n => n.props.children === 'No longer on the menu'));
  await attemptOrder();
  assert.equal(control('text-checkout-error').children, 'Some portions are unavailable. Update your cart.');
  assert.deepEqual(orders, []);

  const trash = sampleRow.find(n => n.type === 'Pressable' && n.props.children?.props.name === 'trash-2');
  await act(() => trash.props.onPress());
  assert.deepEqual(cart.items, [meal]);
  assert.equal(cart.itemCount, 2);
  assert.equal(cart.subtotal, 250);
  assert.ok(!cartView.some(n => n.props.children === 'No longer on the menu'));
  assert.deepEqual(JSON.parse(saved.get(key)), { chefId, items: [meal] });

  await restore('reopened');
  assert.deepEqual(cart.items, [meal]);
  assert.equal(control('text-checkout-error'), undefined);
  await attemptOrder();
  assert.equal(orders.length, 1);
  assert.equal(orders[0].chefId, chefId);
  assert.deepEqual(orders[0].items, [{ dishId: meal.dishId, quantity: 2, expectedPrice: 125 }]);
});
