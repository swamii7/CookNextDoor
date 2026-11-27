const STORAGE_KEY = "cnd_orders";

interface StoredOrder {
  id: number;
  token: string;
}

export function getStoredOrders(): StoredOrder[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (v): v is StoredOrder =>
        typeof v === "object" &&
        v !== null &&
        typeof v.id === "number" &&
        typeof v.token === "string",
    );
  } catch {
    return [];
  }
}

export function getStoredOrderIds(): number[] {
  return getStoredOrders().map((o) => o.id);
}

export function getOrderToken(id: number): string | null {
  return getStoredOrders().find((o) => o.id === id)?.token ?? null;
}

export function addStoredOrder(id: number, token: string): void {
  const existing = getStoredOrders();
  if (!existing.some((o) => o.id === id)) {
    localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify([{ id, token }, ...existing]),
    );
  }
}
