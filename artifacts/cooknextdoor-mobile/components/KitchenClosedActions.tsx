import React, { useState } from 'react';
import { View } from 'react-native';
import { router } from 'expo-router';
import { useQueryClient } from '@tanstack/react-query';
import { getListKitchenAlertsQueryKey, useCancelKitchenAlert, useListKitchenAlerts, useSubscribeKitchenAlert } from '@workspace/api-client-react';
import { useAuth } from '@/lib/auth';
import { Btn, P } from '@/components/kit';
import { errorText } from '@/lib/market';

/** Next steps when a kitchen isn't taking orders: a one-time "ordering is open" alert, or back to Discover. */
export function KitchenClosedActions({ chefId, row = false }: { chefId: number; row?: boolean }) {
  const { isSignedIn } = useAuth();
  const qc = useQueryClient();
  const alerts = useListKitchenAlerts({ query: { queryKey: getListKitchenAlertsQueryKey(), enabled: !!isSignedIn, staleTime: 30_000 } });
  const sub = useSubscribeKitchenAlert();
  const cancel = useCancelKitchenAlert();
  const [msg, setMsg] = useState('');
  const active = !!alerts.data?.find((a) => a.chefId === chefId && a.active);
  const done = () => void qc.invalidateQueries({ queryKey: getListKitchenAlertsQueryKey() });
  const fail = (e: unknown) => setMsg(errorText(e, "Couldn't update your alert."));
  const toggle = () => {
    setMsg('');
    if (!isSignedIn) { router.push('/sign-in' as never); return; }
    if (active) cancel.mutate({ chefId }, { onSuccess: done, onError: fail });
    else sub.mutate({ data: { chefId } }, { onSuccess: done, onError: fail });
  };
  const goDiscover = () => router.navigate('/' as never);
  return (
    <View style={{ gap: 8, marginTop: row ? 0 : 10 }} testID={`kitchen-closed-actions-${chefId}`}>
      <Btn label={!isSignedIn ? 'Sign in to get notified' : active ? "We'll notify you · Cancel" : 'Notify me when ordering opens'}
        icon="bell" variant={active ? 'outline' : 'primary'} loading={sub.isPending || cancel.isPending || (!!isSignedIn && alerts.isLoading)}
        onPress={toggle} testID={active ? 'button-cancel-kitchen-alert' : 'button-kitchen-alert'} />
      <Btn label="Browse kitchens taking orders" icon="compass" variant="outline" onPress={goDiscover} testID="button-browse-open-kitchens" />
      {msg ? <P size={12} bold>{msg}</P> : null}
    </View>
  );
}
