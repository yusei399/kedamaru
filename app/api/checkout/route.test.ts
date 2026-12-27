import Stripe from "stripe";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { CartLine, Order, OrderLine, Product } from "@/lib/model";
import { POST } from "./route";

const mocks = vi.hoisted(() => ({
  env: vi.fn(),
  orderById: vi.fn(),
  orderLines: vi.fn(),
  products: vi.fn(),
  limit: vi.fn(),
  actionOrigin: vi.fn(),
  stripeClient: vi.fn(),
  create: vi.fn(),
  retrieve: vi.fn(),
  reconcileCheckout: vi.fn(),
  prepare: vi.fn(),
  batch: vi.fn(),
  run: vi.fn(),
}));

vi.mock("@/lib/db", () => ({
  env: mocks.env, orderById: mocks.orderById, orderLines: mocks.orderLines, products: mocks.products,
}));
vi.mock("@/lib/admin", () => ({ limit: mocks.limit }));
vi.mock("@/lib/origin", () => ({ actionOrigin: mocks.actionOrigin }));
vi.mock("@/lib/stripe", () => ({
  stripeClient: mocks.stripeClient, reconcileCheckout: mocks.reconcileCheckout,
}));

const id = "183f56ba-09c6-4eab-b806-5df4caa86317";
const origin = "https://kedamaru.example";
const sessionUrl = "https://checkout.stripe.com/c/pay/cs_test_fake";
const confirmationUrl = `${origin}/checkout/success?session_id=cs_test_fake`;
const placedAt = "2026-12-27T03:00:00.000Z";
const pino: CartLine = { id: "pino", color: "たんぽぽ", quantity: 1 };

const buyer = {
  name: "山田 花子",
  email: "hanako@example.com",
  phone: "090-1234-5678",
  postal: "1500001",
  address: "東京都渋谷区",
};

const requestBody = {
  id, ...buyer, postal: "150-0001",
  items: [pino], total: 4030,
};

const product: Product = {
  id: pino.id, name: "ひよこのピノ", description: "", level: 1, category: "どうぶつ",
  price: 3480, hours: 4, stock: 10, visible: 1, background: "mint",
  photos: ["/art/pino.webp"], colors: [pino.color], recipe: [], position: 1,
};

const pending: Order = {
  id, ...buyer, placed_at: placedAt, status: "pending", stripe_session: null, paid_at: null,
  gift: 0, message: "", shipping: 550, total: 4030, shipped_at: null, delivered_at: null,
  gift_packed: 0, memo: "",
};

const pinoLine: OrderLine = {
  id: 1, order_id: id, product_id: product.id, name: product.name, photo: product.photos[0],
  color: pino.color, price: product.price, quantity: 1, packed: 0,
};

const openSession = { id: "cs_test_fake", status: "open", url: sessionUrl };

function raw(body: string) {
  return POST(new Request(`${origin}/api/checkout`, {
    method: "POST", body, headers: { "Content-Type": "application/json", Origin: origin },
  }));
}

function checkout(overrides: Record<string, unknown> = {}) {
  return raw(JSON.stringify({ ...requestBody, ...overrides }));
}

function streamRequest(body?: ReadableStream<Uint8Array>) {
  const init: RequestInit & { duplex: "half" } = {
    method: "POST", body, duplex: "half",
    headers: { "Content-Type": "application/json", Origin: origin },
  };
  return POST(new Request(`${origin}/api/checkout`, init));
}

function existingOrder(overrides: Partial<Order> = {}) {
  mocks.orderById.mockReset().mockResolvedValue({ ...pending, ...overrides });
}

async function expectProblem(response: Response, status: number, message: string) {
  expect(response.status).toBe(status);
  await expect(response.json()).resolves.toEqual({ message: expect.stringContaining(message) });
}

function expectNoStripeRequest() {
  expect(mocks.create).not.toHaveBeenCalled();
  expect(mocks.retrieve).not.toHaveBeenCalled();
}

beforeEach(() => {
  vi.resetAllMocks();
  const DB = { prepare: mocks.prepare, batch: mocks.batch };
  mocks.env.mockReturnValue({ DB, DEMO_MODE: "true" });
  mocks.actionOrigin.mockReturnValue(origin);
  mocks.stripeClient.mockReturnValue({ checkout: { sessions: {
    create: mocks.create, retrieve: mocks.retrieve,
  } } });
  mocks.create.mockResolvedValue(openSession);
  mocks.retrieve.mockResolvedValue(openSession);
  mocks.limit.mockResolvedValue(true);
  mocks.products.mockResolvedValue([product]);
  mocks.orderById.mockResolvedValueOnce(null).mockResolvedValue(pending);
  mocks.orderLines.mockResolvedValue([pinoLine]);
  mocks.prepare.mockImplementation((query: string) => ({
    bind: (...values: unknown[]) => ({ query, values, run: mocks.run }),
  }));
});

