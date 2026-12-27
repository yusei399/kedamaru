import Link from "next/link";
import { notFound } from "next/navigation";
import { env } from "@/lib/db";
import { freeShipping, shippingPrice, yen } from "@/lib/model";

export const dynamic = "force-dynamic";

const topics = {
  shipping: ["送料とお届け", `送料は一律${yen(shippingPrice)}です。キット代金が${yen(freeShipping)}以上のご注文は送料無料になります。お支払い確認後、通常2〜3日で発送します。`],
  returns: ["返品と交換", "届いたキットの破損や内容物の不足は、ご注文番号を添えてお問い合わせください。"],
  legal: ["特定商取引法に基づく表記", "販売事業者の情報は掲載準備中です。"],
  privacy: ["プライバシーポリシー", "配送とお問い合わせ対応のため、ご注文時とご相談時の情報を取得します。カード情報はStripeの画面で入力します。"],
};

export default async function Info({ params }: { params: Promise<{ topic: string }> }) {
  const { topic } = await params;
  if (!Object.hasOwn(topics, topic)) notFound();
  const [title, body] = topics[topic as keyof typeof topics];
  const support = env().SUPPORT_EMAIL;
  return <div className="frame shop-page"><h1>{title}</h1><section className="panel form-page">
    <p>{body}</p>{support && <p><a className="text-link" href={`mailto:${support}`}>{support}</a></p>}
    <Link href="/contact" className="button white">お問い合わせ</Link>
  </section></div>;
}
