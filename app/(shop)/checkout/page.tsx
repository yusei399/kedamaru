import { Basket } from "@/app/components/basket";
import { env, products } from "@/lib/db";

export const dynamic = "force-dynamic";
export const metadata = { title: "ご注文手続き" };

export default async function Checkout({ searchParams }: { searchParams: Promise<{ cancelled?: string }> }) {
  const { cancelled } = await searchParams;
  const bindings = env();
  const paymentAvailable = Boolean(bindings.STRIPE_SECRET_KEY &&
    (bindings.DEMO_MODE === "true" || (bindings.SITE_ORIGIN && bindings.STRIPE_WEBHOOK_SECRET)));
  return <div className="frame shop-page"><h1>ご注文手続き</h1>
    {bindings.STRIPE_SECRET_KEY?.startsWith("sk_test_") && <p className="notice">現在は Stripe のテスト決済です。実際の請求は発生しません。</p>}
    <Basket products={await products()} checkout cancelled={cancelled === "1"} paymentAvailable={paymentAvailable} />
  </div>;
}
