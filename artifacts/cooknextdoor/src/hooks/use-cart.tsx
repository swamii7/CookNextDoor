import { createContext, useContext, useState, useEffect, ReactNode } from "react";
import { toast } from "@/hooks/use-toast";
import { OrderItem } from "@workspace/api-client-react";

export type CartItem = {
  dishId: number;
  name: string;
  image: string;
  unitPrice: number;
  quantity: number;
  spiceLevel?: string;
  /** ISO currency of unitPrice. Missing on older stored carts means USD. */
  currency?: string;
  chefId: number;
  chefName?: string;
  chefKitchenName?: string;
};

interface CartContextType {
  items: CartItem[];
  chefId: number | null;
  addItem: (item: CartItem) => boolean;
  updateQuantity: (dishId: number, quantity: number) => void;
  removeItem: (dishId: number) => void;
  clearCart: () => void;
  replaceCart: (items: CartItem[]) => void;
  totalItems: number;
  subtotal: number;
}

const CartContext = createContext<CartContextType | undefined>(undefined);

export function CartProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<CartItem[]>(() => {
    try {
      const stored = localStorage.getItem("cnd-cart");
      return stored ? JSON.parse(stored) : [];
    } catch {
      return [];
    }
  });

  useEffect(() => {
    localStorage.setItem("cnd-cart", JSON.stringify(items));
  }, [items]);

  const chefId = items.length > 0 ? items[0].chefId : null;

  const addItem = (item: CartItem): boolean => {
    const conflict = items.length > 0 && (items[0].chefId !== item.chefId || (items[0].currency ?? "USD") !== (item.currency ?? "USD"));
    if (conflict) {
      if (!window.confirm("Your cart contains items from another chef or in a different currency. Clear cart and add this item?")) {
        toast({ title: "Cart unchanged", description: "This item was not added." });
        return false;
      }
      setItems([item]);
      toast({ title: "Cart replaced", description: `${item.name} is now in your cart.` });
      return true;
    }
    setItems((current) => {
      const existing = current.find((i) => i.dishId === item.dishId);
      if (existing) {
        return current.map((i) =>
          i.dishId === item.dishId ? {
            ...i, quantity: i.quantity + item.quantity,
            chefName: item.chefName ?? i.chefName,
            chefKitchenName: item.chefKitchenName ?? i.chefKitchenName,
          } : i
        );
      }
      return [...current, item];
    });
    toast({ title: "Added to cart", description: `${item.name} × ${item.quantity}` });
    return true;
  };

  const updateQuantity = (dishId: number, quantity: number) => {
    setItems((current) => {
      if (quantity <= 0) return current.filter((i) => i.dishId !== dishId);
      return current.map((i) => (i.dishId === dishId ? { ...i, quantity } : i));
    });
  };

  const removeItem = (dishId: number) => {
    setItems((current) => current.filter((i) => i.dishId !== dishId));
  };

  const clearCart = () => {
    setItems([]);
  };

  const replaceCart = (next: CartItem[]) => {
    setItems(next);
  };

  const totalItems = items.reduce((sum, item) => sum + item.quantity, 0);
  const subtotal = items.reduce((sum, item) => sum + item.unitPrice * item.quantity, 0);

  return (
    <CartContext.Provider
      value={{ items, chefId, addItem, updateQuantity, removeItem, clearCart, replaceCart, totalItems, subtotal }}
    >
      {children}
    </CartContext.Provider>
  );
}

export function useCart() {
  const context = useContext(CartContext);
  if (!context) throw new Error("useCart must be used within a CartProvider");
  return context;
}