describe("checkout request validation", () => {
  it("rejects a request from an unapproved origin before contacting Stripe", async () => {
    mocks.actionOrigin.mockReturnValue(null);
    await expectProblem(await checkout(), 403, "ページを開き直してください");
    expect(mocks.stripeClient).not.toHaveBeenCalled();
    expect(mocks.orderById).not.toHaveBeenCalled();
  });

  it("requires a Stripe client", async () => {
    mocks.stripeClient.mockReturnValue(null);
    await expectProblem(await checkout(), 503, "決済の受付準備中");
    expect(mocks.orderById).not.toHaveBeenCalled();
  });

  it.each([
    { STRIPE_WEBHOOK_SECRET: "configured" },
    { SITE_ORIGIN: origin },
  ])("requires the canonical origin and webhook configuration in production", async bindings => {
    mocks.env.mockReturnValue(bindings);
    await expectProblem(await checkout(), 503, "決済の受付準備中");
    expect(mocks.orderById).not.toHaveBeenCalled();
  });

  it("rejects requests larger than the accepted body", async () => {
    await expectProblem(await raw("0".repeat(12001)), 413, "入力内容が長すぎます");
    expect(mocks.orderById).not.toHaveBeenCalled();
  });

  it("accepts exactly 12000 UTF-8 bytes with a Japanese character split between chunks", async () => {
    const encoder = new TextEncoder();
    const json = JSON.stringify(requestBody);
    const body = encoder.encode(json + " ".repeat(12000 - encoder.encode(json).byteLength));
    const boundary = encoder.encode(json.slice(0, json.indexOf("山"))).byteLength + 1;
    const request = new ReadableStream<Uint8Array>({ start(controller) {
      controller.enqueue(body.slice(0, boundary));
      controller.enqueue(body.slice(boundary, 4096));
      controller.enqueue(body.slice(4096));
      controller.close();
    } });
    const response = await streamRequest(request);
    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toEqual({ url: sessionUrl });
  });

  it("stops an oversized UTF-8 stream at the first excessive chunk even when cancellation rejects", async () => {
    const encoder = new TextEncoder();
    const chunks = [encoder.encode("あ".repeat(4000)), encoder.encode("残")];
    const pull = vi.fn((controller: ReadableStreamDefaultController<Uint8Array>) => {
      controller.enqueue(chunks.shift()!);
    });
    const cancel = vi.fn(() => Promise.reject(new Error("stream already disconnected")));
    const body = new ReadableStream<Uint8Array>({ pull, cancel }, { highWaterMark: 0 });
    await expectProblem(await streamRequest(body), 413, "入力内容が長すぎます");
    expect(pull).toHaveBeenCalledTimes(2);
    expect(cancel).toHaveBeenCalledTimes(1);
    expect(mocks.orderById).not.toHaveBeenCalled();
    expect(mocks.batch).not.toHaveBeenCalled();
    expectNoStripeRequest();
  });

  it("rejects an absent request body without saving anything", async () => {
    await expectProblem(await streamRequest(), 400, "注文内容を読み取れませんでした");
    expect(mocks.orderById).not.toHaveBeenCalled();
    expectNoStripeRequest();
  });

  it("rejects a stream interrupted mid-read without saving anything", async () => {
    const prefix = new TextEncoder().encode('{"id":');
    let started = false;
    const body = new ReadableStream<Uint8Array>({ pull(controller) {
      if (started) {
        controller.error(new Error("client disconnected"));
        return;
      }
      started = true;
      controller.enqueue(prefix);
    } }, { highWaterMark: 0 });
    await expectProblem(await streamRequest(body), 400, "注文内容を読み取れませんでした");
    expect(mocks.orderById).not.toHaveBeenCalled();
    expect(mocks.batch).not.toHaveBeenCalled();
    expectNoStripeRequest();
  });

  it("rejects malformed JSON", async () => {
    await expectProblem(await raw("{"), 400, "注文内容を読み取れませんでした");
    expect(mocks.orderById).not.toHaveBeenCalled();
  });

  it("rejects a JSON null body", async () => {
    await expectProblem(await raw("null"), 400, "入力内容をご確認ください");
    expect(mocks.orderById).not.toHaveBeenCalled();
  });

  it.each([
    ["missing ID", { id: undefined }],
    ["invalid ID", { id: "bad" }],
    ["missing name", { name: undefined }],
    ["long name", { name: "a".repeat(81) }],
    ["long email", { email: "a".repeat(250) + "@example.com" }],
    ["invalid email", { email: "not-an-email" }],
    ["invalid phone", { phone: "abc" }],
    ["invalid postal code", { postal: "12345" }],
    ["missing address", { address: "" }],
    ["long address", { address: "a".repeat(301) }],
    ["long gift message", { gift: true, message: "あ".repeat(81) }],
  ])("rejects invalid delivery fields (%s)", async (_case, body) => {
    await expectProblem(await checkout(body), 400, "入力内容をご確認ください");
    expect(mocks.orderById).not.toHaveBeenCalled();
  });

  it.each([
    ["missing items", undefined],
    ["empty basket", []],
    ["too many lines", Array.from({ length: 21 }, () => pino)],
    ["null line", [null]],
    ["invalid product ID", [{ ...pino, id: 0 }]],
    ["invalid color", [{ ...pino, color: null }]],
    ["fractional quantity", [{ ...pino, quantity: 1.5 }]],
    ["zero quantity", [{ ...pino, quantity: 0 }]],
    ["oversized quantity", [{ ...pino, quantity: 21 }]],
  ])("rejects invalid basket data (%s)", async (_case, items) => {
    await expectProblem(await checkout({ items }), 400, "かごの内容をご確認ください");
    expect(mocks.orderById).not.toHaveBeenCalled();
  });

  it("applies the quantity limit across duplicated lines", async () => {
    await expectProblem(await checkout({ items: [
      { ...pino, quantity: 11 }, { ...pino, quantity: 10 },
    ] }), 400, "1回の注文は20点まで");
    expect(mocks.orderById).not.toHaveBeenCalled();
  });
});

