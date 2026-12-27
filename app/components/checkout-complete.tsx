"use client";

import { useEffect, useRef } from "react";
import { useCart } from "./cart-state";

export function CheckoutComplete({ orderId }: { orderId: string }) {
  const { loaded, clear } = useCart();
  const cleared = useRef(false);
  useEffect(() => {
    if (!loaded || cleared.current) return;
    try {
      const attempt = JSON.parse(sessionStorage.getItem("kedamaru-checkout") || "null");
      if (attempt?.id === orderId) {
        clear();
        sessionStorage.removeItem("kedamaru-checkout");
      }
    } catch { /* The receipt remains available if browser storage is unavailable. */ }
    cleared.current = true;
  }, [loaded, clear, orderId]);
  return null;
}
