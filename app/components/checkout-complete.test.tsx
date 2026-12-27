// @vitest-environment jsdom

import { cleanup, render } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { CheckoutComplete } from "./checkout-complete";

const { useCart, clear } = vi.hoisted(() => ({ useCart: vi.fn(), clear: vi.fn() }));

vi.mock("./cart-state", () => ({ useCart }));

const storageKey = "kedamaru-checkout";
const orderId = "confirmed-order";

describe("checkout completion", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    sessionStorage.clear();
    useCart.mockReturnValue({ loaded: true, clear });
  });

  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  it("waits for the cart and clears the matching attempt only once", () => {
    const attempt = JSON.stringify({ id: orderId, fingerprint: "mock-fingerprint" });
    sessionStorage.setItem(storageKey, attempt);
    sessionStorage.setItem("other-session", "retained");
    useCart.mockReturnValue({ loaded: false, clear });
    const { rerender } = render(<CheckoutComplete orderId={orderId} />);

    expect(clear).not.toHaveBeenCalled();
    expect(sessionStorage.getItem(storageKey)).toBe(attempt);

    useCart.mockReturnValue({ loaded: true, clear });
    rerender(<CheckoutComplete orderId={orderId} />);
    expect(clear).toHaveBeenCalledTimes(1);
    expect(sessionStorage.getItem(storageKey)).toBeNull();
    expect(sessionStorage.getItem("other-session")).toBe("retained");

    const nextAttempt = JSON.stringify({ id: "next-order" });
    sessionStorage.setItem(storageKey, nextAttempt);
    rerender(<CheckoutComplete orderId="next-order" />);
    expect(clear).toHaveBeenCalledTimes(1);
    expect(sessionStorage.getItem(storageKey)).toBe(nextAttempt);
  });

  it("keeps a new cart when the receipt belongs to a different checkout attempt", () => {
    const attempt = JSON.stringify({ id: "different-order" });
    sessionStorage.setItem(storageKey, attempt);

    render(<CheckoutComplete orderId={orderId} />);

    expect(clear).not.toHaveBeenCalled();
    expect(sessionStorage.getItem(storageKey)).toBe(attempt);
  });

  it("leaves the cart alone when session storage has no matching attempt", () => {
    render(<CheckoutComplete orderId={orderId} />);

    expect(clear).not.toHaveBeenCalled();
  });

  it("leaves the receipt usable with malformed checkout session data", () => {
    sessionStorage.setItem(storageKey, "invalid JSON");

    expect(() => render(<CheckoutComplete orderId={orderId} />)).not.toThrow();
    expect(clear).not.toHaveBeenCalled();
    expect(sessionStorage.getItem(storageKey)).toBe("invalid JSON");
  });
});