describe("checkout order reservation", () => {
  it("atomically saves an order and line snapshots before creating a card-only JPY session", async () => {
    const response = await checkout({ name: ` ${buyer.name} `, message: "ignored when no gift" });
    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toEqual({ url: sessionUrl });
    expect(mocks.limit).toHaveBeenCalledWith("checkout", 12, 3600);
    expect(mocks.batch).toHaveBeenCalledWith([
      expect.objectContaining({
        query: expect.stringContaining("INSERT INTO orders"),
        values: [id, expect.any(String), buyer.name, buyer.email, buyer.phone, buyer.postal,
          buyer.address, 0, "", 550, 4030],
      }),
      expect.objectContaining({
        query: expect.stringContaining("INSERT INTO order_lines"),
        values: [id, pino.id, product.name, "/art/pino.webp", pino.color, 3480, 1],
      }),
    ]);
    expect(mocks.batch.mock.invocationCallOrder[0]).toBeLessThan(mocks.create.mock.invocationCallOrder[0]);
    expect(mocks.create).toHaveBeenCalledWith({
      mode: "payment", payment_method_types: ["card"], wallet_options: { link: { display: "never" } },
      customer_email: buyer.email, client_reference_id: id, metadata: { order_id: id }, locale: "ja",
      line_items: [{
        price_data: { currency: "jpy", unit_amount: 3480, product_data: { name: "ひよこのピノ（たんぽぽ）" } },
        quantity: 1,
      }],
      shipping_options: [{
        shipping_rate_data: { type: "fixed_amount", display_name: "送料", fixed_amount: { amount: 550, currency: "jpy" } },
      }],
      expires_at: Date.parse(placedAt) / 1000 + 45 * 60,
      success_url: `${origin}/checkout/success?session_id={CHECKOUT_SESSION_ID}`,
      cancel_url: `${origin}/checkout?cancelled=1`,
    }, { idempotencyKey: `kedamaru-${id}` });
    expect(mocks.prepare).toHaveBeenLastCalledWith(expect.stringContaining("SET stripe_session"));
    expect(mocks.run).toHaveBeenCalledTimes(1);
  });

  it("merges items with the same product and color, preserves gift cost, and omits free shipping from Stripe", async () => {
    const other = { ...product, id: "marron", name: "くまのマロン", price: 4280, colors: ["マロン"], photos: [] };
    const marron: CartLine = { id: other.id, color: other.colors[0], quantity: 1 };
    mocks.env.mockReturnValue({
      DB: { prepare: mocks.prepare, batch: mocks.batch }, SITE_ORIGIN: origin, STRIPE_WEBHOOK_SECRET: "configured",
    });
    mocks.products.mockResolvedValue([product, other]);
    mocks.orderById.mockReset().mockResolvedValueOnce(null).mockResolvedValue({
      ...pending, gift: 1, shipping: 0, total: 11570, message: "おめでとう",
    });
    mocks.orderLines.mockResolvedValue([
      { ...pinoLine, id: 2, product_id: marron.id, color: marron.color, name: other.name, price: other.price, photo: null },
      { ...pinoLine, quantity: 2 },
    ]);
    const response = await checkout({ items: [pino, marron, pino], gift: true, message: "　おめでとう　", total: 11570 });
    expect(response.status).toBe(200);
    expect(mocks.batch).toHaveBeenCalledWith([
      expect.objectContaining({ values: [id, expect.any(String), buyer.name, buyer.email, buyer.phone, buyer.postal,
        buyer.address, 1, "おめでとう", 0, 11570] }),
      expect.objectContaining({ values: [id, pino.id, product.name, "/art/pino.webp", pino.color, 3480, 2] }),
      expect.objectContaining({ values: [id, marron.id, other.name, null, marron.color, 4280, 1] }),
    ]);
    const stripeBody = mocks.create.mock.calls[0][0];
    expect(stripeBody).not.toHaveProperty("shipping_options");
    expect(stripeBody.line_items).toEqual([
      { price_data: { currency: "jpy", unit_amount: 4280, product_data: { name: "くまのマロン（マロン）" } }, quantity: 1 },
      { price_data: { currency: "jpy", unit_amount: 3480, product_data: { name: "ひよこのピノ（たんぽぽ）" } }, quantity: 2 },
      { price_data: { currency: "jpy", unit_amount: 330, product_data: { name: "ギフト包装" } }, quantity: 1 },
    ]);
  });

  it("does not start a reservation when the checkout attempt limit is reached", async () => {
    mocks.limit.mockResolvedValue(false);
    await expectProblem(await checkout(), 429, "回数が上限に達しました");
    expect(mocks.products).not.toHaveBeenCalled();
    expectNoStripeRequest();
  });

  it.each([
    { ...pino, id: "hidden" }, { ...pino, color: "みどり" },
  ])("rejects an unavailable kit or color ($id, $color)", async item => {
    await expectProblem(await checkout({ items: [item] }), 409, "販売内容が変わりました");
    expect(mocks.batch).not.toHaveBeenCalled();
    expectNoStripeRequest();
  });

  it("rejects the customer-supplied price when it no longer matches the catalog", async () => {
    await expectProblem(await checkout({ total: 1 }), 409, "金額が更新されました");
    expect(mocks.batch).not.toHaveBeenCalled();
    expectNoStripeRequest();
  });

  it("returns a conflict if the D1 stock trigger aborts the order transaction", async () => {
    mocks.batch.mockRejectedValueOnce(new Error("D1_ERROR: stock_changed"));
    await expectProblem(await checkout(), 409, "在庫または価格が変わりました");
    expectNoStripeRequest();
  });

  it("continues from another request's transaction for the same order", async () => {
    mocks.batch.mockRejectedValueOnce(new Error("UNIQUE constraint failed: orders.id"));
    const response = await checkout();
    expect(response.status).toBe(200);
    expect(mocks.orderById).toHaveBeenCalledTimes(2);
    expect(mocks.create).toHaveBeenCalledTimes(1);
  });

  it("propagates an unexpected D1 failure when no order was saved", async () => {
    const error = new Error("D1 unavailable");
    mocks.batch.mockRejectedValueOnce(error);
    mocks.orderById.mockReset().mockResolvedValue(null);
    await expect(checkout()).rejects.toBe(error);
    expectNoStripeRequest();
  });

  it("rejects an order absent after the reservation write", async () => {
    mocks.orderById.mockReset().mockResolvedValue(null);
    await expectProblem(await checkout(), 409, "注文内容を確認できませんでした");
    expect(mocks.orderLines).not.toHaveBeenCalled();
    expectNoStripeRequest();
  });
});

