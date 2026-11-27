import React, { useEffect, useState } from 'react';
import { useAuth } from '@/lib/auth';
import { router } from 'expo-router';
import { getListOrdersQueryKey, useListOrders } from '@workspace/api-client-react';
import { CustomerScreen } from '@/components/CustomerScreen';
import { Btn, Card, ErrorBox, H, P, Skeleton } from '@/components/kit';
import { getStoredOrders, type StoredOrder } from '@/lib/orderStore';
import { errorText } from '@/lib/market';

export default function History() {
  const { userId, isLoaded } = useAuth();
  if (!isLoaded) return <Skeleton />;
  return <HistoryContent key={userId ?? 'guest'} userId={userId ?? null} />;
}
function HistoryContent({ userId }: { userId: string | null }) {
  const [local, setLocal] = useState<StoredOrder[]>([]);
  const q = useListOrders({ query: { queryKey: [...getListOrdersQueryKey(), userId], enabled: !!userId } });
  useEffect(() => {
    let active = true;
    void getStoredOrders(userId).then(rows => { if (active) setLocal(rows); });
    return () => { active = false; };
  }, [userId]);
  const remote = q.data ?? [];
  const localOnly = local.filter(o => !remote.some(r => r.id === o.id));
  return <CustomerScreen><H>Historical orders</H>
    <P muted>These are earlier purchases, separate from test orders. New payments remain unavailable.</P>
    {!userId ? <P>Showing purchase receipts saved on this device before account-specific storage. Sign in to see purchases linked to your account.</P> : null}
    {userId && q.isLoading ? <Skeleton /> : q.isError ? <ErrorBox message={errorText(q.error)} onRetry={() => void q.refetch()} /> : null}
    {remote.map(o => <Card key={o.id}><H size={17}>{o.chefName} · #{o.id}</H><P>{o.status} · {o.paymentStatus}</P><Btn label="View historical order" onPress={() => router.push(`/historical-order/${o.id}` as never)} /></Card>)}
    {localOnly.map(o => <Card key={o.id}><H size={17}>Saved purchase #{o.id}</H><Btn label="View saved receipt" onPress={() => router.push(`/historical-order/${o.id}` as never)} /></Card>)}
    {!remote.length && !localOnly.length && (!userId || !q.isLoading) ? <P>No historical orders found for this account or device.</P> : null}
  </CustomerScreen>;
}
