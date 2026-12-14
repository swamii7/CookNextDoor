import React from 'react';
import { Alert, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { Feather } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import type { Dish } from '@workspace/api-client-react';
import { useCart } from '@/context/CartContext';
import { useColors } from '@/hooks/useColors';
import { useKitchenOrdering } from '@/hooks/useKitchenOrdering';

type StepperDish = Pick<Dish, 'id' | 'name' | 'image' | 'price' | 'currency' | 'chefId' | 'chefName' | 'chefKitchenName' | 'quantityAvailable'>;

/** Asks before replacing a cart from another kitchen. Alert buttons don't work on web, so web uses confirm(). */
export function confirmNewCart(kitchen: string, onReplace: () => void) {
  const body = `Your cart has dishes from ${kitchen}. Orders are from one kitchen at a time.`;
  if (Platform.OS === 'web') {
    if (typeof window !== 'undefined' && window.confirm(`Start a new cart?\n\n${body}`)) onReplace();
    return;
  }
  Alert.alert('Start a new cart?', body, [{ text: 'Keep cart', style: 'cancel' }, { text: 'Replace', style: 'destructive', onPress: onReplace }]);
}

/** Adds `quantity` of a dish, going through the "Start a new cart?" prompt when the cart is from another kitchen. */
export function useAddDish() {
  const { addItem, chefId: cartChefId, items } = useCart();
  return (dish: StepperDish, quantity: number, after?: () => void) => {
    const add = () => {
      if (Platform.OS !== 'web') void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
      addItem(dish.chefId, { dishId: dish.id, name: dish.name, image: dish.image, price: dish.price, chefName: dish.chefName, kitchenName: dish.chefKitchenName, currency: dish.currency ?? 'INR' }, quantity);
      after?.();
    };
    if (items.length > 0 && cartChefId !== null && cartChefId !== dish.chefId) {
      confirmNewCart(items[0].kitchenName || items[0].chefName, add);
      return;
    }
    add();
  };
}

/**
 * Shared add control: "Add" when the dish isn't in the cart, then a compact "− qty +" stepper.
 * Minus to 0 removes the line; plus stops at the portions available. Disabled with the reason
 * while the kitchen status loads, when the kitchen isn't taking orders, or when sold out.
 */
export function DishStepper({ dish, size = 'md' }: { dish: StepperDish; size?: 'sm' | 'md' }) {
  const c = useColors();
  const { items, updateQuantity } = useCart();
  const addDish = useAddDish();
  const qty = items.find((i) => i.dishId === dish.id)?.quantity ?? 0;
  const ordering = useKitchenOrdering(dish.chefId);
  const soldOut = dish.quantityAvailable <= 0;
  const cannotAdd = ordering.blocked || ordering.checking || soldOut;
  const h = size === 'sm' ? 34 : 40;

  if (qty === 0) {
    const label = ordering.blocked ? 'Not taking orders' : soldOut ? 'Sold out' : ordering.checking ? 'Checking…' : 'ADD';
    return (
      <Pressable
        onPress={() => { if (!cannotAdd) addDish(dish, 1); }}
        disabled={cannotAdd}
        testID={`add-${dish.id}`}
        accessibilityRole="button"
        accessibilityLabel={cannotAdd ? `${dish.name}: ${label}` : `Add ${dish.name} to cart`}
        style={({ pressed }) => [st.add, { height: h, backgroundColor: cannotAdd ? c.muted : c.card, borderColor: cannotAdd ? c.border : c.primary, opacity: pressed ? 0.8 : 1 }]}
      >
        {!cannotAdd ? <Feather name="plus" size={14} color={c.primary} /> : null}
        <Text style={{ color: cannotAdd ? c.mutedForeground : c.primary, fontFamily: 'Inter_700Bold', fontSize: cannotAdd ? 12 : 13, letterSpacing: cannotAdd ? 0 : 0.5 }} numberOfLines={1}>{label}</Text>
      </Pressable>
    );
  }

  const atMax = qty >= dish.quantityAvailable;
  const plusDisabled = atMax || ordering.blocked || ordering.checking;
  return (
    <View style={[st.stepper, { height: h, backgroundColor: c.primary }]} testID={`stepper-${dish.id}`} accessibilityLabel={`${dish.name}: ${qty} in cart`}>
      <Pressable onPress={() => updateQuantity(dish.id, qty - 1)} testID={`minus-${dish.id}`} accessibilityRole="button"
        accessibilityLabel={qty === 1 ? `Remove ${dish.name} from cart` : `One less ${dish.name}`} style={[st.stepBtn, { height: h }]}>
        <Feather name="minus" size={16} color={c.primaryForeground} />
      </Pressable>
      <Text style={[st.qty, { color: c.primaryForeground }]} testID={`qty-${dish.id}`}>{qty}</Text>
      <Pressable onPress={() => { if (!plusDisabled) updateQuantity(dish.id, qty + 1); }} disabled={plusDisabled} testID={`plus-${dish.id}`}
        accessibilityRole="button" accessibilityState={{ disabled: plusDisabled }}
        accessibilityLabel={atMax ? `All ${dish.quantityAvailable} available ${dish.name} are in your cart` : `One more ${dish.name}`}
        style={[st.stepBtn, { height: h, opacity: plusDisabled ? 0.4 : 1 }]}>
        <Feather name="plus" size={16} color={c.primaryForeground} />
      </Pressable>
    </View>
  );
}

const st = StyleSheet.create({
  add: { minWidth: 92, paddingHorizontal: 12, borderRadius: 10, borderWidth: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 4 },
  stepper: { minWidth: 92, borderRadius: 10, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  stepBtn: { width: 32, alignItems: 'center', justifyContent: 'center' },
  qty: { fontFamily: 'Inter_700Bold', fontSize: 14, minWidth: 20, textAlign: 'center' },
});
