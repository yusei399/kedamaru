import Link from "next/link";
import { CheckoutComplete } from "@/app/components/checkout-complete";
import { orderNumber } from "@/lib/model";
import { reconcileCheckout, stripeClient } from "@/lib/stripe";

export const dynamic = "force-dynamic";
export const metadata = { title: "ご注文の確認", robots: { index: false, follow: false } };

export default async function Success({ searchParams }: { searchParams: Promise<{ session_id?: string }> }) {
  const { session_id } = await searchParams;
  const stripe = stripeClient();
  let confirmed;
  if (stripe && typeof session_id === "string" && /^cs_(test|live)_[A-Za-z0-9]{1,200}$/.test(session_id)) {
    try {
      const session = await stripe.checkout.sessions.retrieve(session_id);
      const order = await reconcileCheckout(session);
      if (order && session.payment_status === "paid" && order.paid_at) confirmed = order;
    } catch { /* The page may be refreshed while Stripe is reconnecting. */ }
  }
  return <div className="frame shop-page">
    <div className="panel confirmation">
      {confirmed ? <><CheckoutComplete orderId={confirmed.id} /><h1>ご注文ありがとうございます</h1>
        <p>クレジットカードのお支払いを確認しました。</p><b>ご注文番号 {orderNumber(confirmed.id)}</b>
      </> : <><h1>お支払いの確認</h1><p>お支払いをまだ確認できていません。決済済みの場合は、このページを再読み込みしてください。</p></>}
      <Link className="button primary" href="/kits">キットを見る</Link>
    </div>
  </div>;
}
