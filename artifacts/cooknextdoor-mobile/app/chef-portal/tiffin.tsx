import React, { useEffect, useState } from 'react';
import { Linking, Pressable, ScrollView, Switch, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Feather } from '@expo/vector-icons';
import { useQueryClient, type UseQueryResult } from '@tanstack/react-query';
import {
  getGetTiffinCookScheduleQueryKey, getListKitchenTiffinPlansQueryKey, getListMyTiffinPlansQueryKey,
  useCreateTiffinPlan, useGetTiffinCookSchedule, useListMyTiffinPlans, useUpdateTiffinPlan,
  type TiffinCookDay, type TiffinPlan, type TiffinPlanInput,
} from '@workspace/api-client-react';
import { useColors } from '@/hooks/useColors';
import { useChefId } from '@/context/ChefPortalContext';
import { KeyboardAwareScrollViewCompat } from '@/components/KeyboardAwareScrollViewCompat';
import { ChefDateTimeField } from '@/components/ChefDateTimeField';
import { Btn, Card, Chip, ErrorBox, Field, H, P, Skeleton, TestBanner } from '@/components/kit';
import { MEAL_LABEL, TiffinPlanSummary, clock } from '@/components/Tiffin';
import { dateKeyLabel, errorText, inr, WEEKDAYS } from '@/lib/market';

const HHMM = /^([01]\d|2[0-3]):[0-5]\d$/;
const BLANK: TiffinPlanInput = {
  title: '', meal: 'lunch', description: '', pricePerMeal: 0, days: [1, 2, 3, 4, 5, 6],
  pickupFrom: '12:30', pickupTo: '14:00', maxPlates: 10, isVeg: true, active: true,
};

export default function ChefTiffin() {
  const c = useColors();
  const insets = useSafeAreaInsets();
  const plans = useListMyTiffinPlans({ query: { queryKey: getListMyTiffinPlansQueryKey() } });
  const schedule = useGetTiffinCookSchedule({ query: { queryKey: getGetTiffinCookScheduleQueryKey(), refetchInterval: 30_000 } });
  const [editing, setEditing] = useState<TiffinPlan | 'new' | null>(null);

  if (editing) return <PlanEditor plan={editing === 'new' ? null : editing} onDone={() => setEditing(null)} />;

  return (
    <ScrollView style={{ backgroundColor: c.background }} contentContainerStyle={{ padding: 16, paddingBottom: insets.bottom + 40 }}>
      <TestBanner title="Test tiffin plans" body="Subscriptions are tests: no payment is collected, and nothing here is a real commitment to cook." />
      <CookSchedule q={schedule} />

      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 12, marginBottom: 10 }}>
        <H size={18}>Your plans</H>
        <Btn label="New plan" icon="plus" variant="olive" onPress={() => setEditing('new')} testID="button-new-tiffin-plan" style={{ paddingVertical: 10 }} />
      </View>
      {plans.isLoading ? <Skeleton h={110} />
        : plans.isError ? <ErrorBox message={errorText(plans.error, "Couldn't load your plans.")} onRetry={() => void plans.refetch()} />
        : !plans.data?.length ? (
          <Card tone="shelf">
            <H size={16}>Offer a daily tiffin</H>
            <View style={{ height: 6 }} />
            <P>Customers subscribe to your lunch or dinner for 5 to 30 meals. You set the serving days, the pickup window and how many plates you can make each day.</P>
          </Card>
        ) : plans.data.map((p) => (
          <Pressable key={p.id} onPress={() => setEditing(p)} testID={`edit-tiffin-plan-${p.id}`}>
            <Card style={{ opacity: p.active ? 1 : 0.6 }}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 8 }}>
                <View style={{ flex: 1 }}><H size={16}>{p.title}</H></View>
                <Text style={{ fontFamily: 'Inter_600SemiBold', fontSize: 12, color: p.active ? c.success : c.mutedForeground }}>{p.active ? 'Taking subscribers' : 'Paused'}</Text>
              </View>
              <View style={{ height: 4 }} />
              <TiffinPlanSummary plan={p} />
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginTop: 8 }}>
                <P bold>{inr(p.pricePerMeal)} / meal</P>
                <P muted size={13}>Up to {p.maxPlates} plates a day · Edit ›</P>
              </View>
            </Card>
          </Pressable>
        ))}
    </ScrollView>
  );
}

