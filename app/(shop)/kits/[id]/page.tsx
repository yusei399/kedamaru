import Link from "next/link";
import { notFound } from "next/navigation";
import { ProductGrid } from "@/app/components/art";
import { ProductPurchase } from "@/app/components/basket";
import { products } from "@/lib/db";

export const dynamic = "force-dynamic";

export default async function Kit({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const kits = await products();
  const product = kits.find(kit => kit.id === id);
  if (!product) notFound();
  const related = [
    ...kits.filter(kit => kit.id !== id && kit.category === product.category),
    ...kits.filter(kit => kit.category !== product.category),
  ].slice(0, 4);

  return <div className="frame shop-page">
    <ProductPurchase product={product} />
    <section className="kit-instructions panel">
      <div><h2>箱に入っているもの</h2><ul>
        <li>並太の毛糸（使う分より少し多め）</li><li>かぎ針</li><li>目と鼻のパーツ</li>
        <li>手芸わた、とじ針、段数マーカー</li><li>写真つきの編み図</li>
      </ul></div>
      <div><h2>この子で使う編み方</h2><p>くさり編み、こま編み、増し目と減らし目。知らない編み方があっても、はじめに練習できます。</p>
        <dl><dt>素材</dt><dd>アクリル、わたはポリエステル</dd><dt>対象年齢</dt><dd>12歳以上（小さな部品があります）</dd></dl>
        <Link className="button white" href="/lessons">編み方の基本を見てみる</Link></div>
    </section>
    {related.length > 0 && <section className="related"><h2>こちらのキットも見る</h2><ProductGrid products={related} /></section>}
  </div>;
}
