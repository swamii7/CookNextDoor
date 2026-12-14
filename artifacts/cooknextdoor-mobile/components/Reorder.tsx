import React, { useEffect, useRef, useState } from 'react';
import { router } from 'expo-router';
import { getDish, getKitchenAvailability, type TestOrder } from '@workspace/api-client-react';
import { acceptsOrders } from '@/hooks/useKitchenOrdering';
import { useCart, type CartItem } from '@/context/CartContext';
import { Btn, Card, P } from './kit';
import { inr } from '@/lib/market';

/** Checks live stock, price and kitchen status before offering a fresh cart. `autoStart` runs the check on open (from the orders list). */
export function Reorder({ order, autoStart = false }: { order: TestOrder; autoStart?: boolean }) {
  const cart = useCart();
  const [busy, setBusy] = useState(false);
  const [proposal, setProposal] = useState<CartItem[] | null>(null);
  const [notes, setNotes] = useState<string[]>([]);
  const mounted = useRef(true);
  useEffect(() => { mounted.current = true; return () => { mounted.current = false; }; }, []);
  const check = async () => {
    setBusy(true); setProposal(null);
    const next: CartItem[] = [];
    const changes: string[] = [];
    // Same rule as adding from the menu: a paused kitchen or one without saved hours can't take orders.
    // A failed status check doesn't block; checkout re-checks the schedule.
    try {
      const k = await getKitchenAvailability(order.chefId);
      if (!acceptsOrders(k)) {
        if (!mounted.current) return;
        setNotes([k.reason || "This kitchen isn't taking orders right now."]); setProposal([]); setBusy(false); return;
      }
    } catch { /* fall through to per-dish checks */ }
    for (const old of order.items) {
      try {
        const d = await getDish(old.dishId, { cache: 'no-store' });
        if (!d.published || d.quantityAvailable <= 0 || d.chefId !== order.chefId || (d.currency ?? 'INR') !== 'INR') {
          changes.push(`${old.name} is unavailable for INR test ordering.`); continue;
        }
        const quantity = Math.min(old.quantity, d.quantityAvailable);
        if (quantity < old.quantity) changes.push(`${d.name}: reduced to ${quantity} portions.`);
        if (d.price !== old.unitPrice) changes.push(`${d.name}: ${inr(old.unitPrice)} → ${inr(d.price)}.`);
        next.push({ dishId: d.id, name: d.name, image: d.image, price: d.price, quantity, chefName: d.chefName, kitchenName: d.chefKitchenName ?? undefined, currency: 'INR' });
      } catch { changes.push(`${old.name} could not be checked. It has not been added.`); }
    }
    if (!mounted.current) return;
    setNotes(changes); setProposal(next); setBusy(false);
  };
  const started = useRef(false);
  useEffect(() => { if (autoStart && !started.current) { started.current = true; void check(); } });
  const otherKitchen = cart.items.length > 0 && cart.chefId !== null && cart.chefId !== order.chefId;
  return <Card><Btn label="Reorder" loading={busy} onPress={() => void check()} testID="button-reorder" />
    {notes.map((n, i) => <P key={i}>{n}</P>)}
    {proposal ? proposal.length ? <>
      {proposal.map(i => <P key={i.dishId}>{i.quantity} × {i.name} · {inr(i.price * i.quantity)}</P>)}
      <P>Platform fee ₹0. Test only: no charge or fulfilment. Stock and prices are checked again at checkout.</P>
      <P>{otherKitchen ? 'Your cart has items from another kitchen. They will be removed and replaced with these.' : cart.items.length ? 'This replaces all items currently in your cart.' : 'Add these items to your cart?'}</P>
      <Btn label={cart.items.length ? 'Replace cart with these items' : 'Add to cart'} onPress={() => {
        cart.clearCart();
        proposal.forEach(i => cart.addItem(order.chefId, i, i.quantity));
        router.push('/cart');
      }} /><Btn label="Keep current cart" variant="ghost" onPress={() => { setProposal(null); setNotes([]); }} />
    </> : <P>Nothing can be reordered right now. Your cart is unchanged.</P> : null}
  </Card>;
}
