import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { navigateToCheckout, resumeCheckoutUrl, submitCheckout } from "./checkout-client";

const key = "kedamaru-checkout";
const storeOrigin = "https://store.example";
const stripeUrl = "https://checkout.stripe.com/c/pay/cs_test_checkout";
const receiptUrl = `${storeOrigin}/checkout/success?session_id=cs_test_checkout`;
const input = { items: [{ id: "pino", color: "たんぽぽ", quantity: 1 }], gift: false, total: 4030,
  name: "テスト購入者", email: "shopper@example.test" };

const data = new Map<string, string>();
const storage = {
  getItem: vi.fn((name: string) => data.get(name) ?? null),
  setItem: vi.fn((name: string, value: string) => { data.set(name, value); }),
  removeItem: vi.fn((name: string) => { data.delete(name); }),
};
const assign = vi.fn();
const request = vi.fn<typeof fetch>();

beforeEach(() => {
  data.clear();
  vi.resetAllMocks();
  vi.stubGlobal("window", { sessionStorage: storage, location: { origin: storeOrigin, assign } });
  vi.stubGlobal("fetch", request);
});

afterEach(() => { vi.unstubAllGlobals(); });

function sentOrder(index = 0) {
  return JSON.parse(String(request.mock.calls[index][1]?.body));
}

describe("customer checkout", () => {
  it("sends the basket once and stores only the retry identifier, fingerprint, and Stripe URL", async () => {
    request.mockResolvedValue(Response.json({ url: stripeUrl }));
    await expect(submitCheckout(input)).resolves.toEqual({ url: stripeUrl });
    expect(request).toHaveBeenCalledExactlyOnceWith("/api/checkout", {
      method: "POST", headers: { "content-type": "application/json" }, body: expect.any(String),
    });
    expect(sentOrder()).toMatchObject({ ...input, id: expect.stringMatching(/^[a-f\d-]{36}$/) });
    expect(JSON.parse(data.get(key)!)).toEqual({
      id: sentOrder().id, fingerprint: expect.stringMatching(/^[a-f\d]{64}$/), url: stripeUrl,
    });
    expect(resumeCheckoutUrl()).toBe(stripeUrl);
  });

  it("reuses the same attempt after a network error and changes it when checkout data changes", async () => {
    request.mockRejectedValueOnce(new Error("disconnected"))
      .mockResolvedValueOnce(Response.json({ url: stripeUrl }))
      .mockResolvedValueOnce(Response.json({ url: stripeUrl }));
    await expect(submitCheckout(input)).rejects.toThrow("disconnected");
    await submitCheckout(input);
    await submitCheckout({ ...input, gift: true, total: 4360 });
    expect(sentOrder(1).id).toBe(sentOrder().id);
    expect(sentOrder(2).id).not.toBe(sentOrder().id);
  });

  it.each([410, 503])("clears an attempt after status %s", async status => {
    request.mockResolvedValue(Response.json({ message: "ここから再試行できます。" }, { status }));
    await expect(submitCheckout(input)).resolves.toEqual({ message: "ここから再試行できます。" });
    expect(data.has(key)).toBe(false);
  });

  it("keeps the attempt when the store returns a retryable error", async () => {
    request.mockResolvedValue(Response.json({}, { status: 502 }));
    await expect(submitCheckout(input)).resolves.toEqual({ message: "決済画面を開けませんでした。" });
    expect(JSON.parse(data.get(key)!).id).toBe(sentOrder().id);
  });

  it("handles a successful HTTP response that does not supply a redirect", async () => {
    request.mockResolvedValue(Response.json(null));
    await expect(submitCheckout(input)).resolves.toEqual({ message: "決済画面を開けませんでした。" });
  });

  it("allows a receipt on the same site after the existing attempt has already paid", async () => {
    request.mockResolvedValue(Response.json({ url: receiptUrl }));
    await expect(submitCheckout(input)).resolves.toEqual({ url: receiptUrl });
    expect(resumeCheckoutUrl()).toBeNull();
    navigateToCheckout(receiptUrl);
    expect(assign).toHaveBeenCalledExactlyOnceWith(receiptUrl);
  });

  it.each([
    "https://checkout.stripe.com.example/c/pay",
    "https://store.example/admin",
    "http://checkout.stripe.com/c/pay",
    "javascript:alert(1)",
  ])("rejects an unexpected redirect to %s", async url => {
    request.mockResolvedValue(Response.json({ url }));
    await expect(submitCheckout(input)).resolves.toEqual({ message: "決済画面を開けませんでした。" });
    expect(assign).not.toHaveBeenCalled();
    expect(resumeCheckoutUrl()).toBeNull();
  });

  it("treats a bad redirect URL as a failed submission", async () => {
    request.mockResolvedValue(Response.json({ url: "not a URL" }));
    await expect(submitCheckout(input)).rejects.toThrow(TypeError);
  });

  it("submits even if session storage is inaccessible", async () => {
    storage.getItem.mockImplementation(() => { throw new Error("blocked"); });
    storage.setItem.mockImplementation(() => { throw new Error("blocked"); });
    request.mockResolvedValue(Response.json({ url: stripeUrl }));
    await expect(submitCheckout(input)).resolves.toEqual({ url: stripeUrl });
    expect(resumeCheckoutUrl()).toBeNull();
  });

  it.each([
    "{", '{"id":7,"fingerprint":"stored"}', '{"id":"attempt"}',
    '{"id":"attempt","fingerprint":"stored","url":"bogus"}',
    '{"id":"attempt","fingerprint":"stored","url":"https://example.test/"}',
  ])("offers a fresh checkout for invalid saved state (%s)", value => {
    data.set(key, value);
    expect(resumeCheckoutUrl()).toBeNull();
  });
});
