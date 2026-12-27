// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { navigateToCheckout, resumeCheckoutUrl, submitCheckout } from "@/lib/checkout-client";
import { totals } from "@/lib/pricing";
import type { BasketLine, Product } from "@/lib/model";
import { CheckoutForm, CostSummary } from "./checkout-form";

vi.mock("@/lib/checkout-client", () => ({
  navigateToCheckout: vi.fn(),
  resumeCheckoutUrl: vi.fn(),
  submitCheckout: vi.fn(),
}));

const product: Product = {
  id: "pino", name: "ひよこのピノ", description: "", level: 1, category: "どうぶつ",
  price: 3480, hours: 4, stock: 50, visible: 1, background: "yellow",
  photos: ["/art/pino.webp"], colors: ["たんぽぽ"], recipe: [], position: 1,
};
const line = { id: "pino", color: "たんぽぽ", quantity: 1, product };
const url = "https://checkout.stripe.com/c/pay/cs_test_unit";

function show({
  lines = [line], gift = false, cancelled = false, paymentAvailable = true,
}: { lines?: BasketLine[]; gift?: boolean; cancelled?: boolean; paymentAvailable?: boolean } = {}) {
  const cost = totals(lines.map(item => ({ price: item.product.price, quantity: item.quantity })), gift);
  const view = render(<CheckoutForm {...{ lines, gift, cost, cancelled, paymentAvailable }} />);
  const form = view.container.querySelector("form")!;
  return { form, ...view };
}

function fill(label: string | RegExp, value: string) {
  fireEvent.change(screen.getByLabelText(label), { target: { value } });
}

beforeEach(() => { vi.resetAllMocks(); });
afterEach(cleanup);

describe("credit-card checkout form", () => {
  it("describes the only payment method, includes gift wrapping and sends the actual form values", async () => {
    vi.mocked(submitCheckout).mockResolvedValue({ url });
    const { form } = show({ gift: true });
    expect(screen.getByText("クレジットカード")).toBeTruthy();
    expect(screen.getByText("¥550")).toBeTruthy();
    expect(screen.getByText("¥4,360")).toBeTruthy();
    expect(screen.getByText("ギフト包装")).toBeTruthy();
    fill("お名前", "テスト 太郎");
    fill("電話番号", "09012345678");
    fill("郵便番号", "1500001");
    fill("メールアドレス", "shopper@example.test");
    fill("住所", "東京都内");
    fill(/カードに書くことば/, "おめでとう");
    expect(screen.getByText("5 / 80")).toBeTruthy();
    fireEvent.submit(form);
    await waitFor(() => expect(navigateToCheckout).toHaveBeenCalledExactlyOnceWith(url));
    expect(submitCheckout).toHaveBeenCalledExactlyOnceWith({
      name: "テスト 太郎", phone: "09012345678", postal: "1500001", email: "shopper@example.test",
      address: "東京都内", message: "おめでとう", gift: true, total: 4360,
      items: [{ id: "pino", color: "たんぽぽ", quantity: 1 }],
    });
  });

  it("shows the resumable Stripe link only after cancellation and when a session exists", () => {
    vi.mocked(resumeCheckoutUrl).mockReturnValue(url);
    const first = show({ cancelled: true });
    expect(screen.getByText("決済は完了していません。")).toBeTruthy();
    expect(screen.getByRole("link", { name: "先ほどの決済画面に戻る" }).getAttribute("href")).toBe(url);
    first.unmount();
    vi.mocked(resumeCheckoutUrl).mockReturnValue(null);
    show({ cancelled: true });
    expect(screen.queryByRole("link", { name: "先ほどの決済画面に戻る" })).toBeNull();
  });

  it("does not accept a submission while payments are unavailable", () => {
    const { form } = show({ paymentAvailable: false });
    fireEvent.submit(form);
    expect(screen.getByText("クレジットカード決済の受付準備中です。")).toBeTruthy();
    expect((screen.getByRole("button", { name: /Stripe/ }) as HTMLButtonElement).disabled).toBe(true);
    expect(submitCheckout).not.toHaveBeenCalled();
  });

  it("blocks checkout if the quantity limit is exceeded and suppresses the optional gift field", () => {
    const { form } = show({ lines: [{ ...line, quantity: 21 }] });
    fireEvent.submit(form);
    expect(screen.getByText("1回の注文は20点までです。")).toBeTruthy();
    expect(screen.getByText("無料")).toBeTruthy();
    expect(screen.queryByLabelText(/カードに書くことば/)).toBeNull();
    expect(submitCheckout).not.toHaveBeenCalled();
  });

  it("blocks duplicate submission while waiting, then makes retries available after an API rejection", async () => {
    const pending = Promise.withResolvers<{ message: string }>();
    vi.mocked(submitCheckout).mockReturnValueOnce(pending.promise).mockResolvedValueOnce({ url });
    const { form } = show();
    fireEvent.submit(form);
    fireEvent.submit(form);
    expect(submitCheckout).toHaveBeenCalledTimes(1);
    expect((screen.getByRole("button", { name: "決済画面を開いています…" }) as HTMLButtonElement).disabled).toBe(true);
    await act(async () => pending.resolve({ message: "在庫が変わりました。" }));
    expect(screen.getByRole("alert").textContent).toBe("在庫が変わりました。");
    fireEvent.submit(form);
    await waitFor(() => expect(navigateToCheckout).toHaveBeenCalledWith(url));
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("reports transport failures and enables submission again", async () => {
    vi.mocked(submitCheckout).mockRejectedValue(new Error("network offline"));
    const { form } = show();
    fireEvent.submit(form);
    expect((await screen.findByRole("alert")).textContent).toContain("接続できませんでした");
    expect((screen.getByRole("button", { name: /Stripe/ }) as HTMLButtonElement).disabled).toBe(false);
  });

  it("lists the product subtotal in the detailed basket summary", () => {
    render(<CostSummary cost={totals([{ price: 3480, quantity: 1 }], false)} details />);
    expect(screen.getByText("商品")).toBeTruthy();
    expect(screen.getByText("¥3,480")).toBeTruthy();
    expect(screen.queryByText("ギフト包装")).toBeNull();
  });
});
