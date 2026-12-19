import React from 'react';
import { Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Feather } from '@expo/vector-icons';
import { Image } from 'expo-image';
import { router } from 'expo-router';
import { useGetChef, getGetChefQueryKey } from '@workspace/api-client-react';
import { useCart } from '@/context/CartContext';
import { useColors } from '@/hooks/useColors';
import { resolveAssetUrl } from '@/lib/assetUrl';
import { inr, rupeeCart } from '@/lib/market';
import { Btn, Card, Empty, H, P } from '@/components/kit';

export function CartScreen({ showBack = true }: { showBack?: boolean }) {
  const c = useColors();
  const insets = useSafeAreaInsets();
  const { items, subtotal, chefId, updateQuantity, removeItem, clearCart } = useCart();
  const cid = chefId ?? 0;
  const live = useGetChef(cid, { query: { queryKey: getGetChefQueryKey(cid), enabled: cid > 0, refetchInterval: 30_000 } });
  const top = showBack ? 16 : Platform.OS === 'web' ? 67 : insets.top + 12;

  if (!items.length) {
    return (
      <View style={{ flex: 1, backgroundColor: c.background, paddingTop: top }}>
        <Empty icon="shopping-bag" title="Your cart is empty" body="Pick a kitchen nearby and add a dish. Carts hold one kitchen at a time."
          action={<Btn label="Find a kitchen" onPress={() => router.push('/')} testID="button-browse" />} />
      </View>
    );
  }
  const origin = items[0].kitchenName || items[0].chefName;
  return (
    <View style={{ flex: 1, backgroundColor: c.background }}>
      <ScrollView contentContainerStyle={{ padding: 16, paddingTop: top, paddingBottom: 140 }}>
        {!showBack ? <View style={{ marginBottom: 12 }}><H size={28}>Your tiffin</H></View> : null}
        <Pressable onPress={() => router.push(`/chef/${cid}`)} style={[st.origin, { backgroundColor: c.secondary }]} testID="cart-origin">
          <Feather name="home" size={16} color={c.heading} />
          <Text style={{ flex: 1, color: c.secondaryForeground, fontFamily: 'Inter_600SemiBold' }}>From {origin}</Text>
          <Feather name="chevron-right" size={16} color={c.heading} />
        </Pressable>
        {items.map((i) => {
          const d = live.data?.dishes.find((x) => x.id === i.dishId);
          const gone = live.data && (!d || !d.published);
          const low = d && d.quantityAvailable < i.quantity;
          const priceChanged = d && d.price !== i.price;
          return (
            <Card key={i.dishId} style={{ flexDirection: 'row', gap: 12 }}>
              <Image source={{ uri: resolveAssetUrl(i.image) }} style={st.img} contentFit="cover" />
              <View style={{ flex: 1 }}>
                <P bold>{i.name}</P>
                {!rupeeCart([i]) ? <P>Remove this item and select a dish priced in rupees.</P> : <Text style={{ fontFamily: 'Inter_500Medium', fontSize: 13, color: c.mutedForeground }} testID={`line-total-${i.dishId}`}>{inr(i.price)} × {i.quantity} = <Text style={{ fontFamily: 'Inter_700Bold', color: c.primary }}>{inr(i.price * i.quantity)}</Text></Text>}
                {gone ? <Text style={[st.warn, { color: c.destructive }]}>No longer on the menu</Text>
                  : low ? <Text style={[st.warn, { color: c.destructive }]}>Only {Math.max(0, d.quantityAvailable)} portions left today</Text>
                  : priceChanged ? <Text style={[st.warn, { color: c.primary }]}>Price now {inr(d.price)}. Review at checkout.</Text> : null}
                <View style={st.qtyRow}>
                  <Pressable onPress={() => updateQuantity(i.dishId, i.quantity - 1)} style={[st.qtyBtn, { borderColor: c.border }]} testID={`dec-${i.dishId}`}><Feather name="minus" size={14} color={c.foreground} /></Pressable>
                  <Text style={{ fontFamily: 'Inter_700Bold', color: c.foreground, minWidth: 20, textAlign: 'center' }}>{i.quantity}</Text>
                  <Pressable onPress={() => updateQuantity(i.dishId, i.quantity + 1)} style={[st.qtyBtn, { borderColor: c.border }]} testID={`inc-${i.dishId}`}><Feather name="plus" size={14} color={c.foreground} /></Pressable>
                  <View style={{ flex: 1 }} />
                  <Pressable onPress={() => removeItem(i.dishId)} hitSlop={8}><Feather name="trash-2" size={16} color={c.mutedForeground} /></Pressable>
                </View>
              </View>
            </Card>
          );
        })}
        <Card tone="muted">
          <View style={st.line}><P muted>Food subtotal</P><P bold>{rupeeCart(items) ? inr(subtotal) : 'Review cart'}</P></View>
          <View style={st.line}><P muted>Platform fee</P><P bold>{inr(0)}</P></View>
          <P muted size={12}>Pickup only. The server recalculates the total.</P>
        </Card>
        <Pressable onPress={clearCart}><Text style={{ color: c.mutedForeground, textAlign: 'center', fontFamily: 'Inter_500Medium', padding: 8 }}>Clear cart</Text></Pressable>
        <Card tone="shelf"><P bold>Cash at pickup</P><P>Pay the cook when you collect your food. No delivery.</P></Card>
      </ScrollView>
      <View style={[st.footer, { backgroundColor: c.card, borderColor: c.border, paddingBottom: showBack ? insets.bottom + 12 : 12 }]}>
        <Btn disabled={!rupeeCart(items)} label={rupeeCart(items) ? `Continue to checkout · ${inr(subtotal)}` : 'Remove items without rupee prices'} onPress={() => router.push('/checkout')} testID="button-checkout" />
      </View>
    </View>
  );
}

export default function CartRoute() {
  return <CartScreen showBack />;
}

const st = StyleSheet.create({
  origin: { flexDirection: 'row', alignItems: 'center', gap: 10, padding: 12, borderRadius: 12, marginBottom: 12 },
  img: { width: 72, height: 72, borderRadius: 10 },
  warn: { fontFamily: 'Inter_600SemiBold', fontSize: 12, marginTop: 4 },
  qtyRow: { flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 8 },
  qtyBtn: { width: 30, height: 30, borderRadius: 15, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  line: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 6 },
  footer: { position: 'absolute', left: 0, right: 0, bottom: 0, padding: 12, borderTopWidth: 1 },
});
