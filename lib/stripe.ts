import Stripe from "stripe";
import { env, orderById } from "./db";

export function stripeClient() {
  const { STRIPE_SECRET_KEY } = env();
  if (!STRIPE_SECRET_KEY) return null;
  return new Stripe(STRIPE_SECRET_KEY, {
    httpClient: Stripe.createFetchHttpClient(),
    maxNetworkRetries: 2,
    timeout: 12000,
  });
}

export async function reconcileCheckout(session: Stripe.Checkout.Session) {
  const id = session.metadata?.order_id;
  if (!id || session.client_reference_id !== id || session.mode !== "payment" ||
      session.payment_method_types.length !== 1 || session.payment_method_types[0] !== "card") return null;
  const order = await orderById(id);
  if (!order || session.currency !== "jpy" || session.amount_total !== order.total ||
      (order.stripe_session && order.stripe_session !== session.id)) return null;

  if (session.status === "complete" && session.payment_status === "paid") {
    await env().DB.prepare(
      "UPDATE orders SET status = 'ready', paid_at = ?, stripe_session = ? WHERE id = ? AND status = 'pending' AND (stripe_session IS NULL OR stripe_session = ?)",
    ).bind(new Date().toISOString(), session.id, id, session.id).run();
  } else if (session.status === "expired") {
    await env().DB.prepare(
      "UPDATE orders SET status = 'expired', stripe_session = ? WHERE id = ? AND status = 'pending' AND (stripe_session IS NULL OR stripe_session = ?)",
    ).bind(session.id, id, session.id).run();
  }

  return orderById(id);
}
