import React, { useState } from 'react';
import { Platform, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useColors } from '@/hooks/useColors';
import { useCustomerLocation } from '@/hooks/useCustomerLocation';
import { finishPermissionsIntro } from '@/hooks/usePermissionsIntro';
import { useMyProfile } from '@/hooks/useMyProfile';
import { pushSupported, requestPushPermission, skipPushPermission } from '@/lib/push';
import { Btn } from '@/components/kit';
import { RADIUS_KM } from '@/lib/market';

type Ask = 'idle' | 'busy' | 'granted' | 'denied';

function PermissionCard({ icon, title, body, state, onAllow }: {
  icon: React.ComponentProps<typeof Feather>['name']; title: string; body: string; state: Ask; onAllow: () => void;
}) {
  const c = useColors();
  return (
    <View style={[st.card, { backgroundColor: c.card, borderColor: c.border, borderRadius: c.radius * 1.5 }]}>
      <View style={[st.icon, { backgroundColor: c.secondary }]}><Feather name={icon} size={22} color={c.primary} /></View>
      <View style={{ flex: 1, gap: 4 }}>
        <Text style={[st.cardTitle, { color: c.heading }]}>{title}</Text>
        <Text style={[st.cardBody, { color: c.mutedForeground }]}>{body}</Text>
        {state === 'granted' ? (
          <Text style={[st.status, { color: c.heading }]}><Feather name="check-circle" size={14} /> Allowed</Text>
        ) : state === 'denied' ? (
          <Text style={[st.status, { color: c.mutedForeground }]}>Not allowed. You can turn it on later in phone settings.</Text>
        ) : (
          <Btn label="Allow" variant="outline" loading={state === 'busy'} onPress={onAllow} style={{ alignSelf: 'flex-start', marginTop: 6, minHeight: 40 }} />
        )}
      </View>
    </View>
  );
}

export default function Permissions() {
  const c = useColors();
  const insets = useSafeAreaInsets();
  const { firstName } = useMyProfile();
  const loc = useCustomerLocation();
  const [location, setLocation] = useState<Ask>(loc.location?.source === 'device' ? 'granted' : 'idle');
  const [push, setPush] = useState<Ask>('idle');
  const topPad = Platform.OS === 'web' ? 67 : insets.top + 16;

  const allowLocation = async () => {
    setLocation('busy');
    await loc.requestLocation();
  };
  // requestLocation reports back through the shared location store.
  React.useEffect(() => {
    if (location !== 'busy') return;
    if (loc.location?.source === 'device') setLocation('granted');
    else if (loc.status === 'denied') setLocation('denied');
  }, [location, loc.location, loc.status]);

  const allowPush = async () => {
    setPush('busy');
    const r = await requestPushPermission();
    setPush(r === 'granted' ? 'granted' : 'denied');
  };

  const finish = () => {
    if (push === 'idle' || push === 'busy') void skipPushPermission();
    finishPermissionsIntro();
  };

  return (
    <View style={{ flex: 1, backgroundColor: c.background }}>
      <ScrollView contentContainerStyle={{ padding: 24, paddingTop: topPad, paddingBottom: 32 + (Platform.OS === 'web' ? 34 : insets.bottom), gap: 14 }}>
        <Text style={[st.title, { color: c.heading }]}>{firstName ? `Thanks, ${firstName}!` : 'Almost done'}</Text>
        <Text style={[st.sub, { color: c.mutedForeground }]}>Allow these so the app works best. You can skip and change them anytime.</Text>
        <PermissionCard
          icon="map-pin"
          title="Your location"
          body={`Find home cooks within ${RADIUS_KM} km of you and show pickup distances.`}
          state={location}
          onAllow={() => void allowLocation()}
        />
        {pushSupported ? (
          <PermissionCard
            icon="bell"
            title="Notifications"
            body="Know when the cook accepts your order and when it’s ready for pickup."
            state={push}
            onAllow={() => void allowPush()}
          />
        ) : null}
        <Btn label="Continue" onPress={finish} testID="button-permissions-continue" style={{ marginTop: 10 }} />
        {location === 'idle' || (pushSupported && push === 'idle') ? (
          <Btn label="Skip for now" variant="ghost" onPress={finish} testID="button-permissions-skip" />
        ) : null}
      </ScrollView>
    </View>
  );
}

const st = StyleSheet.create({
  title: { fontSize: 26, lineHeight: 32, fontFamily: 'Inter_700Bold' },
  sub: { fontSize: 15, lineHeight: 22, fontFamily: 'Inter_400Regular', marginBottom: 8 },
  card: { flexDirection: 'row', gap: 14, padding: 16, borderWidth: 1 },
  icon: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  cardTitle: { fontSize: 16, fontFamily: 'Inter_600SemiBold' },
  cardBody: { fontSize: 14, lineHeight: 20, fontFamily: 'Inter_400Regular' },
  status: { fontSize: 13, fontFamily: 'Inter_500Medium', marginTop: 6 },
});
