import Stripe from "stripe";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { env } from "@/lib/db";
import { reconcileCheckout, stripeClient } from "@/lib/stripe";
import { POST } from "./route";

vi.mock("@/lib/db", () => ({ env: vi.fn() }));
vi.mock("@/lib/stripe", () => ({ reconcileCheckout: vi.fn(), stripeClient: vi.fn() }));

const secret = "whsec_dummy_only_for_unit_tests";
const sessionId = "cs_test_checkout";
const sessionData: Partial<Stripe.Checkout.Session> = {
  id: sessionId, mode: "payment", status: "complete", payment_status: "paid",
  metadata: { order_id: "order-test" }, client_reference_id: "order-test",
};
const session: Stripe.Response<Stripe.Checkout.Session> = {
  ...sessionData as Stripe.Checkout.Session,
  lastResponse: { headers: {}, requestId: "req_test_checkout", statusCode: 200 },
};

const defaultSnapshot = {
  id: sessionId,
  object: "checkout.session",
  metadata: { order_id: "order-test" },
  client_reference_id: "order-test",
};

function event(type: string, snapshot: object = defaultSnapshot) {
  return JSON.stringify({ id: "evt_test", object: "event", type, data: { object: snapshot } }, null, 2);
}

function signature(payload: string, key = secret, timestamp?: number) {
  return Stripe.webhooks.generateTestHeaderString({ payload, secret: key, timestamp });
}

function request(body: string, signedHeader?: string) {
  return new Request("https://store.example/api/stripe/webhook", {
    method: "POST",
    body,
    headers: signedHeader ? { "stripe-signature": signedHeader } : undefined,
  });
}

const retrieve = vi.fn<Stripe["checkout"]["sessions"]["retrieve"]>();

beforeEach(() => {
  vi.resetAllMocks();
  const stripe = new Stripe("sk_test_dummy_only_for_unit_tests");
  vi.spyOn(stripe.checkout.sessions, "retrieve").mockImplementation(retrieve);
  vi.mocked(stripeClient).mockReturnValue(stripe);
  vi.mocked(env).mockReturnValue({ DB: {} as D1Database, STRIPE_WEBHOOK_SECRET: secret });
  retrieve.mockResolvedValue(session);
});

describe("Stripe webhook", () => {
  it("reports that the endpoint is unavailable when the Stripe key is missing", async () => {
    vi.mocked(stripeClient).mockReturnValue(null);
    const response = await POST(request(event("checkout.session.completed")));
    expect(response.status).toBe(503);
    expect(retrieve).not.toHaveBeenCalled();
  });

  it("reports that the endpoint is unavailable when its signing secret is missing", async () => {
    vi.mocked(env).mockReturnValue({ DB: {} as D1Database });
    const response = await POST(request(event("checkout.session.completed")));
    expect(response.status).toBe(503);
    expect(retrieve).not.toHaveBeenCalled();
  });

  it("requires a signature header", async () => {
    const response = await POST(request(event("checkout.session.completed")));
    expect(response.status).toBe(400);
    expect(await response.text()).toBe("Signature required");
  });

  it("rejects even whitespace changes to a signed request body", async () => {
    const payload = event("checkout.session.completed");
    const response = await POST(request(JSON.stringify(JSON.parse(payload)), signature(payload)));
    expect(response.status).toBe(400);
    expect(await response.text()).toBe("Invalid signature");
    expect(retrieve).not.toHaveBeenCalled();
  });

  it("rejects signatures from a different endpoint or beyond the tolerance period", async () => {
    const payload = event("checkout.session.completed");
    const stale = Math.floor(Date.now() / 1000) - 360;
    for (const signedHeader of [signature(payload, "whsec_other_dummy"), signature(payload, secret, stale)]) {
      expect((await POST(request(payload, signedHeader))).status).toBe(400);
    }
    expect(retrieve).not.toHaveBeenCalled();
  });

  it.each([
    "checkout.session.completed",
    "checkout.session.expired",
    "checkout.session.async_payment_succeeded",
  ])("retrieves Stripe's current session before reconciling %s", async type => {
    const payload = event(type, { ...defaultSnapshot, payment_status: "unpaid" });
    const response = await POST(request(payload, signature(payload)));
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ received: true });
    expect(retrieve).toHaveBeenCalledExactlyOnceWith(sessionId);
    expect(reconcileCheckout).toHaveBeenCalledExactlyOnceWith(session);
  });

  it("acknowledges a valid but unrelated event", async () => {
    const payload = event("charge.refunded", { id: "ch_test", object: "charge" });
    expect((await POST(request(payload, signature(payload)))).status).toBe(200);
    expect(retrieve).not.toHaveBeenCalled();
    expect(reconcileCheckout).not.toHaveBeenCalled();
  });

  it.each([
    ["missing metadata", { metadata: null }],
    ["missing order ID", { metadata: {} }],
    ["different order reference", { client_reference_id: "other-order" }],
  ])("acknowledges a session with %s without processing it", async (_name, overrides) => {
    const payload = event("checkout.session.completed", { ...defaultSnapshot, ...overrides });
    expect((await POST(request(payload, signature(payload)))).status).toBe(200);
    expect(retrieve).not.toHaveBeenCalled();
    expect(reconcileCheckout).not.toHaveBeenCalled();
  });

  it("lets a temporary retrieval failure propagate so Stripe can retry delivery", async () => {
    retrieve.mockRejectedValue(new Error("Temporary Stripe failure"));
    const payload = event("checkout.session.completed");
    await expect(POST(request(payload, signature(payload)))).rejects.toThrow("Temporary Stripe failure");
    expect(reconcileCheckout).not.toHaveBeenCalled();
  });
});
