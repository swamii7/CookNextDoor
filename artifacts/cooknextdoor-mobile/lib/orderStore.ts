import AsyncStorage from '@react-native-async-storage/async-storage';

const STORAGE_KEY = 'cnd_orders';

export interface StoredOrder {
  id: number;
  token: string;
}

// The old unowned store remains guest-only. Never adopt its bearer tokens into
// whichever account happens to sign in first on a shared device.
function storageKey(userId: string | null) { return userId ? `${STORAGE_KEY}:${userId}` : STORAGE_KEY; }

export async function getStoredOrders(userId: string | null): Promise<StoredOrder[]> {
  try {
    const raw = await AsyncStorage.getItem(storageKey(userId));
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (v): v is StoredOrder =>
        typeof v === 'object' &&
        v !== null &&
        typeof v.id === 'number' &&
        typeof v.token === 'string',
    );
  } catch {
    return [];
  }
}

export async function getOrderToken(id: number, userId: string | null): Promise<string | null> {
  const orders = await getStoredOrders(userId);
  return orders.find((o) => o.id === id)?.token ?? null;
}

export async function addStoredOrder(id: number, token: string, userId: string | null): Promise<void> {
  const existing = await getStoredOrders(userId);
  if (!existing.some((o) => o.id === id)) {
    await AsyncStorage.setItem(
      storageKey(userId),
      JSON.stringify([{ id, token }, ...existing]),
    );
  }
}
