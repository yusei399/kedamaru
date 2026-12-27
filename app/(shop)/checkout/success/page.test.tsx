// @vitest-environment jsdom

import { cleanup, render, screen } from "@testing-library/react";
import type { ComponentProps } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import Success from "./page";

const { stripeClient, retrieve, reconcileCheckout, checkoutComplete } = vi.hoisted(() => ({
  stripeClient: vi.fn(),
  retrieve: vi.fn(),
  reconcileCheckout: vi.fn(),
  checkoutComplete: vi.fn<(props: unknown) => null>(() => null),
}));

vi.mock("@/lib/stripe", () => ({ stripeClient, reconcileCheckout }));
vi.mock("@/app/components/checkout-complete", () => ({ CheckoutComplete: checkoutComplete }));
vi.mock("next/link", () => ({
  default: (props: ComponentProps<"a">) => <a {...props} />,
}));

const sessionId = "cs_test_Abcd1234";
const paidSession = { id: sessionId, payment_status: "paid" };
const paidOrder = { id: "abcd1234-long-order", paid_at: "2026-12-27T06:00:00Z", email: "customer@example.test" };

function display(session_id?: string) {
  return Success({ searchParams: Promise.resolve({ session_id }) }).then(element => render(element));
}

function expectUnconfirmed() {
  expect(screen.getByRole("heading", { name: "お支払いの確認" })).toBeTruthy();
  expect(screen.getByText(/お支払いをまだ確認できていません/)).toBeTruthy();
  expect(checkoutComplete).not.toHaveBeenCalled();
}

describe("checkout success page", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    stripeClient.mockReturnValue({ checkout: { sessions: { retrieve } } });
    retrieve.mockResolvedValue(paidSession);
    reconcileCheckout.mockResolvedValue(paidOrder);
  });

  afterEach(cleanup);

  it("stays unconfirmed when Stripe is unavailable", async () => {
    stripeClient.mockReturnValue(null);

    await display(sessionId);

    expectUnconfirmed();
    expect(retrieve).not.toHaveBeenCalled();
  });

  it.each([undefined, "cs_test_bad/id", "cs_live_"])("ignores an absent or malformed session ID (%s)", async session_id => {
    await display(session_id);

    expectUnconfirmed();
    expect(retrieve).not.toHaveBeenCalled();
  });

  it.each([
    { name: "no local order matches", session: paidSession, order: null },
    { name: "Stripe still shows unpaid", session: { ...paidSession, payment_status: "unpaid" }, order: paidOrder },
    { name: "the local paid timestamp is missing", session: paidSession, order: { ...paidOrder, paid_at: null } },
  ])("stays unconfirmed when $name", async ({ session, order }) => {
    retrieve.mockResolvedValue(session);
    reconcileCheckout.mockResolvedValue(order);

    await display(sessionId);

    expectUnconfirmed();
    expect(reconcileCheckout).toHaveBeenCalledWith(session);
  });

  it("keeps the receipt unconfirmed if Stripe cannot be reached", async () => {
    retrieve.mockRejectedValue(new Error("Stripe unavailable"));

    await display(sessionId);

    expectUnconfirmed();
    expect(reconcileCheckout).not.toHaveBeenCalled();
  });

  it("confirms the verified order and clears only its checkout attempt", async () => {
    await display(sessionId);

    expect(retrieve).toHaveBeenCalledExactlyOnceWith(sessionId);
    expect(reconcileCheckout).toHaveBeenCalledExactlyOnceWith(paidSession);
    expect(screen.getByRole("heading", { name: "ご注文ありがとうございます" })).toBeTruthy();
    expect(screen.getByText("ご注文番号 #ABCD1234")).toBeTruthy();
    expect(screen.queryByText(paidOrder.email)).toBeNull();
    expect(screen.getByRole("link", { name: "キットを見る" }).getAttribute("href")).toBe("/kits");
    expect(checkoutComplete.mock.calls[0][0]).toEqual({ orderId: paidOrder.id });
  });
});
