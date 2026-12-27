"use client";

import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import type { CartLine } from "@/lib/model";

type Cart = { items: CartLine[]; gift: boolean };
type CartState = Cart & {
  loaded: boolean; setGift: (gift: boolean) => void; clear: () => void;
  setQuantity: (id: string, color: string, quantity: number) => void;
  add: (id: string, color: string, quantity: number, stock: number) => boolean;
};
const empty = { items: [], gift: false };
const CartContext = createContext<CartState | null>(null);

export function CartProvider({ children }: { children: ReactNode }) {
  const [cart, setCart] = useState<Cart>(empty);
  const [loaded, setLoaded] = useState(false);
  useEffect(() => {
    try {
      const saved = JSON.parse(localStorage.getItem("kedamaru-cart") || "null");
      if (Array.isArray(saved?.items)) {
        setCart({
          items: saved.items.filter((line: CartLine) => line && typeof line.id === "string" &&
            typeof line.color === "string" && Number.isInteger(line.quantity) && line.quantity > 0 && line.quantity <= 20),
          gift: saved.gift === true,
        });
      }
    } catch { /* Storage may be unavailable. */ }
    setLoaded(true);
  }, []);
  useEffect(() => {
    if (loaded) {
      try { localStorage.setItem("kedamaru-cart", JSON.stringify(cart)); } catch { /* Keep the cart in memory. */ }
    }
  }, [cart, loaded]);

  function setQuantity(id: string, color: string, quantity: number) {
    setCart(current => ({
      ...current,
      items: current.items.filter(line => quantity > 0 || line.id !== id || line.color !== color)
        .map(line => line.id === id && line.color === color ? { ...line, quantity } : line),
    }));
  }
  function add(id: string, color: string, quantity: number, stock: number) {
    const existing = cart.items.find(line => line.id === id && line.color === color);
    const inCart = cart.items.filter(line => line.id === id).reduce((sum, line) => sum + line.quantity, 0);
    if (inCart + quantity > Math.min(stock, 20)) return false;
    if (existing) setQuantity(id, color, existing.quantity + quantity);
    else setCart(current => ({ ...current, items: [...current.items, { id, color, quantity }] }));
    return true;
  }

  return <CartContext.Provider value={{
    ...cart, loaded, add, setQuantity, setGift: gift => setCart(current => ({ ...current, gift })),
    clear: () => setCart(empty),
  }}>{children}</CartContext.Provider>;
}

export function useCart() {
  const cart = useContext(CartContext);
  if (!cart) throw new Error("Cart provider is missing");
  return cart;
}