function CookSchedule({ q }: { q: UseQueryResult<TiffinCookDay[], unknown> }) {
  const c = useColors();
  const [day, setDay] = useState(0);
  if (q.isLoading) return <Skeleton h={160} />;
  if (q.isError || !q.data) return <ErrorBox message={errorText(q.error, "Couldn't load plates to cook.")} onRetry={() => void q.refetch()} />;
  const d = q.data[day] ?? q.data[0];
  const total = d.plans.reduce((n, p) => n + p.plates, 0);
  return (
    <Card testID="tiffin-cook-schedule">
      <H size={18}>Plates to cook</H>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginVertical: 10 }}>
        {q.data.map((x, i) => {
          const n = x.plans.reduce((m, p) => m + p.plates, 0);
          return <Chip key={x.date} label={`${i === 0 ? 'Today' : dateKeyLabel(x.date)} · ${n}`} active={i === day} onPress={() => setDay(i)} testID={`cook-day-${x.date}`} />;
        })}
      </ScrollView>
      {total === 0 ? <P muted>No tiffin plates booked for {day === 0 ? 'today' : dateKeyLabel(d.date)}.</P> : d.plans.map((p) => (
        <View key={p.planId} style={{ borderTopWidth: 1, borderColor: c.border, paddingTop: 10, marginTop: 6 }}>
          <View style={{ flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between' }}>
            <View style={{ flex: 1 }}>
              <P bold>{p.title}</P>
              <P muted size={12}>{MEAL_LABEL[p.meal] ?? p.meal} · pickup {clock(p.pickupFrom)}–{clock(p.pickupTo)}</P>
            </View>
            <Text style={{ fontFamily: 'Inter_700Bold', fontSize: 26, color: c.heading }} testID={`plates-${p.planId}`}>{p.plates}<Text style={{ fontSize: 13, color: c.mutedForeground }}> / {p.maxPlates}</Text></Text>
          </View>
          {p.subscribers.map((s) => (
            <View key={s.subscriptionId} style={{ flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 6 }}>
              <Feather name="user" size={14} color={c.mutedForeground} />
              <View style={{ flex: 1 }}>
                <P size={13}>{s.name} · {s.plates} plate{s.plates > 1 ? 's' : ''}</P>
                {s.instructions ? <P muted size={12}>“{s.instructions}”</P> : null}
              </View>
              <Pressable onPress={() => void Linking.openURL(`tel:${s.phone}`)} hitSlop={8} accessibilityLabel={`Call ${s.name}`}><Feather name="phone" size={16} color={c.primary} /></Pressable>
            </View>
          ))}
        </View>
      ))}
    </Card>
  );
}

