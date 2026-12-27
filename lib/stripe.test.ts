import { readFileSync } from "node:fs";
import { DatabaseSync, type SQLInputValue } from "node:sqlite";
import Stripe from "stripe";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { env, orderById } from "./db";
import type { Order } from "./model";
import { reconcileCheckout, stripeClient } from "./stripe";

vi.mock("./db", () => ({ env: vi.fn(), orderById: vi.fn() }));

const orderId = "order-test";
const sessionId = "cs_test_payment";
const price = 4280;
const initialStock = 42;
const paidAt = "2026-12-27T03:00:00.000Z";
const migration = readFileSync(new URL("../migrations/0001_initial.sql", import.meta.url), "utf8");

let database: DatabaseSync;

function session(overrides: Partial<Stripe.Checkout.Session> = {}): Stripe.Checkout.Session {
  return {
    id: sessionId,
    metadata: { order_id: orderId },
    client_reference_id: orderId,
    mode: "payment",
    payment_method_types: ["card"],
    currency: "jpy",
    amount_total: price,
    status: "complete",
    payment_status: "paid",
    ...overrides,
  } as Stripe.Checkout.Session;
}

function stock() {
  return database.prepare("SELECT stock FROM products WHERE id = 'marron'").get()?.stock;
}

function seedPendingOrder() {
  database.prepare(`INSERT INTO orders (id,placed_at,status,name,email,phone,postal,address,gift,message,shipping,total)
    VALUES (?,?,'pending','テスト','test@example.com','09000000000','1500001','東京都',0,'',0,?)`)
    .run(orderId, "2026-12-27T02:58:00.000Z", price);
  database.prepare(`INSERT INTO order_lines (order_id,product_id,name,color,price,quantity)
    VALUES (?,'marron','くまのマロン','マロン',?,1)`).run(orderId, price);
}

beforeEach(() => {
  database = new DatabaseSync(":memory:");
  database.exec(migration);
  const db = {
    prepare: (sql: string) => ({
      bind: (...args: SQLInputValue[]) => ({
        run: async () => database.prepare(sql).run(...args),
      }),
    }),
  } as unknown as D1Database;
  vi.mocked(env).mockReturnValue({ DB: db });
  vi.mocked(orderById).mockImplementation(async id =>
    (database.prepare("SELECT * FROM orders WHERE id = ?").get(id) ?? null) as Order | null);
});

afterEach(() => {
  vi.useRealTimers();
  database.close();
});

describe("stripeClient", () => {
  it("does not initialize Stripe when no secret is configured", () => {
    expect(stripeClient()).toBeNull();
  });

  it("constructs the Stripe SDK from the configured binding", () => {
    vi.mocked(env).mockReturnValue({ ...env(), STRIPE_SECRET_KEY: "sk_test_dummy_only_for_unit_tests" });
    expect(stripeClient()).toBeInstanceOf(Stripe);
  });
});

describe("reconcileCheckout", () => {
  it.each<[string, Partial<Stripe.Checkout.Session>]>([
    ["a session without metadata", { metadata: null }],
    ["a session without an order ID", { metadata: {} }],
    ["mismatching Stripe and store references", { client_reference_id: "other-order" }],
    ["a subscription", { mode: "subscription" }],
    ["a session with multiple payment methods", { payment_method_types: ["card", "konbini"] }],
    ["a session with a non-card payment method", { payment_method_types: ["konbini"] }],
    ["an incorrect currency", { currency: "usd" }],
    ["an incorrect amount", { amount_total: price - 1 }],
  ])("ignores %s", async (_name, overrides) => {
    seedPendingOrder();
    expect(await reconcileCheckout(session(overrides))).toBeNull();
    expect((await orderById(orderId))?.status).toBe("pending");
    expect(stock()).toBe(initialStock - 1);
  });

  it("ignores an unknown order", async () => {
    expect(await reconcileCheckout(session())).toBeNull();
    expect(stock()).toBe(initialStock);
  });

  it("does not apply a payment to an order reserved by a different session", async () => {
    seedPendingOrder();
    database.prepare("UPDATE orders SET stripe_session = ? WHERE id = ?").run("cs_test_other", orderId);
    expect(await reconcileCheckout(session())).toBeNull();
    expect(await orderById(orderId)).toMatchObject({ status: "pending", stripe_session: "cs_test_other" });
  });

  it("sets a paid order to ready and preserves its paid time on duplicate delivery", async () => {
    seedPendingOrder();
    vi.setSystemTime(new Date(paidAt));

    expect(await reconcileCheckout(session())).toMatchObject({
      status: "ready", stripe_session: sessionId, paid_at: paidAt,
    });
    expect(stock()).toBe(initialStock - 1);

    vi.setSystemTime(new Date("2026-12-27T03:01:00.000Z"));
    expect(await reconcileCheckout(session())).toMatchObject({ status: "ready", paid_at: paidAt });
    expect(stock()).toBe(initialStock - 1);
  });

  it("releases inventory once after expiry and ignores a later payment update", async () => {
    seedPendingOrder();
    const expired = session({ status: "expired", payment_status: "unpaid" });

    expect(await reconcileCheckout(expired)).toMatchObject({
      status: "expired", stripe_session: sessionId, paid_at: null,
    });
    expect(stock()).toBe(initialStock);

    expect(await reconcileCheckout(expired)).toMatchObject({ status: "expired" });
    expect(await reconcileCheckout(session())).toMatchObject({ status: "expired", paid_at: null });
    expect(stock()).toBe(initialStock);
  });

  it.each(["open", "complete"] as const)("keeps an unpaid %s session pending", async status => {
    seedPendingOrder();

    expect(await reconcileCheckout(session({ status, payment_status: "unpaid" }))).toMatchObject({
      status: "pending", paid_at: null, stripe_session: null,
    });
    expect(stock()).toBe(initialStock - 1);
  });
});
