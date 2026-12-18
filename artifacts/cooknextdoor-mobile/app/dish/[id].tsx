import { DishSkeleton } from '@/components/Skeletons';
import { inr } from '@/lib/market';
import { FavoriteButton } from '@/components/FavoriteButton';
import React, { useState } from 'react';
import {
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useColors } from '@/hooks/useColors';
import { useCart } from '@/context/CartContext';
import { resolveAssetUrl } from '@/lib/assetUrl';
import { Feather } from '@expo/vector-icons';
import { Image } from 'expo-image';
import { router, useLocalSearchParams } from 'expo-router';
import { useGetDish } from '@workspace/api-client-react';
import { useKitchenOrdering } from '@/hooks/useKitchenOrdering';
import { DishStepper, useAddDish } from '@/components/DishStepper';
import { CartBar, CART_BAR_SPACE } from '@/components/CartBar';
import { ReviewsSection } from '@/components/ReviewsSection';
import { KitchenClosedActions } from '@/components/KitchenClosedActions';

export default function DishScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const dishId = Number(id);
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const { items: cartItems, removeItem } = useCart();
  const addDish = useAddDish();
  const [quantity, setQuantity] = useState(1);
  const [footerH, setFooterH] = useState(90);

  const { data: dish, isLoading } = useGetDish(dishId);
  const ordering = useKitchenOrdering(dish?.chefId ?? 0, { refresh: true });

  const topInset = Platform.OS === 'web' ? 67 : insets.top;
  const bottomInset = Platform.OS === 'web' ? 34 : insets.bottom;

  if (isLoading) return <DishSkeleton />;
  if (!dish) {
    return (
      <View style={[styles.center, { backgroundColor: colors.background, gap: 12, padding: 24 }]}>
        <Text style={{ fontFamily: 'Inter_700Bold', fontSize: 18, color: colors.foreground }}>Dish not found</Text>
        <Pressable onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))} testID="button-not-found-back">
          <Text style={{ fontFamily: 'Inter_700Bold', color: colors.primary }}>Go back</Text>
        </Pressable>
      </View>
    );
  }

  const soldOut = dish.quantityAvailable <= 0;
  const cannotOrder = soldOut || ordering.blocked || ordering.checking;
  const maxQty = Math.max(dish.quantityAvailable, 0);

  const inCart = cartItems.find((i) => i.dishId === dish.id)?.quantity ?? 0;
  const showCartBar = cartItems.length > 0 && !(ordering.blocked && inCart > 0);
  const handleAdd = () => {
    if (cannotOrder) return;
    addDish(dish, quantity, () => setQuantity(1));
  };

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <ScrollView contentContainerStyle={{ paddingBottom: footerH + 28 + (showCartBar ? CART_BAR_SPACE : 0) }}>
        <View>
          <Image source={{ uri: resolveAssetUrl(dish.image) }} style={styles.hero} contentFit="cover" />
          <Pressable
            onPress={() => router.back()}
            testID="back-button"
            style={[styles.backButton, { top: topInset + 8 }]}
          >
            <Feather name="chevron-left" size={22} color="#fff" />
          </Pressable>
          <FavoriteButton dishId={dish.id} style={{ position: 'absolute', right: 16, top: topInset + 8 }} />
        </View>
        <View style={styles.body}>
          <View style={styles.titleRow}>
            <Text style={[styles.title, { color: colors.heading }]}>
              {dish.name}
            </Text>
            <Text style={[styles.price, { color: colors.primary }]}>
              {inr(dish.price)}
            </Text>
          </View>
          <View style={styles.metaRow}>
            {/* With no ratings yet, "Be the first to rate" appears once, in the reviews section. */}
            {dish.ratingCount > 0 ? (
              <>
                <Feather name="star" size={14} color={colors.accent} />
                <Text style={[styles.metaText, { color: colors.foreground }]}>{`${dish.rating.toFixed(1)} (${dish.ratingCount})`}</Text>
                <Text style={[styles.metaDot, { color: colors.mutedForeground }]}>·</Text>
              </>
            ) : null}
            <Text style={[styles.metaText, { color: colors.mutedForeground }]}>
              {dish.cuisine}
            </Text>
            <Text style={[styles.metaDot, { color: colors.mutedForeground }]}>·</Text>
            <Text style={[styles.metaText, { color: colors.mutedForeground }]}>
              {dish.spiceLevel}
            </Text>
          </View>

          <Pressable
            onPress={() => router.push(`/chef/${dish.chefId}`)}
            testID="chef-link"
            style={({ pressed }) => [
              styles.chefRow,
              {
                backgroundColor: colors.card,
                borderColor: colors.border,
                opacity: pressed ? 0.85 : 1,
              },
            ]}
          >
            <Image source={{ uri: resolveAssetUrl(dish.chefAvatar) }} style={styles.chefAvatar} />
            <View style={{ flex: 1 }}>
              <Text style={[styles.chefName, { color: colors.foreground }]}>
                {dish.chefName}
              </Text>
              <Text style={[styles.chefArea, { color: colors.mutedForeground }]}>
                {dish.chefPickupArea}
              </Text>
            </View>
            {dish.chefVerified && (
              <View style={[styles.verified, { backgroundColor: colors.success }]}>
                <Feather name="check" size={11} color="#fff" />
              </View>
            )}
            <Feather name="chevron-right" size={18} color={colors.mutedForeground} />
          </Pressable>

          {dish.description ? (
            <Text style={[styles.description, { color: colors.foreground }]}>
              {dish.description}
            </Text>
          ) : null}

          {(dish.portionSize || dish.preparationMinutes || dish.ingredients) ? (
            <View style={{ marginBottom: 12, gap: 4 }}>
              {dish.portionSize ? <Text style={{ color: colors.foreground, fontFamily: 'Inter_500Medium' }}>Portion: {dish.portionSize}</Text> : null}
              {dish.preparationMinutes ? <Text style={{ color: colors.foreground, fontFamily: 'Inter_500Medium' }}>Preparation: about {dish.preparationMinutes} min{ordering.blocked ? ', once the kitchen takes orders' : ''}</Text> : null}
              <Text style={{ color: colors.foreground, fontFamily: 'Inter_500Medium' }}>Pickup only · No delivery</Text>
              {dish.ingredients ? <Text style={{ color: colors.mutedForeground, fontFamily: 'Inter_400Regular' }}>Ingredients: {dish.ingredients}</Text> : null}
            </View>
          ) : null}
          {(dish.dietaryLabels.length > 0 || dish.allergens.length > 0) && (
            <View style={styles.tagWrap}>
              {dish.dietaryLabels.map((label) => (
                <View
                  key={label}
                  style={[styles.tag, { backgroundColor: colors.secondary }]}
                >
                  <Text style={[styles.tagText, { color: colors.secondaryForeground }]}>
                    {label}
                  </Text>
                </View>
              ))}
              {dish.allergens.map((a) => (
                <View
                  key={a}
                  style={[
                    styles.tag,
                    { backgroundColor: `${colors.destructive}14`, borderWidth: 1, borderColor: colors.destructive },
                  ]}
                >
                  <Text style={[styles.tagText, { color: colors.destructive, fontFamily: 'Inter_700Bold' }]}>
                    Contains {a}
                  </Text>
                </View>
              ))}
            </View>
          )}

          <Text
            style={[
              styles.availability,
              { color: soldOut || ordering.blocked ? colors.destructive : colors.success },
            ]}
          >
            {soldOut
              ? 'Sold out today'
              : ordering.blocked
              ? `${dish.quantityAvailable} portions listed · not orderable until the kitchen starts taking orders`
              : `${dish.quantityAvailable} portions left · Ready ${dish.readyTime}`}
          </Text>
        </View>
        <ReviewsSection subject="dish" id={dish.id} rating={dish.rating} ratingCount={dish.ratingCount} />
      </ScrollView>

      {showCartBar && <CartBar bottom={footerH + 8} />}
      <View
        onLayout={(e) => setFooterH(e.nativeEvent.layout.height)}
        style={[
          styles.footer,
          {
            backgroundColor: colors.card,
            borderTopColor: colors.border,
            paddingBottom: bottomInset + 14,
          },
        ]}
      >
        {ordering.blocked ? (
          <View style={{ flex: 1 }}>
            {inCart > 0 && (
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8 }}>
                <Pressable accessibilityRole="link" testID="view-closed-dish-cart" onPress={() => router.push('/cart')} style={styles.cartAction}>
                  <Text style={{ color: colors.foreground, fontFamily: 'Inter_600SemiBold', textDecorationLine: 'underline' }}>{inCart} in your cart</Text>
                </Pressable>
                <Pressable accessibilityRole="button" testID="remove-closed-dish" onPress={() => removeItem(dish.id)} style={styles.cartAction}>
                  <Text style={{ color: colors.destructive, fontFamily: 'Inter_600SemiBold' }}>Remove from cart</Text>
                </Pressable>
              </View>
            )}
            <KitchenClosedActions chefId={dish.chefId} row />
          </View>
        ) : inCart > 0 ? (
          <>
            <View style={{ flex: 1 }}>
              <Text style={[styles.addText, { color: colors.foreground }]}>In your cart</Text>
              <Text style={{ fontFamily: 'Inter_500Medium', fontSize: 12, color: colors.mutedForeground, marginTop: 2 }}>
                {ordering.checking ? 'Checking kitchen…' : `${maxQty} ${maxQty === 1 ? 'portion' : 'portions'} available`}
              </Text>
            </View>
            <DishStepper dish={dish} />
          </>
        ) : (
          <>
            <View
              style={[
                styles.stepper,
                { borderColor: colors.border, backgroundColor: colors.background, opacity: cannotOrder ? 0.5 : 1 },
              ]}
            >
              <Pressable
                onPress={() => setQuantity((q) => Math.max(1, q - 1))}
                disabled={cannotOrder || quantity <= 1}
                style={styles.stepBtn}
                testID="qty-minus"
              >
                <Feather name="minus" size={18} color={colors.foreground} />
              </Pressable>
              <Text style={[styles.qty, { color: colors.foreground }]}>{quantity}</Text>
              <Pressable
                onPress={() => setQuantity((q) => Math.min(maxQty || 1, q + 1))}
                disabled={cannotOrder || quantity >= maxQty}
                style={[styles.stepBtn, { opacity: quantity >= maxQty ? 0.4 : 1 }]}
                testID="qty-plus"
              >
                <Feather name="plus" size={18} color={colors.foreground} />
              </Pressable>
            </View>
            <Pressable
              onPress={handleAdd}
              disabled={cannotOrder}
              testID="add-to-cart"
              style={({ pressed }) => [
                styles.addButton,
                {
                  backgroundColor: cannotOrder ? colors.muted : colors.primary,
                  opacity: pressed ? 0.85 : 1,
                },
              ]}
            >
              <Text
                style={[
                  styles.addText,
                  { color: cannotOrder ? colors.mutedForeground : '#fff' },
                ]}
              >
                {soldOut
                  ? 'Sold out'
                  : ordering.checking
                  ? 'Checking kitchen…'
                  : `Add ${quantity} to Cart · ${inr(dish.price * quantity)}`}
              </Text>
            </Pressable>
          </>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  hero: { width: '100%', height: 280 },
  backButton: {
    position: 'absolute',
    left: 16,
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: 'rgba(0,0,0,0.45)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  body: { padding: 20 },
  titleRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    gap: 10,
  },
  title: { fontFamily: 'Inter_700Bold', fontSize: 22, flex: 1 },
  price: { fontFamily: 'Inter_700Bold', fontSize: 20 },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 8,
  },
  metaText: { fontFamily: 'Inter_500Medium', fontSize: 13 },
  metaDot: { fontSize: 13 },
  chefRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    borderWidth: 1,
    borderRadius: 16,
    padding: 12,
    marginTop: 16,
  },
  chefAvatar: { width: 42, height: 42, borderRadius: 21 },
  chefName: { fontFamily: 'Inter_600SemiBold', fontSize: 15 },
  chefArea: { fontFamily: 'Inter_400Regular', fontSize: 12, marginTop: 1 },
  verified: {
    width: 18,
    height: 18,
    borderRadius: 9,
    alignItems: 'center',
    justifyContent: 'center',
  },
  description: {
    fontFamily: 'Inter_400Regular',
    fontSize: 15,
    lineHeight: 22,
    marginTop: 16,
  },
  tagWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 14 },
  tag: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 10,
  },
  tagText: { fontFamily: 'Inter_500Medium', fontSize: 12 },
  availability: { fontFamily: 'Inter_600SemiBold', fontSize: 13, marginTop: 16 },
  cartAction: { minHeight: 44, justifyContent: 'center' },
  footer: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    borderTopWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 16,
  },
  stepper: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderRadius: 14,
    height: 50,
  },
  stepBtn: {
    width: 42,
    height: 50,
    alignItems: 'center',
    justifyContent: 'center',
  },
  qty: {
    fontFamily: 'Inter_700Bold',
    fontSize: 16,
    minWidth: 24,
    textAlign: 'center',
  },
  addButton: {
    flex: 1,
    height: 50,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  addText: { fontFamily: 'Inter_700Bold', fontSize: 15 },
});
