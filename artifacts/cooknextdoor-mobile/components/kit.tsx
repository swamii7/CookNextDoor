import React from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, TextInput, type TextInputProps, View, type ViewStyle } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { useColors } from '@/hooks/useColors';
import { STATUS_LABEL } from '@/lib/market';

type FeatherName = React.ComponentProps<typeof Feather>['name'];

export function Btn({
  label, onPress, variant = 'primary', disabled, loading, icon, testID, style,
}: {
  label: string; onPress: () => void; variant?: 'primary' | 'outline' | 'ghost' | 'danger' | 'olive';
  disabled?: boolean; loading?: boolean; icon?: FeatherName; testID?: string; style?: ViewStyle;
}) {
  const c = useColors();
  const bg = variant === 'primary' ? c.primary : variant === 'danger' ? c.destructive : variant === 'olive' ? c.heading : 'transparent';
  const fg = variant === 'primary' || variant === 'danger' || variant === 'olive' ? c.primaryForeground : variant === 'ghost' ? c.primary : c.foreground;
  return (
    <Pressable
      testID={testID}
      onPress={onPress}
      disabled={disabled || loading}
      style={({ pressed }) => [
        s.btn,
        { backgroundColor: bg, borderColor: variant === 'outline' ? c.border : 'transparent', opacity: disabled ? 0.45 : pressed ? 0.85 : 1 },
        style,
      ]}
    >
      {loading ? <ActivityIndicator color={fg} /> : icon ? <Feather name={icon} size={16} color={fg} /> : null}
      <Text style={[s.btnText, { color: fg }]}>{label}</Text>
    </Pressable>
  );
}

export function Card({ children, style, tone, testID }: { children: React.ReactNode; style?: ViewStyle; tone?: 'shelf' | 'muted'; testID?: string }) {
  const c = useColors();
  return (
    <View testID={testID} style={[s.card, { backgroundColor: tone === 'shelf' ? c.shelf : tone === 'muted' ? c.muted : c.card, borderColor: c.border, borderRadius: c.radius }, style]}>
      {children}
    </View>
  );
}

export function Chip({ label, active, onPress, testID }: { label: string; active?: boolean; onPress: () => void; testID?: string }) {
  const c = useColors();
  return (
    <Pressable testID={testID} onPress={onPress} style={[s.chip, { backgroundColor: active ? c.heading : c.card, borderColor: active ? c.heading : c.border }]}>
      <Text style={[s.chipText, { color: active ? c.primaryForeground : c.foreground }]}>{label}</Text>
    </Pressable>
  );
}

export function H({ children, size = 20 }: { children: React.ReactNode; size?: number }) {
  const c = useColors();
  return <Text style={{ fontFamily: 'Inter_700Bold', fontSize: size, color: c.heading, letterSpacing: -0.3 }}>{children}</Text>;
}
export function P({ children, muted, size = 14, bold }: { children: React.ReactNode; muted?: boolean; size?: number; bold?: boolean }) {
  const c = useColors();
  return <Text style={{ fontFamily: bold ? 'Inter_600SemiBold' : 'Inter_400Regular', fontSize: size, lineHeight: size * 1.4, color: muted ? c.mutedForeground : c.foreground }}>{children}</Text>;
}

export function TestBanner({ title = 'Test mode', body = 'Nothing is charged, delivered or paid to the cook.' }: { title?: string; body?: string }) {
  const c = useColors();
  return (
    <View style={[s.banner, { borderColor: c.primary, backgroundColor: c.muted }]} testID="test-banner">
      <Feather name="shield" size={18} color={c.primary} />
      <View style={{ flex: 1 }}>
        <Text style={{ fontFamily: 'Inter_700Bold', color: c.primary, fontSize: 13 }}>{title.toUpperCase()}</Text>
        <Text style={{ fontFamily: 'Inter_400Regular', color: c.foreground, fontSize: 13, marginTop: 2 }}>{body}</Text>
      </View>
    </View>
  );
}

export function StatusPill({ status, label }: { status: string; label?: string }) {
  const c = useColors();
  const bad = status === 'cancelled' || status === 'declined';
  const bg = bad ? '#F6DCD7' : status === 'ready' ? c.heading : status === 'new' ? c.muted : c.secondary;
  const fg = bad ? c.destructive : status === 'ready' ? c.primaryForeground : status === 'new' ? c.primary : c.secondaryForeground;
  return (
    <View style={[s.pill, { backgroundColor: bg }]}>
      <Text style={{ fontFamily: 'Inter_600SemiBold', fontSize: 11, color: fg }}>{label ?? STATUS_LABEL[status] ?? status}</Text>
    </View>
  );
}

