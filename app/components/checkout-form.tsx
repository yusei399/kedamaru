"use client";

import Link from "next/link";
import { CreditCard } from "lucide-react";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { navigateToCheckout, resumeCheckoutUrl, submitCheckout } from "@/lib/checkout-client";
import { shortPhoto, yen, type BasketLine } from "@/lib/model";
import { totals } from "@/lib/pricing";
import { Art } from "./art";

export function CostSummary({ cost, details = false }: { cost: ReturnType<typeof totals>; details?: boolean }) {
  return <dl className="cost-summary">
    {details && <><dt>商品</dt><dd>{yen(cost.products)}</dd></>}
    {cost.wrapping > 0 && <><dt>ギフト包装</dt><dd>{yen(cost.wrapping)}</dd></>}
    <dt>送料</dt><dd>{cost.shipping ? yen(cost.shipping) : "無料"}</dd>
    <dt className="cost-total">合計（税込）</dt><dd className="cost-total">{yen(cost.total)}</dd>
  </dl>;
}

export function CheckoutForm({ lines, gift, cost, cancelled, paymentAvailable }: {
  lines: BasketLine[]; gift: boolean; cost: ReturnType<typeof totals>;
  cancelled: boolean; paymentAvailable: boolean;
}) {
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [resumeUrl, setResumeUrl] = useState<string | null>(null);
  const submitting = useRef(false);
  const overLimit = lines.reduce((sum, line) => sum + line.quantity, 0) > 20;

  useEffect(() => {
    if (cancelled) setResumeUrl(resumeCheckoutUrl());
  }, [cancelled]);

  async function pay(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting.current || !paymentAvailable || overLimit) return;
    submitting.current = true;
    setBusy(true);
    setError("");
    const items = lines.map(({ id, color, quantity }) => ({ id, color, quantity }));
    const data = { ...Object.fromEntries(new FormData(event.currentTarget)), items, gift, total: cost.total };
    try {
      const result = await submitCheckout(data);
      if ("url" in result) {
        navigateToCheckout(result.url);
        return;
      }
      setError(result.message);
    } catch {
      setError("決済画面に接続できませんでした。もう一度お試しください。");
    }
    submitting.current = false;
    setBusy(false);
  }

  return <form className="checkout-grid" onSubmit={pay}>
    <div>
      {cancelled && <div className="notice">
        <p>決済は完了していません。</p>
        {resumeUrl && <a className="text-link" href={resumeUrl}>先ほどの決済画面に戻る</a>}
      </div>}
      <section><h2>お届け先</h2><div className="fields two">
        <label>お名前<input name="name" autoComplete="name" placeholder="例）中村 あおい" maxLength={80} required /></label>
        <label>電話番号<input name="phone" type="tel" autoComplete="tel" placeholder="例）09012345678" minLength={8} maxLength={24} required /></label>
        <label>郵便番号<input name="postal" inputMode="numeric" autoComplete="postal-code" placeholder="例）1500001" pattern="[0-9]{3}-?[0-9]{4}" required /></label>
        <label>メールアドレス<input name="email" type="email" autoComplete="email" placeholder="例）aoi@example.com" maxLength={254} required /></label>
        <label className="full-width">住所<input name="address" autoComplete="street-address" placeholder="都道府県、市区町村、番地、建物名" maxLength={300} required /></label>
      </div></section>
      <section><h2>お支払い</h2><div className="kit-option selected"><CreditCard size={20} /><b>クレジットカード</b><small>Stripeの画面で入力</small></div></section>
      {gift && <section><h2>メッセージカード</h2><label className="fields">カードに書くことば（80文字まで）
        <textarea name="message" rows={3} maxLength={80} value={message} onChange={event => setMessage(event.target.value)} /></label>
        <small className="character-count">{message.length} / 80</small></section>}
    </div>
    <aside className="panel basket-summary">
      <div className="summary-items">{lines.map(line => <div key={`${line.id}-${line.color}`}>
        <Art src={shortPhoto(line.product)} /><span><b>{line.product.name}</b><small>キット × {line.quantity}</small></span><b>{yen(line.product.price * line.quantity)}</b>
      </div>)}</div>
      <CostSummary cost={cost} />
      {!paymentAvailable && <p className="error">クレジットカード決済の受付準備中です。</p>}
      {overLimit && <p className="error">1回の注文は20点までです。</p>}
      {error && <p className="error" role="alert">{error}</p>}
      <button className="button primary" disabled={!paymentAvailable || overLimit || busy}>{busy ? "決済画面を開いています…" : "Stripeでお支払いへ"}</button>
      <Link className="button plain" href="/cart">かごに戻る</Link>
    </aside>
  </form>;
}
