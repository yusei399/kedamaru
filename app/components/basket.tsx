"use client";

import Link from "next/link";
import { Minus, Plus } from "lucide-react";
import { useState } from "react";
import { Art, Difficulty, isGeneratedPreview, YarnBall } from "./art";
import { useCart } from "./cart-state";
import { CheckoutForm, CostSummary } from "./checkout-form";
import { backgrounds, colorSwatches, freeShipping, giftPrice, shortPhoto, totals, yen, type Product } from "@/lib/model";

export function Quantity({ value, max, onChange }: { value: number; max: number; onChange: (value: number) => void }) {
  return <div className="quantity"><button type="button" disabled={value <= 1} aria-label="数量を減らす" onClick={() => onChange(value - 1)}><Minus size={16} /></button>
    <output>{value}</output>
    <button type="button" disabled={value >= max} aria-label="数量を増やす" onClick={() => onChange(value + 1)}><Plus size={16} /></button>
  </div>;
}

export function ProductPurchase({ product }: { product: Product }) {
  const [photo, setPhoto] = useState(0);
  const currentPhoto = product.photos[photo];
  const [color, setColor] = useState(product.colors[0]);
  const [quantity, setQuantity] = useState(1);
  const [notice, setNotice] = useState("");
  const [added, setAdded] = useState(false);
  const cart = useCart();
  const max = Math.min(product.stock, 20);
  return <div className="product-detail">
    <div className="product-gallery">
      <div className="main-picture" style={{ background: backgrounds[product.background as keyof typeof backgrounds] }}>
        <Art src={currentPhoto} alt={photo === 0 ? product.name : `${product.name}のキット写真 ${photo + 1}`} priority />
      </div>
      {isGeneratedPreview(currentPhoto) && <p className="photo-caption">AIで生成した完成イメージ</p>}
      {product.photos.length > 1 && <div className="thumbnails">{product.photos.map((src, index) =>
        <button key={src} type="button" aria-pressed={photo === index} onClick={() => setPhoto(index)} aria-label={`写真 ${index + 1}`}>
          <Art src={index === 0 ? shortPhoto(product) : src} />
        </button>)}</div>}
    </div>
    <div className="product-details-copy">
      <h1>{product.name}</h1>
      <p>{product.description}</p>
      <div className="product-meta"><Difficulty level={product.level} />
        {["はじめての方に", "すこしだけ編める方に", "じっくり編みたい方に"][product.level - 1]}　約{product.hours}時間</div>
      <div className="kit-option selected"><YarnBall color="var(--berry)" /><span><b>自分で編むキット</b><small>2〜3日で発送</small></span><b>{yen(product.price)}</b></div>
      <div className="swatch-block"><b>毛糸の色</b> <span>{color}</span>
        <div className="swatches">{product.colors.map(name => <button key={name} aria-label={name}
          aria-pressed={name === color} onClick={() => { setColor(name); setNotice(""); setAdded(false); }}>
          <YarnBall color={colorSwatches[name] ?? "#a1a0aa"} /></button>)}</div></div>
      <div className="buy-row">
        <Quantity value={quantity} max={max} onChange={setQuantity} />
        <button className="button primary" disabled={max === 0 || !cart.loaded} onClick={() => {
          const success = cart.add(product.id, color, quantity, product.stock);
          setAdded(success);
          setNotice(success ? "かごに入れました。" : "在庫数を超えています。かごの数量をご確認ください。");
        }}>{max ? `かごに入れる　${yen(product.price * quantity)}` : "在庫切れ"}</button>
      </div>
      {notice && <p className={added ? "notice" : "error"} role="status">{notice} {added && <Link className="text-link" href="/cart">かごを見る</Link>}</p>}
    </div>
  </div>;
}

export function Basket({ products, checkout = false, cancelled = false, paymentAvailable = true }: {
  products: Product[]; checkout?: boolean; cancelled?: boolean; paymentAvailable?: boolean;
}) {
  const { items, gift, setGift, loaded, setQuantity } = useCart();
  const lines = items.map(item => {
    const product = products.find(kit => kit.id === item.id && kit.colors.includes(item.color));
    return { ...item, product };
  });
  const selected = lines.flatMap(line => line.product ? [{ ...line, product: line.product }] : []);
  const cost = totals(selected.map(line => ({ ...line, price: line.product.price })), gift);
  const unavailable = selected.length !== lines.length;
  if (!loaded) return <p role="status">かごを読み込み中…</p>;
  if (!lines.length) return <div className="panel empty-basket"><p>かごにキットが入っていません。</p><Link href="/kits" className="button primary">キットを見る</Link></div>;
  if (checkout && unavailable) return <div className="panel"><p>販売が終了した商品が含まれています。</p><Link href="/cart" className="button outline">かごに戻る</Link></div>;

  if (checkout) return <CheckoutForm lines={selected} gift={gift} cost={cost} cancelled={cancelled} paymentAvailable={paymentAvailable} />;

  return <div className="checkout-grid">
    <div>
      {lines.map(line => <div className="basket-line" key={`${line.id}-${line.color}`}>
        <Art src={line.product ? shortPhoto(line.product) : undefined} />
        <div><b>{line.product ? <Link href={`/kits/${line.id}`}>{line.product.name}</Link> : "販売が終了したキット"}</b>
          <small>キット　{line.color}</small><button type="button" className="text-link" onClick={() => setQuantity(line.id, line.color, 0)}>かごから出す</button></div>
        {line.product && <><Quantity value={line.quantity}
          max={Math.min(20, line.product.stock) - selected.filter(other => other.id === line.id && other.color !== line.color)
            .reduce((sum, other) => sum + other.quantity, 0)}
          onChange={quantity => setQuantity(line.id, line.color, quantity)} />
          <b>{yen(line.product.price * line.quantity)}</b></>}
      </div>)}
      <label className="gift-option tone-yellow"><input type="checkbox" checked={gift} onChange={event => setGift(event.target.checked)} />
        <span><b>ギフト包装にする</b><small>毛糸のリボンを結んで、メッセージカードを添えます</small></span><b>+{yen(giftPrice)}</b></label>
    </div>
    <aside className="panel basket-summary"><CostSummary cost={cost} details />
      <p>{yen(freeShipping)}以上のお買い上げで送料無料</p>
      {!unavailable && selected.length > 0 && <Link className="button primary" href="/checkout">ご注文手続きへ</Link>}
      {unavailable && <p className="error">販売が終了したキットをかごから出してください。</p>}
      <Link className="button plain" href="/kits">お買い物をつづける</Link>
    </aside>
  </div>;
}