describe("existing checkout orders and Stripe recovery", () => {
  it.each<Partial<Order>>([
    { name: "佐藤 花子" }, { email: "other@example.com" }, { phone: "08099999999" },
    { postal: "1500002" }, { address: "東京都新宿区" }, { total: 9999 },
    { message: "再送で変更されたメッセージ" }, { gift: 1 },
  ])("rejects reusing an order with changed delivery details or cost (%j)", async changes => {
    existingOrder(changes);
    await expectProblem(await checkout(), 409, "注文内容を確認できませんでした");
    expect(mocks.orderLines).not.toHaveBeenCalled();
    expectNoStripeRequest();
  });

  it.each([
    { reason: "missing line", lines: [] },
    { reason: "different color", lines: [{ ...pinoLine, color: "みどり" }] },
    { reason: "different quantity", lines: [{ ...pinoLine, quantity: 2 }] },
  ])("rejects reuse after the requested basket diverges from reserved lines ($reason)", async ({ lines }) => {
    existingOrder();
    mocks.orderLines.mockResolvedValue(lines);
    await expectProblem(await checkout(), 409, "注文内容を確認できませんでした");
    expect(mocks.products).not.toHaveBeenCalled();
    expectNoStripeRequest();
  });

  it("returns an expired response for a reservation whose payment was already abandoned", async () => {
    existingOrder({ status: "expired" });
    await expectProblem(await checkout(), 410, "決済の有効期限が切れました");
    expectNoStripeRequest();
  });

  it("returns the receipt for an order already confirmed in D1", async () => {
    existingOrder({ status: "ready", stripe_session: openSession.id, paid_at: placedAt });
    const response = await checkout();
    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toEqual({ url: confirmationUrl });
    expectNoStripeRequest();
  });

  it("reopens the exact pending Stripe session without making a second payment reservation", async () => {
    existingOrder({ stripe_session: openSession.id });
    const response = await checkout();
    await expect(response.json()).resolves.toEqual({ url: sessionUrl });
    expect(mocks.retrieve).toHaveBeenCalledWith(openSession.id);
    expect(mocks.create).not.toHaveBeenCalled();
    expect(mocks.limit).not.toHaveBeenCalled();
    expect(mocks.batch).not.toHaveBeenCalled();
  });

  it("uses the stored wrapping amount when a prior reservation is retried after pricing changes", async () => {
    existingOrder({ gift: 1, total: 4160 });
    const response = await checkout({ gift: true, total: 4160 });
    expect(response.status).toBe(200);
    expect(mocks.create.mock.calls[0][0].line_items[1]).toEqual({
      price_data: { currency: "jpy", unit_amount: 130, product_data: { name: "ギフト包装" } },
      quantity: 1,
    });
    expect(mocks.products).not.toHaveBeenCalled();
  });

  it("omits a zero-cost gift line without changing the recorded order total", async () => {
    existingOrder({ gift: 1 });
    const response = await checkout({ gift: true });
    expect(response.status).toBe(200);
    expect(mocks.create.mock.calls[0][0].line_items).toHaveLength(1);
  });

  it("reconciles completed Stripe sessions and returns the receipt", async () => {
    existingOrder({ stripe_session: openSession.id });
    const completed = { ...openSession, status: "complete", url: null };
    mocks.retrieve.mockResolvedValue(completed);
    await expect((await checkout()).json()).resolves.toEqual({ url: confirmationUrl });
    expect(mocks.reconcileCheckout).toHaveBeenCalledWith(completed);
  });

  it.each(["expired", "open"])("reconciles a Stripe session with no usable URL (%s)", async status => {
    existingOrder({ stripe_session: openSession.id });
    const unavailable = { ...openSession, status, url: null };
    mocks.retrieve.mockResolvedValue(unavailable);
    await expectProblem(await checkout(), 410, "決済の有効期限が切れました");
    expect(mocks.reconcileCheckout).toHaveBeenCalledWith(unavailable);
  });

  it.each([
    new Stripe.errors.StripeAuthenticationError({ type: "authentication_error", message: "configuration rejected" }),
    new Stripe.errors.StripeInvalidRequestError({ type: "invalid_request_error", message: "request rejected" }),
  ])("expires a reservation only after Stripe definitively rejects creation ($type)", async error => {
    mocks.create.mockRejectedValueOnce(error);
    await expectProblem(await checkout(), 503, "決済画面を開けませんでした");
    expect(mocks.prepare).toHaveBeenLastCalledWith(expect.stringContaining(
      "SET status = 'expired' WHERE id = ? AND status = 'pending' AND stripe_session IS NULL",
    ));
    expect(mocks.run).toHaveBeenCalledTimes(1);
  });

  it.each([
    new Stripe.errors.StripeInvalidRequestError({ type: "invalid_request_error", code: "idempotency_key_in_use" }),
    new Stripe.errors.StripeConnectionError({ type: "api_error", message: "network unavailable" }),
  ])("preserves a reservation that may still have a Stripe session ($type)", async error => {
    mocks.create.mockRejectedValueOnce(error);
    await expectProblem(await checkout(), 502, "同じ内容で再度お試しください");
    expect(mocks.run).not.toHaveBeenCalled();
  });
});
