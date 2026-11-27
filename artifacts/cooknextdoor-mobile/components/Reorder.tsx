import React, { useEffect, useRef, useState } from 'react';
import { router } from 'expo-router';
import { getDish, type TestOrder } from '@workspace/api-client-react';
import { useCart, type CartItem } from '@/context/CartContext';
import { Btn, Card, P } from './kit';
import { inr } from '@/lib/market';

export function Reorder({ order }: { order: TestOrder }) {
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
  return <Card><Btn label="Reorder" loading={busy} onPress={() => void check()} testID="button-reorder" />
    {notes.map((n, i) => <P key={i}>{n}</P>)}
    {proposal ? proposal.length ? <>
      {proposal.map(i => <P key={i.dishId}>{i.quantity} × {i.name} · {inr(i.price * i.quantity)}</P>)}
      <P>Platform fee ₹0. Test only: no charge or fulfilment. Stock and prices are checked again at checkout.</P>
      <P>{cart.items.length ? 'This replaces all items currently in your cart.' : 'Add these items to your cart?'}</P>
      <Btn label={cart.items.length ? 'Replace cart with these items' : 'Add to cart'} onPress={() => {
        cart.clearCart();
        proposal.forEach(i => cart.addItem(order.chefId, i, i.quantity));
        router.push('/cart');
      }} /><Btn label="Keep current cart" variant="ghost" onPress={() => { setProposal(null); setNotes([]); }} />
    </> : <P>None of these dishes can be reordered right now. Your cart is unchanged.</P> : null}
  </Card>;
}
