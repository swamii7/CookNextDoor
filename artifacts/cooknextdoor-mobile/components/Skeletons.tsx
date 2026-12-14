import React, { useEffect, useRef } from 'react';
import { Animated, Platform, View, type DimensionValue, type ViewStyle } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useColors } from '@/hooks/useColors';

/** Loading placeholders shaped like the screens they stand in for. */
function useShimmer() {
  const v = useRef(new Animated.Value(0.55)).current;
  useEffect(() => {
    const loop = Animated.loop(Animated.sequence([
      Animated.timing(v, { toValue: 1, duration: 650, useNativeDriver: true }),
      Animated.timing(v, { toValue: 0.55, duration: 650, useNativeDriver: true }),
    ]));
    loop.start();
    return () => loop.stop();
  }, [v]);
  return v;
}

const ShimmerCtx = React.createContext<Animated.Value | null>(null);

export function Bone({ w = '100%', h = 14, r = 8, style }: { w?: DimensionValue; h?: number; r?: number; style?: ViewStyle }) {
  const c = useColors();
  const o = React.useContext(ShimmerCtx);
  return <Animated.View style={[{ width: w, height: h, borderRadius: r, backgroundColor: c.muted, opacity: o ?? 1 }, style]} />;
}

function Frame({ label, children, style }: { label: string; children: React.ReactNode; style?: ViewStyle }) {
  const c = useColors();
  const v = useShimmer();
  return (
    <ShimmerCtx.Provider value={v}>
      <View accessibilityLabel={label} accessibilityRole="progressbar" testID="skeleton" style={[{ flex: 1, backgroundColor: c.background }, style]}>{children}</View>
    </ShimmerCtx.Provider>
  );
}

function CardBox({ children, style }: { children: React.ReactNode; style?: ViewStyle }) {
  const c = useColors();
  return <View style={[{ borderWidth: 1, borderColor: c.border, backgroundColor: c.card, borderRadius: 16, padding: 16, marginBottom: 12, gap: 10 }, style]}>{children}</View>;
}

export function OrderCardSkeleton() {
  return (
    <CardBox style={{ marginHorizontal: 16 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}><Bone w="50%" h={16} /><Bone w={72} h={20} r={10} /></View>
      <Bone w="80%" h={12} />
      <Bone w="40%" h={12} />
      <View style={{ flexDirection: 'row', gap: 8 }}><Bone w={110} h={34} r={10} /><Bone w={90} h={34} r={10} /></View>
    </CardBox>
  );
}

export function OrderListSkeleton() {
  return <Frame label="Loading orders" style={{ paddingTop: 4 }}><OrderCardSkeleton /><OrderCardSkeleton /><OrderCardSkeleton /></Frame>;
}

export function OrderDetailSkeleton() {
  return (
    <Frame label="Loading order" style={{ padding: 16 }}>
      <Bone h={56} r={14} style={{ marginBottom: 12 }} />
      <CardBox>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}><Bone w="55%" h={20} /><Bone w={80} h={22} r={11} /></View>
        <Bone w="60%" h={12} />
        {[0, 1, 2, 3, 4].map((i) => (
          <View key={i} style={{ flexDirection: 'row', gap: 12, alignItems: 'center', marginTop: 6 }}>
            <Bone w={26} h={26} r={13} />
            <View style={{ flex: 1, gap: 6 }}><Bone w="45%" h={14} /><Bone w="30%" h={10} /></View>
          </View>
        ))}
      </CardBox>
      <CardBox><Bone w="30%" h={16} /><Bone w="85%" h={12} /></CardBox>
      <CardBox><Bone w="25%" h={16} /><Bone h={12} /><Bone h={12} /><Bone w="50%" h={14} /></CardBox>
    </Frame>
  );
}

function useTop() {
  const insets = useSafeAreaInsets();
  return Platform.OS === 'web' ? 67 : insets.top;
}

export function KitchenSkeleton() {
  const top = useTop();
  return (
    <Frame label="Loading kitchen">
      <Bone h={180 + top} r={0} />
      <View style={{ padding: 16, gap: 10 }}>
        <Bone w={72} h={72} r={36} style={{ marginTop: -48 }} />
        <Bone w="60%" h={24} />
        <Bone w="45%" h={12} />
        <View style={{ flexDirection: 'row', gap: 8 }}><Bone w={80} h={28} r={14} /><Bone w={80} h={28} r={14} /><Bone w={80} h={28} r={14} /></View>
        {[0, 1, 2].map((i) => (
          <View key={i} style={{ flexDirection: 'row', gap: 12, marginTop: 8 }}>
            <View style={{ flex: 1, gap: 8 }}><Bone w="70%" h={16} /><Bone w="90%" h={11} /><Bone w={50} h={14} /></View>
            <Bone w={92} h={92} r={14} />
          </View>
        ))}
      </View>
    </Frame>
  );
}

export function DishSkeleton() {
  return (
    <Frame label="Loading dish">
      <Bone h={300} r={0} />
      <View style={{ padding: 16, gap: 12 }}>
        <Bone w="70%" h={26} />
        <Bone w={80} h={20} />
        <Bone h={12} /><Bone w="85%" h={12} /><Bone w="60%" h={12} />
        <View style={{ flexDirection: 'row', gap: 8 }}><Bone w={60} h={22} r={6} /><Bone w={80} h={22} r={6} /></View>
        <View style={{ flexDirection: 'row', gap: 12, alignItems: 'center', marginTop: 8 }}>
          <Bone w={44} h={44} r={22} />
          <View style={{ flex: 1, gap: 6 }}><Bone w="50%" h={14} /><Bone w="35%" h={11} /></View>
        </View>
      </View>
    </Frame>
  );
}
