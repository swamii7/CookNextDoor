import React, { useEffect, useState } from 'react';
import { useAuth } from '@/lib/auth';
import { useLocalSearchParams } from 'expo-router';
import { getGetOrderQueryKey, useGetOrder } from '@workspace/api-client-react';
import { CustomerScreen } from '@/components/CustomerScreen';
import { Card, ErrorBox, H, P, Skeleton } from '@/components/kit';
import { getOrderToken } from '@/lib/orderStore';
import { priceOf, currencyOf, INR_REFERENCE } from '@workspace/api-client-react/money';
import { errorText } from '@/lib/market';

export default function HistoricalOrder() {
  const { userId, isLoaded } = useAuth();
  const id = Number(useLocalSearchParams<{ id: string }>().id);
  if (!isLoaded) return <Skeleton />;
  return <Receipt key={`${userId ?? 'guest'}:${id}`} userId={userId ?? null} id={id} />;
}
function Receipt({ userId, id }: { userId: string | null; id: number }) {
  const [token, setToken] = useState<string | null | undefined>(undefined);
  useEffect(() => {
    let active = true;
    void getOrderToken(id, userId).then(value => { if (active) setToken(value); });
    return () => { active = false; };
  }, [id, userId]);
  const q = useGetOrder(id, {
    query: { queryKey: [...getGetOrderQueryKey(id), userId, 'historical'], enabled: Number.isSafeInteger(id) && id > 0 && token !== undefined && (!!userId || !!token), refetchInterval: 30_000 },
    request: token ? { headers: { Authorization: `Bearer ${token}` } } : undefined,
  });
  if (token === undefined || q.isLoading) return <Skeleton />;
  if (!userId && !token) return <CustomerScreen><ErrorBox message="No receipt token is saved on this device. Sign in with the account that placed this purchase." /></CustomerScreen>;
  if (q.isError || !q.data) return <CustomerScreen><ErrorBox message={errorText(q.error, 'Historical order unavailable for this account.')} onRetry={() => void q.refetch()} /></CustomerScreen>;
  const o = q.data;
  // Historical receipts must retain their actual currency, never relabel USD as INR.
  const money = (value: number) => priceOf(o, value);
  return <CustomerScreen><H>Historical purchase #{o.id}</H><P muted>Read-only receipt; no new payment is collected.</P>
    {currencyOf(o) === 'USD' && <P muted>Approximate rupee values at the {INR_REFERENCE.date} reference rate. Original payment unchanged.</P>}
    <Card><H size={19}>{o.chefName}</H><P>Status: {o.status}</P><P>Payment: {o.paymentStatus ?? 'Unknown'}</P><P>{o.fulfillment} · {o.scheduledTime}</P></Card>
    <Card>{o.items.map(i => <P key={i.id}>{i.quantity} × {i.name} · {money(i.unitPrice * i.quantity)}</P>)}<P>Subtotal: {money(o.subtotal)}</P><P>Historical platform fee: {money(o.platformFee)}</P><P>Delivery: {money(o.deliveryFee)}</P><P>Tip: {money(o.tip)}</P><P>Discount: {money(o.rewardsDiscount)}</P><P bold>Total: {money(o.total)}</P></Card>
    {o.pickupAddress ? <Card><H size={17}>Pickup</H><P>{o.pickupAddress}</P><P>{o.pickupInstructions}</P></Card> : null}
    {o.deliveryAddress ? <Card><H size={17}>Delivery</H><P>{o.deliveryAddress}</P><P>{o.deliveryStatus}</P></Card> : null}
  </CustomerScreen>;
}
