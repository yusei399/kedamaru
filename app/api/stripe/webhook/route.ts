import Stripe from "stripe";
import { env } from "@/lib/db";
import { reconcileCheckout, stripeClient } from "@/lib/stripe";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const stripe = stripeClient();
  const secret = env().STRIPE_WEBHOOK_SECRET;
  const signature = request.headers.get("stripe-signature");
  if (!stripe || !secret) return new Response("Webhook unavailable", { status: 503 });
  if (!signature) return new Response("Signature required", { status: 400 });

  let event: Stripe.Event;
  try {
    event = await stripe.webhooks.constructEventAsync(
      await request.text(), signature, secret, undefined, Stripe.createSubtleCryptoProvider(),
    );
  } catch {
    return new Response("Invalid signature", { status: 400 });
  }

  if (event.type === "checkout.session.completed" || event.type === "checkout.session.expired" ||
      event.type === "checkout.session.async_payment_succeeded") {
    const snapshot = event.data.object;
    if (snapshot.metadata?.order_id && snapshot.client_reference_id === snapshot.metadata.order_id) {
      const session = await stripe.checkout.sessions.retrieve(snapshot.id);
      await reconcileCheckout(session);
    }
  }
  return Response.json({ received: true });
}
