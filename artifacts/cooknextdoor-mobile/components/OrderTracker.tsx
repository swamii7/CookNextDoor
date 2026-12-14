import React, { useEffect, useRef } from 'react';
import { Animated, Linking, Pressable, StyleSheet, Text, View } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useColors } from '@/hooks/useColors';
import { istDateTime } from '@/lib/market';
import { SUPPORT_EMAIL } from '@/lib/parity';
import { HELP_TOPICS, type TrackerStep, type TrackerTerminal } from '@/lib/order-tracker';

function Pulse({ color }: { color: string }) {
  const v = useRef(new Animated.Value(1)).current;
  useEffect(() => {
    const loop = Animated.loop(Animated.sequence([
      Animated.timing(v, { toValue: 0.35, duration: 700, useNativeDriver: true }),
      Animated.timing(v, { toValue: 1, duration: 700, useNativeDriver: true }),
    ]));
    loop.start();
    return () => loop.stop();
  }, [v]);
  return <Animated.View style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: color, opacity: v }} />;
}

/** Vertical step tracker. Times come only from the order's recorded status history. */
export function OrderTracker({ steps, terminal, currentInfo }: { steps: TrackerStep[]; terminal: TrackerTerminal | null; currentInfo?: string | null }) {
  const c = useColors();
  const rows = [...steps.map((s) => ({ ...s, kind: s.state as string })), ...(terminal ? [{ key: terminal.status, label: terminal.label, at: terminal.at, note: terminal.note, kind: 'stopped' }] : [])];
  return (
    <View accessibilityRole="list" accessibilityLabel="Order progress" testID="order-step-tracker" style={{ marginTop: 14 }}>
      {rows.map((r, i) => {
        const last = i === rows.length - 1;
        const nextOn = !last && rows[i + 1].kind !== 'upcoming';
        const ring = r.kind === 'stopped' ? c.destructive : r.kind === 'upcoming' ? c.border : c.primary;
        const fill = r.kind === 'done' ? c.primary : r.kind === 'stopped' ? c.destructive : c.card;
        const state = r.kind === 'done' ? 'done' : r.kind === 'current' ? 'in progress' : r.kind === 'upcoming' ? 'not yet' : '';
        return (
          <View key={r.key} style={{ flexDirection: 'row', gap: 12 }} testID={`tracker-step-${r.key}`}
            accessible accessibilityLabel={`${r.label}${state ? `, ${state}` : ''}${r.at ? `, ${istDateTime(r.at)}` : ''}`}>
            <View style={{ alignItems: 'center' }}>
              <View style={[st.dot, { borderColor: ring, backgroundColor: fill }]}>
                {r.kind === 'done' ? <Feather name="check" size={14} color={c.primaryForeground} />
                  : r.kind === 'stopped' ? <Feather name="x" size={14} color="#fff" />
                  : r.kind === 'current' ? <Pulse color={c.primary} /> : null}
              </View>
              {!last ? <View style={{ width: 2, flex: 1, minHeight: 18, backgroundColor: nextOn ? c.primary : c.border }} /> : null}
            </View>
            <View style={{ flex: 1, minWidth: 0, paddingBottom: last ? 0 : 16 }}>
              <Text style={{ fontSize: 14, lineHeight: 26, fontFamily: r.kind === 'upcoming' ? 'Inter_500Medium' : 'Inter_700Bold', color: r.kind === 'upcoming' ? c.mutedForeground : r.kind === 'stopped' ? c.destructive : c.foreground }}>{r.label}</Text>
              {r.at ? <Text style={[st.small, { color: c.mutedForeground }]} testID={`tracker-time-${r.key}`}>{istDateTime(r.at)}</Text> : null}
              {r.kind === 'current' && currentInfo ? <Text style={[st.info, { color: c.foreground, backgroundColor: c.secondary }]} testID="tracker-current-info">{currentInfo}</Text> : null}
              {r.note ? <Text style={[st.small, { color: c.mutedForeground, marginTop: 2 }]}>{r.note}</Text> : null}
            </View>
          </View>
        );
      })}
    </View>
  );
}

/** "Help with this order": topics open Customer care prefilled with the order number and topic. */
export function OrderHelp({ orderId }: { orderId: number }) {
  const c = useColors();
  return (
    <View style={[st.help, { borderColor: c.border, backgroundColor: c.card }]} testID="section-order-help">
      <View style={{ padding: 16, paddingBottom: 10 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
          <Feather name="life-buoy" size={16} color={c.heading} />
          <Text style={{ fontFamily: 'Inter_700Bold', fontSize: 16, color: c.heading }}>Help with this order</Text>
        </View>
        <Text style={[st.small, { color: c.mutedForeground, marginTop: 4 }]}>Choose a topic. Order #{orderId} is added for you. Customer care replies in your support case.</Text>
      </View>
      {HELP_TOPICS.map((t) => (
        <Pressable key={t} testID={`help-topic-${t}`} accessibilityRole="button"
          onPress={() => router.push({ pathname: '/support', params: { orderId: String(orderId), subject: `Order #${orderId} - ${t}` } } as never)}
          style={[st.topic, { borderColor: c.border }]}>
          <Text style={{ flex: 1, fontFamily: 'Inter_600SemiBold', fontSize: 14, color: c.foreground }}>{t}</Text>
          <Feather name="chevron-right" size={16} color={c.mutedForeground} />
        </Pressable>
      ))}
      <Pressable onPress={() => void Linking.openURL(`mailto:${SUPPORT_EMAIL}?subject=${encodeURIComponent(`Order #${orderId}`)}`)} style={[st.topic, { borderColor: c.border }]} testID="link-email-order">
        <Feather name="mail" size={14} color={c.primary} />
        <Text style={{ flex: 1, fontFamily: 'Inter_600SemiBold', fontSize: 13, color: c.primary }} numberOfLines={1}>Or email {SUPPORT_EMAIL}</Text>
      </Pressable>
    </View>
  );
}

const st = StyleSheet.create({
  dot: { width: 26, height: 26, borderRadius: 13, borderWidth: 2, alignItems: 'center', justifyContent: 'center' },
  small: { fontFamily: 'Inter_400Regular', fontSize: 12, lineHeight: 17 },
  info: { fontFamily: 'Inter_500Medium', fontSize: 12, lineHeight: 18, borderRadius: 8, paddingHorizontal: 10, paddingVertical: 6, marginTop: 6, overflow: 'hidden' },
  help: { borderWidth: 1, borderRadius: 16, overflow: 'hidden', marginBottom: 12 },
  topic: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 16, paddingVertical: 13, borderTopWidth: StyleSheet.hairlineWidth, minHeight: 48 },
});
