import Stripe from "stripe";
import { env, orderById, orderLines, products } from "@/lib/db";
import { shortPhoto, totals, type CartLine, type Order, type OrderLine } from "@/lib/model";
import { limit } from "@/lib/admin";
import { reconcileCheckout, stripeClient } from "@/lib/stripe";
import { actionOrigin } from "@/lib/origin";

export const dynamic = "force-dynamic";

const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function problem(message: string, status: number) {
  return Response.json({ message }, { status });
}

export async function POST(request: Request) {
  const bindings = env();
  const origin = actionOrigin(request);
  if (!origin) return problem("ページを開き直してください。", 403);

  const stripe = stripeClient();
  const local = bindings.DEMO_MODE === "true";
  if (!stripe || (!local && (!bindings.SITE_ORIGIN || !bindings.STRIPE_WEBHOOK_SECRET))) {
    return problem("クレジットカード決済の受付準備中です。", 503);
  }

  let data;
  try {
    const reader = request.body?.getReader();
    let raw = "";
    if (reader) {
      const decoder = new TextDecoder();
      let bytes = 0;
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        bytes += value.byteLength;
        if (bytes > 12000) {
          void reader.cancel().catch(() => {});
          return problem("入力内容が長すぎます。", 413);
        }
        raw += decoder.decode(value, { stream: true });
      }
      raw += decoder.decode();
    }
    data = JSON.parse(raw);
  } catch {
    return problem("注文内容を読み取れませんでした。", 400);
  }
  const id = typeof data?.id === "string" ? data.id : "";
  const value = (name: string) => typeof data?.[name] === "string" ? data[name].trim() as string : "";
  const name = value("name");
  const email = value("email");
  const phone = value("phone");
  const postal = value("postal").replaceAll("-", "");
  const address = value("address");
  const gift = data?.gift === true;
  const message = gift ? value("message") : "";
  if (!uuid.test(id) || !name || name.length > 80 || email.length > 254 || !emailPattern.test(email) ||
      !/^[+0-9\s()-]{8,24}$/.test(phone) || !/^\d{7}$/.test(postal) || !address || address.length > 300 || message.length > 80) {
    return problem("お届け先とメッセージカードの入力内容をご確認ください。", 400);
  }
  if (!Array.isArray(data.items) || !data.items.length || data.items.length > 20 ||
      data.items.some((item: CartLine) => !item || typeof item.id !== "string" || typeof item.color !== "string" ||
        !Number.isInteger(item.quantity) || item.quantity < 1 || item.quantity > 20)) {
    return problem("かごの内容をご確認ください。", 400);
  }

  const merged = new Map<string, CartLine>();
  for (const item of data.items as CartLine[]) {
    const key = JSON.stringify([item.id, item.color]);
    const current = merged.get(key);
    merged.set(key, { id: item.id, color: item.color, quantity: (current?.quantity ?? 0) + item.quantity });
  }
  const lines = [...merged.values()];
  if (lines.reduce((sum, item) => sum + item.quantity, 0) > 20) return problem("1回の注文は20点までです。", 400);

  const db = bindings.DB;
  let order = await orderById(id);
  if (!order) {
    if (!(await limit("checkout", 12, 3600))) {
      return problem("お手続きの回数が上限に達しました。時間をおいてお試しください。", 429);
    }
    const available = await products();
    const items = lines.flatMap(item => {
      const product = available.find(product => product.id === item.id && product.colors.includes(item.color));
      return product ? [{ ...item, price: product.price, name: product.name, photo: shortPhoto(product) ?? null }] : [];
    });
    if (items.length !== lines.length) return problem("販売内容が変わりました。かごの内容をご確認ください。", 409);
    const cost = totals(items, gift);
    if (cost.total !== data.total) return problem("金額が更新されました。ページを再読み込みしてご確認ください。", 409);
    const now = new Date().toISOString();
    try {
      await db.batch([
        db.prepare(`INSERT INTO orders (id,placed_at,status,name,email,phone,postal,address,gift,message,shipping,total)
          VALUES (?,?,'pending',?,?,?,?,?,?,?,?,?)`).bind(id, now, name, email, phone, postal, address, Number(gift), message, cost.shipping, cost.total),
        ...items.map(item => db.prepare(`INSERT INTO order_lines (order_id,product_id,name,photo,color,price,quantity)
          VALUES (?,?,?,?,?,?,?)`).bind(id, item.id, item.name, item.photo, item.color, item.price, item.quantity)),
      ]);
    } catch (error) {
      if (String(error).includes("stock_changed")) return problem("在庫または価格が変わりました。かごの内容をご確認ください。", 409);
      order = await orderById(id);
      if (!order) throw error;
    }
    order ??= await orderById(id);
  }
  if (!order || order.name !== name || order.email !== email || order.phone !== phone || order.postal !== postal ||
      order.address !== address || order.total !== data.total || order.message !== message || order.gift !== Number(gift)) {
    return problem("注文内容を確認できませんでした。", 409);
  }
  const saved = await orderLines(id);
  if (saved.length !== lines.length || saved.some(line =>
    merged.get(JSON.stringify([line.product_id, line.color]))?.quantity !== line.quantity)) {
    return problem("注文内容を確認できませんでした。", 409);
  }

  try {
    return await checkoutResponse(stripe, order, origin, saved);
  } catch (error) {
    if (error instanceof Stripe.errors.StripeAuthenticationError ||
        (error instanceof Stripe.errors.StripeInvalidRequestError && error.code !== "idempotency_key_in_use")) {
      // Stripe rejected the request before creating a session.
      await db.prepare("UPDATE orders SET status = 'expired' WHERE id = ? AND status = 'pending' AND stripe_session IS NULL").bind(id).run();
      return problem("決済画面を開けませんでした。時間をおいて再度お試しください。", 503);
    }
    return problem("決済画面に接続できませんでした。同じ内容で再度お試しください。", 502);
  }
}