function PlanEditor({ plan, onDone }: { plan: TiffinPlan | null; onDone: () => void }) {
  const c = useColors();
  const insets = useSafeAreaInsets();
  const qc = useQueryClient();
  const { chefId } = useChefId();
  const create = useCreateTiffinPlan();
  const update = useUpdateTiffinPlan();
  const [f, setF] = useState<TiffinPlanInput>(() => plan ? {
    title: plan.title, meal: plan.meal, description: plan.description, pricePerMeal: plan.pricePerMeal, days: plan.days,
    pickupFrom: plan.pickupFrom, pickupTo: plan.pickupTo, maxPlates: plan.maxPlates, isVeg: plan.isVeg, active: plan.active,
  } : BLANK);
  const [price, setPrice] = useState(plan ? String(plan.pricePerMeal) : '');
  const [max, setMax] = useState(String(plan?.maxPlates ?? BLANK.maxPlates));
  const [err, setErr] = useState('');
  useEffect(() => { setErr(''); }, [f]);

  const save = () => {
    const data: TiffinPlanInput = { ...f, title: f.title.trim(), description: f.description.trim(), pricePerMeal: Number(price), maxPlates: Number(max) };
    if (data.title.length < 3) return setErr('Give the plan a name, e.g. "Daily dal-roti thali".');
    if (!data.days.length) return setErr('Choose at least one serving day.');
    if (!HHMM.test(data.pickupFrom) || !HHMM.test(data.pickupTo) || data.pickupTo <= data.pickupFrom) return setErr('The pickup window must end after it starts.');
    if (!Number.isFinite(data.pricePerMeal) || data.pricePerMeal < 1 || data.pricePerMeal > 5000) return setErr('Enter a price per meal between ₹1 and ₹5,000.');
    if (!Number.isInteger(data.maxPlates) || data.maxPlates < 1 || data.maxPlates > 200) return setErr('Plates a day must be a whole number from 1 to 200.');
    const done = () => {
      void qc.invalidateQueries({ queryKey: getListMyTiffinPlansQueryKey() });
      void qc.invalidateQueries({ queryKey: getGetTiffinCookScheduleQueryKey() });
      void qc.invalidateQueries({ queryKey: getListKitchenTiffinPlansQueryKey(chefId) });
      onDone();
    };
    const onError = (e: unknown) => setErr(errorText(e, "Couldn't save this plan."));
    if (plan) update.mutate({ id: plan.id, data }, { onSuccess: done, onError });
    else create.mutate({ data }, { onSuccess: done, onError });
  };

  return (
    <KeyboardAwareScrollViewCompat style={{ backgroundColor: c.background }} contentContainerStyle={{ padding: 16, paddingBottom: insets.bottom + 40 }} keyboardShouldPersistTaps="handled">
      <H size={20}>{plan ? 'Edit tiffin plan' : 'New tiffin plan'}</H>
      {plan ? <View style={{ marginTop: 4 }}><P muted size={12}>Changes apply to new subscribers. Existing subscribers keep their dates and price.</P></View> : null}
      <View style={{ height: 14 }} />
      <Field label="Plan name" value={f.title} onChangeText={(v) => setF({ ...f, title: v })} maxLength={80} placeholder="Daily dal-roti thali" testID="input-tiffin-title" />
      <Field label="What's in the tiffin" value={f.description} onChangeText={(v) => setF({ ...f, description: v })} maxLength={500} multiline placeholder="Dal, 4 rotis, seasonal sabzi, rice and salad. Menu rotates daily." />
      <H size={15}>Meal</H>
      <View style={{ flexDirection: 'row', marginVertical: 10 }}>
        {(['lunch', 'dinner'] as const).map((m) => <Chip key={m} label={MEAL_LABEL[m]} active={f.meal === m} onPress={() => setF({ ...f, meal: m })} testID={`meal-${m}`} />)}
        <View style={{ width: 12 }} />
        <Chip label="Veg" active={f.isVeg} onPress={() => setF({ ...f, isVeg: true })} />
        <Chip label="Non-veg" active={!f.isVeg} onPress={() => setF({ ...f, isVeg: false })} />
      </View>
      <H size={15}>Serving days</H>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginVertical: 10 }}>
        {WEEKDAYS.map((d, i) => <Chip key={d} label={d} active={f.days.includes(i)} onPress={() => setF({ ...f, days: f.days.includes(i) ? f.days.filter((x) => x !== i) : [...f.days, i].sort() })} />)}
      </View>
      <View style={{ flexDirection: 'row', gap: 10 }}>
        <View style={{ flex: 1 }}><ChefDateTimeField label="Pickup from (IST)" value={f.pickupFrom} onChange={(v) => setF({ ...f, pickupFrom: v })} mode="time" /></View>
        <View style={{ flex: 1 }}><ChefDateTimeField label="Pickup until (IST)" value={f.pickupTo} onChange={(v) => setF({ ...f, pickupTo: v })} mode="time" /></View>
      </View>
      <View style={{ flexDirection: 'row', gap: 10 }}>
        <View style={{ flex: 1 }}><Field label="Price per meal (₹)" value={price} onChangeText={setPrice} keyboardType="decimal-pad" placeholder="110" testID="input-tiffin-price" /></View>
        <View style={{ flex: 1 }}><Field label="Plates a day" value={max} onChangeText={setMax} keyboardType="number-pad" testID="input-tiffin-max" /></View>
      </View>
      <Card tone="shelf" style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        <View style={{ flex: 1 }}><H size={15}>{f.active ? 'Taking subscribers' : 'Paused'}</H><P muted size={12}>Pausing hides the plan from customers. Existing subscribers stay booked.</P></View>
        <Switch value={f.active} onValueChange={(v) => setF({ ...f, active: v })} trackColor={{ true: c.heading, false: c.border }} testID="switch-tiffin-active" />
      </Card>
      {err ? <ErrorBox message={err} /> : null}
      <Btn label={plan ? 'Save plan' : 'Create plan'} onPress={save} loading={create.isPending || update.isPending} testID="button-save-tiffin-plan" style={{ marginTop: 8 }} />
      <Btn label="Back" variant="ghost" onPress={onDone} />
    </KeyboardAwareScrollViewCompat>
  );
}
