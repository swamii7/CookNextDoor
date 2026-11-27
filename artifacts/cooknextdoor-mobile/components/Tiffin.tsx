import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { router } from 'expo-router';
import { getListKitchenTiffinPlansQueryKey, useListKitchenTiffinPlans, type TiffinPlan } from '@workspace/api-client-react';
import { useColors } from '@/hooks/useColors';
import { inr, WEEKDAYS } from '@/lib/market';

export const MEAL_LABEL: Record<string, string> = { lunch: 'Lunch', dinner: 'Dinner' };

/** "Mon–Sat", "Every day" or "Mon, Wed, Fri". */
export function servingDaysLabel(days: number[]) {
  const d = [...days].sort((a, b) => a - b);
  if (d.length === 7) return 'Every day';
  const runs = d.length > 2 && d.every((x, i) => i === 0 || x === d[i - 1] + 1);
  return runs ? `${WEEKDAYS[d[0]]}–${WEEKDAYS[d[d.length - 1]]}` : d.map((x) => WEEKDAYS[x]).join(', ');
}

/** 12:30 -> 12:30 pm */
export function clock(hhmm: string) {
  const [h, m] = hhmm.split(':').map(Number);
  if (!Number.isFinite(h) || !Number.isFinite(m)) return hhmm;
  return `${h % 12 || 12}:${String(m).padStart(2, '0')} ${h < 12 ? 'am' : 'pm'}`;
}

export function TiffinPlanSummary({ plan }: { plan: Pick<TiffinPlan, 'meal' | 'days' | 'pickupFrom' | 'pickupTo' | 'isVeg'> }) {
  const c = useColors();
  return (
    <View style={st.metaRow}>
      <View style={[st.dot, { borderColor: plan.isVeg ? c.success : c.destructive }]}><View style={[st.dotIn, { backgroundColor: plan.isVeg ? c.success : c.destructive }]} /></View>
      <Text style={[st.meta, { color: c.mutedForeground }]}>
        {plan.isVeg ? 'Veg' : 'Non-veg'} · {MEAL_LABEL[plan.meal] ?? plan.meal} · {servingDaysLabel(plan.days)} · Pickup {clock(plan.pickupFrom)}–{clock(plan.pickupTo)}
      </Text>
    </View>
  );
}

/** Customer-facing list of a kitchen's tiffin plans, shown on the chef page. Hidden when the kitchen offers none. */
export function TiffinPlansSection({ chefId }: { chefId: number }) {
  const c = useColors();
  const q = useListKitchenTiffinPlans(chefId, { query: { queryKey: getListKitchenTiffinPlansQueryKey(chefId), enabled: chefId > 0 } });
  const plans = q.data ?? [];
  if (!plans.length) return null;
  return (
    <View style={{ marginBottom: 8 }} testID="tiffin-plans-section">
      <Text style={[st.section, { color: c.heading }]}>Tiffin plans</Text>
      <Text style={[st.intro, { color: c.mutedForeground }]}>Get the same meal on a regular schedule. Pick up each day from the kitchen.</Text>
      {plans.map((p) => {
        const open = p.availability.filter((a) => a.remaining > 0).length;
        return (
          <Pressable
            key={p.id}
            onPress={() => router.push({ pathname: '/tiffin/subscribe', params: { chefId: String(chefId), planId: String(p.id) } } as never)}
            testID={`tiffin-plan-${p.id}`}
            style={({ pressed }) => [st.card, { backgroundColor: c.secondary, borderColor: c.border, borderRadius: c.radius, opacity: pressed ? 0.9 : 1 }]}
          >
            <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 12 }}>
              <View style={[st.icon, { backgroundColor: c.card }]}><Feather name="package" size={20} color={c.heading} /></View>
              <View style={{ flex: 1 }}>
                <Text style={[st.title, { color: c.foreground }]}>{p.title}</Text>
                <TiffinPlanSummary plan={p} />
                {p.description ? <Text style={[st.desc, { color: c.foreground }]} numberOfLines={3}>{p.description}</Text> : null}
                <View style={st.footer}>
                  <Text style={[st.price, { color: c.primary }]}>{inr(p.pricePerMeal)} <Text style={[st.per, { color: c.mutedForeground }]}>/ meal</Text></Text>
                  <Text style={[st.cta, { color: open ? c.primary : c.mutedForeground }]}>{open ? 'Subscribe ›' : 'Fully booked'}</Text>
                </View>
              </View>
            </View>
          </Pressable>
        );
      })}
    </View>
  );
}

const st = StyleSheet.create({
  section: { fontSize: 20, fontFamily: 'Inter_700Bold', paddingHorizontal: 20, marginTop: 8, marginBottom: 4 },
  intro: { fontSize: 13, fontFamily: 'Inter_400Regular', paddingHorizontal: 20, marginBottom: 12, lineHeight: 18 },
  card: { marginHorizontal: 20, marginBottom: 12, padding: 14, borderWidth: 1 },
  icon: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
  title: { fontSize: 16, fontFamily: 'Inter_700Bold', marginBottom: 4 },
  metaRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 6 },
  
  meta: { fontSize: 12, fontFamily: 'Inter_500Medium', flexShrink: 1 },
  dot: { marginTop: 2, width: 12, height: 12, borderWidth: 1.5, borderRadius: 2, alignItems: 'center', justifyContent: 'center' },
  dotIn: { width: 5, height: 5, borderRadius: 3 },
  desc: { fontSize: 13, fontFamily: 'Inter_400Regular', lineHeight: 18, marginTop: 6 },
  footer: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 10 },
  price: { fontSize: 17, fontFamily: 'Inter_700Bold' },
  per: { fontSize: 12, fontFamily: 'Inter_500Medium' },
  cta: { fontSize: 14, fontFamily: 'Inter_700Bold' },
});