async function checkoutResponse(stripe: Stripe, order: Order, origin: string, lines: OrderLine[]) {
  const { id } = order;
  if (order.status === "expired") return problem("決済の有効期限が切れました。もう一度お手続きください。", 410);
  if (order.stripe_session && order.status !== "pending") {
    return Response.json({ url: `${origin}/checkout/success?session_id=${order.stripe_session}` });
  }
  const lineItems: Stripe.Checkout.SessionCreateParams.LineItem[] = lines.map(line => ({
    price_data: { currency: "jpy", unit_amount: line.price, product_data: { name: `${line.name}（${line.color}）` } },
    quantity: line.quantity,
  }));
  const wrapping = order.total - order.shipping - lines.reduce((sum, line) => sum + line.price * line.quantity, 0);
  if (order.gift && wrapping > 0) lineItems.push({
    price_data: { currency: "jpy", unit_amount: wrapping, product_data: { name: "ギフト包装" } }, quantity: 1,
  });

  const checkout = order.stripe_session ? await stripe.checkout.sessions.retrieve(order.stripe_session)
    : await stripe.checkout.sessions.create({
      mode: "payment",
      payment_method_types: ["card"],
      wallet_options: { link: { display: "never" } },
      customer_email: order.email,
      client_reference_id: id,
      metadata: { order_id: id },
      locale: "ja",
      line_items: lineItems,
      ...(order.shipping ? { shipping_options: [{ shipping_rate_data: {
        type: "fixed_amount" as const, display_name: "送料",
        fixed_amount: { amount: order.shipping, currency: "jpy" },
      } }] } : {}),
      expires_at: Math.floor(new Date(order.placed_at).getTime() / 1000) + 45 * 60,
      success_url: `${origin}/checkout/success?session_id={CHECKOUT_SESSION_ID}`,
      cancel_url: `${origin}/checkout?cancelled=1`,
    }, { idempotencyKey: `kedamaru-${id}` });

  await env().DB.prepare("UPDATE orders SET stripe_session = ? WHERE id = ? AND status = 'pending' AND stripe_session IS NULL")
    .bind(checkout.id, id).run();
  if (checkout.status === "open" && checkout.url) return Response.json({ url: checkout.url });
  await reconcileCheckout(checkout);
  if (checkout.status === "complete") return Response.json({ url: `${origin}/checkout/success?session_id=${checkout.id}` });
  return problem("決済の有効期限が切れました。もう一度お手続きください。", 410);
}
