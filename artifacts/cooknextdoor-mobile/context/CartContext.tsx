import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useAuth } from '@/lib/auth';

const CART_KEY = 'cnd_cart';

export interface CartItem {
  dishId: number;
  name: string;
  image: string;
  price: number;
  quantity: number;
  chefName: string;
  kitchenName?: string;
  currency?: string;
}

interface CartState {
  chefId: number | null;
  items: CartItem[];
}

interface CartContextValue {
  chefId: number | null;
  items: CartItem[];
  itemCount: number;
  subtotal: number;
  addItem: (chefId: number, item: Omit<CartItem, 'quantity'>, quantity: number) => 'added' | 'replaced';
  updateQuantity: (dishId: number, quantity: number) => void;
  removeItem: (dishId: number) => void;
  updatePrice: (dishId: number, price: number) => void;
  clearCart: () => void;
}

const CartContext = createContext<CartContextValue | null>(null);

export function CartProvider({ children }: { children: React.ReactNode }) {
  const { userId } = useAuth();
  return <AccountCart storageKey={`${CART_KEY}:${userId ?? 'guest'}`}>{children}</AccountCart>;
}

function AccountCart({ children, storageKey }: { children: React.ReactNode; storageKey: string }) {
  const [stored, setStored] = useState<{ key: string; cart: CartState } | null>(null);
  const hydrated = stored?.key === storageKey;
  const state = hydrated ? stored.cart : { chefId: null, items: [] };
  const setState = useCallback((update: React.SetStateAction<CartState>) => {
    setStored(prev => {
      // Never mutate/persist another account's cart while restoring this account.
      if (prev?.key !== storageKey) return prev;
      return { key: storageKey, cart: typeof update === 'function' ? update(prev.cart) : update };
    });
  }, [storageKey]);

  useEffect(() => {
    let active = true;
    AsyncStorage.getItem(storageKey)
      .then((raw) => {
        if (!active) return;
        const parsed = raw ? JSON.parse(raw) : null;
        setStored({ key: storageKey, cart: parsed && Array.isArray(parsed.items)
          ? { chefId: parsed.chefId ?? null, items: parsed.items }
          : { chefId: null, items: [] } });
      })
      .catch(() => { if (active) setStored({ key: storageKey, cart: { chefId: null, items: [] } }); });
    return () => { active = false; };
  }, [storageKey]);

  useEffect(() => {
    if (!hydrated) return;
    AsyncStorage.setItem(storageKey, JSON.stringify(state)).catch(() => {});
  }, [state, hydrated, storageKey]);

  const addItem = useCallback(
    (chefId: number, item: Omit<CartItem, 'quantity'>, quantity: number): 'added' | 'replaced' => {
      let result: 'added' | 'replaced' = 'added';
      setState((prev) => {
        if (prev.chefId !== null && prev.chefId !== chefId) {
          result = 'replaced';
          return { chefId, items: [{ ...item, quantity }] };
        }
        const existing = prev.items.find((i) => i.dishId === item.dishId);
        if (existing) {
          return {
            chefId,
            items: prev.items.map((i) =>
              i.dishId === item.dishId
                ? { ...i, quantity: i.quantity + quantity }
                : i,
            ),
          };
        }
        return { chefId, items: [...prev.items, { ...item, quantity }] };
      });
      return result;
    },
    [setState],
  );

  const updateQuantity = useCallback((dishId: number, quantity: number) => {
    setState((prev) => {
      const items =
        quantity <= 0
          ? prev.items.filter((i) => i.dishId !== dishId)
          : prev.items.map((i) => (i.dishId === dishId ? { ...i, quantity } : i));
      return { chefId: items.length === 0 ? null : prev.chefId, items };
    });
  }, [setState]);

  const updatePrice = useCallback((dishId: number, price: number) => {
    setState((prev) => ({ ...prev, items: prev.items.map((i) => (i.dishId === dishId ? { ...i, price } : i)) }));
  }, [setState]);

  const removeItem = useCallback((dishId: number) => {
    setState((prev) => {
      const items = prev.items.filter((i) => i.dishId !== dishId);
      return { chefId: items.length === 0 ? null : prev.chefId, items };
    });
  }, [setState]);

  const clearCart = useCallback(() => {
    setState({ chefId: null, items: [] });
  }, [setState]);

  const value = useMemo<CartContextValue>(() => {
    const itemCount = state.items.reduce((sum, i) => sum + i.quantity, 0);
    const subtotal = state.items.reduce((sum, i) => sum + i.price * i.quantity, 0);
    return {
      chefId: state.chefId,
      items: state.items,
      itemCount,
      subtotal,
      addItem,
      updateQuantity,
      removeItem,
      updatePrice,
      clearCart,
    };
  }, [state, addItem, updateQuantity, removeItem, updatePrice, clearCart]);

  // Keep the navigator mounted during account changes and async cart restoration.
  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

export function useCart(): CartContextValue {
  const ctx = useContext(CartContext);
  if (!ctx) throw new Error('useCart must be used within CartProvider');
  return ctx;
}
