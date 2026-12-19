import React from 'react';
import { Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Feather } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useCart } from '@/context/CartContext';
import { useColors } from '@/hooks/useColors';
import { inr, rupeeCart } from '@/lib/market';

/** Height the bar takes, so lists can add bottom padding and keep their last item visible. */
export const CART_BAR_SPACE = 76;

/** Bottom offset for screens inside the tab navigator (bar sits just above the tab bar). */
export function useTabBarOffset() {
  const insets = useSafeAreaInsets();
  return Platform.OS === 'web' ? 84 : 49 + insets.bottom;
}

/**
 * Floating cart summary shown while the cart has items: "N items · ₹total", the kitchen,
 * and "View cart", which opens the Cart tab. `bottom` is the distance from the screen
 * bottom; screens without a tab bar pass their own footer height or the safe-area inset.
 */
export function CartBar({ bottom }: { bottom?: number }) {
  const c = useColors();
  const insets = useSafeAreaInsets();
  const { items, itemCount, subtotal } = useCart();
  if (!itemCount) return null;
  const kitchen = items[0].kitchenName || items[0].chefName;
  const offset = bottom ?? (Platform.OS === 'web' ? 12 : insets.bottom + 8);
  return (
    <View pointerEvents="box-none" style={[st.wrap, { bottom: offset }]}>
      <Pressable
        onPress={() => router.navigate('/(tabs)/cart' as never)}
        testID="cart-bar"
        accessibilityRole="button"
        accessibilityLabel={`${itemCount} ${itemCount === 1 ? 'item' : 'items'}, ${rupeeCart(items) ? inr(subtotal) : 'Review cart'}. View cart`}
        style={({ pressed }) => [st.bar, { backgroundColor: c.heading, opacity: pressed ? 0.92 : 1 }]}
      >
        <View style={{ flex: 1, minWidth: 0 }}>
          <Text style={[st.count, { color: c.primaryForeground }]} numberOfLines={1} testID="cart-bar-count">
            {itemCount} {itemCount === 1 ? 'item' : 'items'} · {rupeeCart(items) ? inr(subtotal) : 'Review cart'}
          </Text>
          {kitchen ? <Text style={[st.kitchen, { color: c.primaryForeground }]} numberOfLines={1} testID="cart-bar-kitchen">From {kitchen}</Text> : null}
        </View>
        <View style={[st.cta, { backgroundColor: c.accent }]}>
          <Text style={[st.ctaText, { color: c.accentForeground }]}>View cart</Text>
          <Feather name="chevron-right" size={16} color={c.accentForeground} />
        </View>
      </Pressable>
    </View>
  );
}

const st = StyleSheet.create({
  wrap: { position: 'absolute', left: 12, right: 12, zIndex: 20 },
  bar: {
    minHeight: 60, borderRadius: 16, paddingLeft: 16, paddingRight: 8, paddingVertical: 8,
    flexDirection: 'row', alignItems: 'center', gap: 10,
    shadowColor: '#2B211C', shadowOpacity: 0.18, shadowRadius: 12, shadowOffset: { width: 0, height: 4 }, elevation: 6,
  },
  count: { fontFamily: 'Inter_700Bold', fontSize: 15 },
  kitchen: { fontFamily: 'Inter_500Medium', fontSize: 12, opacity: 0.85, marginTop: 1 },
  cta: { flexDirection: 'row', alignItems: 'center', gap: 2, paddingHorizontal: 12, height: 40, borderRadius: 12 },
  ctaText: { fontFamily: 'Inter_700Bold', fontSize: 14 },
});
