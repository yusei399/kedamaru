// @vitest-environment jsdom

import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import Checkout from "./page";

const { env, products, basket } = vi.hoisted(() => ({
  env: vi.fn(),
  products: vi.fn(),
  basket: vi.fn<(props: unknown) => null>(() => null),
}));

vi.mock("@/lib/db", () => ({ env, products }));
vi.mock("@/app/components/basket", () => ({ Basket: basket }));

const testKey = "sk_test_mock";
const liveKey = "sk_live_mock";
const siteOrigin = "https://store.example.test";
const webhook = "whsec_mock";

describe("checkout page", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    products.mockResolvedValue([{ id: "marron", price: 4280 }]);
  });

  afterEach(cleanup);

  it.each([
    { name: "without a Stripe key", bindings: {}, available: false, testMode: false },
    {
      name: "in local test mode",
      bindings: { STRIPE_SECRET_KEY: testKey, DEMO_MODE: "true" },
      available: true,
      testMode: true,
    },
    {
      name: "without a production origin",
      bindings: { STRIPE_SECRET_KEY: liveKey, STRIPE_WEBHOOK_SECRET: webhook },
      available: false,
      testMode: false,
    },
    {
      name: "without a production webhook secret",
      bindings: { STRIPE_SECRET_KEY: liveKey, SITE_ORIGIN: siteOrigin },
      available: false,
      testMode: false,
    },
    {
      name: "with all production bindings",
      bindings: { STRIPE_SECRET_KEY: liveKey, SITE_ORIGIN: siteOrigin, STRIPE_WEBHOOK_SECRET: webhook },
      available: true,
      testMode: false,
    },
  ])("indicates availability $name", async ({ bindings, available, testMode }) => {
    env.mockReturnValue(bindings);

    render(await Checkout({ searchParams: Promise.resolve({}) }));

    expect(screen.getByRole("heading", { name: "ご注文手続き" })).toBeTruthy();
    expect(Boolean(screen.queryByText(/実際の請求は発生しません/))).toBe(testMode);
    expect(basket.mock.calls[0][0]).toEqual({
      products: [{ id: "marron", price: 4280 }],
      checkout: true,
      cancelled: false,
      paymentAvailable: available,
    });
  });

  it("passes cancellation back to the checkout basket", async () => {
    env.mockReturnValue({ STRIPE_SECRET_KEY: testKey, DEMO_MODE: "true" });

    render(await Checkout({ searchParams: Promise.resolve({ cancelled: "1" }) }));

    expect(basket.mock.calls[0][0]).toMatchObject({ cancelled: true });
  });
});
