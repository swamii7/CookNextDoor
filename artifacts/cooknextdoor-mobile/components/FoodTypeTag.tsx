import React from 'react';
import { Text } from 'react-native';
import type { Dish } from '@workspace/api-client-react';
import { foodType } from '@/lib/market';

/** Veg / Non-Veg tag, shown only when the chef declared it. */
export function FoodTypeTag({ dish }: { dish: Pick<Dish, 'id' | 'dietaryLabels' | 'isVegan'> }) {
  const type = foodType(dish);
  if (type === 'unspecified') return null;
  const veg = type === 'veg';
  const fg = veg ? '#166534' : '#991B1B';
  return (
    <Text testID={`food-type-${dish.id}`} style={{ fontFamily: 'Inter_600SemiBold', fontSize: 11, color: fg, backgroundColor: veg ? '#F0FDF4' : '#FEF2F2', borderWidth: 1, borderColor: veg ? '#BBF7D0' : '#FECACA', borderRadius: 4, paddingHorizontal: 5, paddingVertical: 1 }}>
      {veg ? 'Veg' : 'Non-Veg'}
    </Text>
  );
}

const SPICE_LABEL: Record<string, string> = { None: 'No chilli' };
/** Spice level as the chef set it; nothing when not set. */
export function SpiceTag({ level }: { level?: string | null }) {
  if (!level) return null;
  return (
    <Text style={{ fontFamily: 'Inter_600SemiBold', fontSize: 11, color: '#6B4A2B', backgroundColor: '#F3EAD8', borderRadius: 4, paddingHorizontal: 5, paddingVertical: 1 }}>
      Spice: {SPICE_LABEL[level] ?? level}
    </Text>
  );
}
