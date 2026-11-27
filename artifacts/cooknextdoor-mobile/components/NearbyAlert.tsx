import React, { useState } from 'react';
import { View } from 'react-native';
import { router } from 'expo-router';
import { useAuth } from '@/lib/auth';
import { useQueryClient } from '@tanstack/react-query';
import {
  getListAvailabilityAlertsQueryKey, useCancelAvailabilityAlert, useJoinWaitlist, useListAvailabilityAlerts, useSubscribeAvailabilityAlert,
} from '@workspace/api-client-react';
import { Btn, Card, Field, H, P } from '@/components/kit';
import { errorText } from '@/lib/market';

/** Nearby-kitchen alert (signed in) or waitlist (signed out), as on the website. */
export function NearbyAlert({ here }: { here: { lat: number; lng: number; label?: string } }) {
  const { isSignedIn } = useAuth();
  const qc = useQueryClient();
  const alerts = useListAvailabilityAlerts({ query: { queryKey: getListAvailabilityAlertsQueryKey(), enabled: !!isSignedIn, refetchInterval: 30_000 } });
  const sub = useSubscribeAvailabilityAlert();
  const cancel = useCancelAvailabilityAlert();
  const wait = useJoinWaitlist();
  const [contact, setContact] = useState('');
  const [msg, setMsg] = useState('');
  const lat = Number(here.lat.toFixed(3)), lng = Number(here.lng.toFixed(3));
  const found = alerts.data?.find((a) => a.lat === lat && a.lng === lng);
  const active = !!found?.active;
  const done = () => void qc.invalidateQueries({ queryKey: getListAvailabilityAlertsQueryKey() });
  const fail = (e: unknown) => setMsg(errorText(e, "Couldn't update your alert."));

  if (!isSignedIn) {
    return (
      <Card>
        <H size={16}>Join the waitlist for this area</H>
        <P muted size={13}>Leave an email or phone and we will tell you when kitchens open near {here.label || 'you'}.</P>
        <View style={{ height: 8 }} />
        <Field label="Email or phone" value={contact} onChangeText={setContact} autoCapitalize="none" testID="input-waitlist" />
        {msg ? <P bold size={13}>{msg}</P> : null}
        <Btn label="Notify me" loading={wait.isPending} testID="button-waitlist" onPress={() => {
          if (contact.trim().length < 3) return setMsg('Enter an email or phone number.');
          wait.mutate({ data: { contact: contact.trim(), area: here.label, lat, lng } }, { onSuccess: () => { setContact(''); setMsg("You're on the list."); }, onError: fail });
        }} />
        <Btn label="Or sign in for in-app alerts" variant="ghost" onPress={() => router.push('/sign-in' as never)} />
      </Card>
    );
  }
  return (
    <Card tone={active ? 'shelf' : undefined}>
      <H size={16}>{active ? 'Your nearby-kitchen alert is on' : 'Know when a nearby kitchen has food'}</H>
      <P muted size={13}>{active ? `We'll notify you when a kitchen near ${found?.area || here.label || 'this place'} has dishes.` : `Get a notification when a kitchen within 15 km of ${here.label || 'this place'} publishes food.`}</P>
      {msg ? <P bold size={13}>{msg}</P> : null}
      <Btn label={active ? 'Turn off alert' : 'Alert me'} variant={active ? 'outline' : 'primary'} icon="bell" style={{ marginTop: 8 }}
        loading={sub.isPending || cancel.isPending || alerts.isLoading} testID="button-nearby-alert"
        onPress={() => { setMsg(''); if (active && found) cancel.mutate({ id: found.id }, { onSuccess: done, onError: fail }); else sub.mutate({ data: { area: here.label || 'My area', lat, lng } }, { onSuccess: done, onError: fail }); }} />
    </Card>
  );
}