export function Empty({ icon, title, body, action }: { icon: FeatherName; title: string; body?: string; action?: React.ReactNode }) {
  const c = useColors();
  return (
    <View style={s.empty}>
      <View style={[s.emptyIcon, { backgroundColor: c.secondary }]}><Feather name={icon} size={26} color={c.heading} /></View>
      <H size={20}>{title}</H>
      {body ? <View style={{ maxWidth: 300 }}><Text style={{ textAlign: 'center', color: c.mutedForeground, fontFamily: 'Inter_400Regular', lineHeight: 20 }}>{body}</Text></View> : null}
      {action}
    </View>
  );
}

export function Skeleton({ h = 80, style }: { h?: number; style?: ViewStyle }) {
  const c = useColors();
  return <View style={[{ height: h, borderRadius: 14, backgroundColor: c.muted, marginBottom: 12 }, style]} />;
}

export function ErrorBox({ message, onRetry }: { message: string; onRetry?: () => void }) {
  const c = useColors();
  return (
    <View style={[s.err, { borderColor: c.destructive }]}>
      <Text style={{ color: c.destructive, fontFamily: 'Inter_500Medium', flex: 1 }}>{message}</Text>
      {onRetry ? <Pressable onPress={onRetry}><Text style={{ color: c.destructive, fontFamily: 'Inter_700Bold' }}>Retry</Text></Pressable> : null}
    </View>
  );
}

export function Field({ label, ...props }: TextInputProps & { label: string }) {
  const c = useColors();
  return (
    <View style={{ marginBottom: 12 }}>
      <Text style={{ fontFamily: 'Inter_600SemiBold', fontSize: 13, color: c.foreground, marginBottom: 6 }}>{label}</Text>
      <TextInput
        placeholderTextColor={c.mutedForeground}
        {...props}
        style={[s.input, { borderColor: c.border, backgroundColor: c.card, color: c.foreground }, props.multiline ? { minHeight: 84, textAlignVertical: 'top' } : null]}
      />
    </View>
  );
}

export function Check({ checked, onToggle, children, testID }: { checked: boolean; onToggle: () => void; children: React.ReactNode; testID?: string }) {
  const c = useColors();
  return (
    <Pressable testID={testID} onPress={onToggle} style={[s.check, { borderColor: checked ? c.primary : c.border }]} accessibilityRole="checkbox" accessibilityState={{ checked }}>
      <View style={[s.box, { borderColor: c.primary, backgroundColor: checked ? c.primary : 'transparent' }]}>
        {checked ? <Feather name="check" size={14} color={c.primaryForeground} /> : null}
      </View>
      <View style={{ flex: 1 }}>{children}</View>
    </Pressable>
  );
}

export const s = StyleSheet.create({
  btn: { flexDirection: 'row', gap: 8, alignItems: 'center', justifyContent: 'center', paddingVertical: 14, paddingHorizontal: 18, borderRadius: 14, borderWidth: 1 },
  btnText: { fontFamily: 'Inter_700Bold', fontSize: 15 },
  card: { borderWidth: 1, padding: 16, marginBottom: 12 },
  chip: { paddingHorizontal: 14, paddingVertical: 8, borderRadius: 999, borderWidth: 1, marginRight: 8 },
  chipText: { fontFamily: 'Inter_600SemiBold', fontSize: 13 },
  banner: { flexDirection: 'row', gap: 10, padding: 12, borderRadius: 14, borderWidth: 1.5, borderStyle: 'dashed', marginBottom: 14 },
  pill: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 999, alignSelf: 'flex-start' },
  empty: { alignItems: 'center', gap: 10, paddingVertical: 48, paddingHorizontal: 24 },
  emptyIcon: { width: 60, height: 60, borderRadius: 30, alignItems: 'center', justifyContent: 'center' },
  err: { flexDirection: 'row', gap: 10, alignItems: 'center', borderWidth: 1, borderRadius: 12, padding: 12, marginVertical: 8 },
  input: { borderWidth: 1, borderRadius: 12, paddingHorizontal: 14, paddingVertical: 12, fontFamily: 'Inter_400Regular', fontSize: 15 },
  check: { flexDirection: 'row', gap: 10, padding: 12, borderRadius: 12, borderWidth: 1.5, borderStyle: 'dashed', alignItems: 'flex-start' },
  box: { width: 22, height: 22, borderRadius: 6, borderWidth: 2, alignItems: 'center', justifyContent: 'center' },
});
