import Link from "next/link";
import { Art, ProductGrid } from "@/app/components/art";
import { products } from "@/lib/db";
import { categories, levels } from "@/lib/model";

export const dynamic = "force-dynamic";

const experience = [
  ["blue-yarn", "pink", "好きなキャラクターから", "はじめのひと目"],
  ["stitch", "mint", "手足や耳をつなげて", "かたちづくり"],
  ["yarn", "yellow", "表情や小物の仕上げに", "じっくり挑戦"],
];
const steps = [
  ["step-kit", "箱をひらく", "毛糸、かぎ針、目のパーツ、わたまで入っています。買い足すものはありません。"],
  ["step-stitch", "基本の編み方を練習する", "くさり編み、こま編み、増し目と減らし目。基本の編み方から少しずつ進めます。"],
  ["blue-yarn", "わたを詰めて、できあがり", "パーツをつないで表情を整えたら、お気に入りのキャラクターのできあがり。"],
];
const faq = [
  ["本当にはじめてでも編めますか？", "はい。毛糸玉マークがひとつのキットは、基本の編み方だけで仕上がります。困ったときは、写真を送って編み方を相談できます。"],
  ["途中で毛糸が足りなくなったら？", "お使いのキットと毛糸の色を、お問い合わせからお知らせください。"],
  ["プレゼント用に包んでもらえますか？", "かごの中で「ギフト包装にする」を選んでください。メッセージカードも添えられます。"],
];

export default async function Home() {
  const kits = await products();
  const series = categories.join("、");
  return <>
    <section className="hero scallop">
      <div className="frame hero-inner">
        <div className="hero-copy">
          <h1>まあるい時間を、<br />編みはじめよう。</h1>
          <p className="hero-copy-desktop">好きなキャラクターを、自分の手で。{series}の編みぐるみキットを選べます。毛糸もかぎ針も、ひと箱でそろいます。</p>
          <p className="hero-copy-mobile">{series}。好きなキャラクターを、自分の手で編んでみよう。</p>
        </div>
        <div className="hero-art"><Art src="/art/kit.webp" alt="編みぐるみキットの毛糸とかぎ針" priority /></div>
        <div className="hero-cta"><Link className="button primary" href="/kits?level=1">はじめてのキットを選ぶ</Link></div>
      </div>
    </section>
    <div className="frame home-content">
      <section>
        <h2>編みもの、したことありますか？</h2>
        <div className="experience-grid">{experience.map(([image, background, first, second], index) =>
          <Link key={image} href={`/kits?level=${index + 1}`} className={`experience tone-${background}`}>
            <span><strong>{levels[index]}</strong><small>{first}<br />{second}</small></span>
            <Art src={`/art/${image}.webp`} />
          </Link>)}</div>
      </section>
      <section>
        <div className="section-heading"><h2>好きなキャラクターを編もう</h2><Link className="text-link" href="/kits">キットをすべて見る</Link></div>
        <nav className="collection-links" aria-label="シリーズで探す">
          {categories.map(category => <Link key={category} className="pill outline" href={`/kits?${new URLSearchParams({ category })}`}>{category}</Link>)}
        </nav>
        <ProductGrid products={kits.slice(0, 6)} />
      </section>
      <section className="kit-promo tone-lavender">
        <div><h2>自分の手で編む</h2><p>毛糸とかぎ針、編み図をひと箱に。ちょっといびつなところまで、いとしくなります。</p>
          <Link className="button white" href="/kits">キットを見る</Link></div>
        <Art src="/art/kit.webp" alt="毛糸とかぎ針" />
      </section>
      <section className="how-to">
        <h2>箱をあけたら、もう編める</h2>
        <div className="steps">{steps.map(([image, title, text]) => <div key={image}>
          <Art src={`/art/${image}.webp`} /><h3>{title}</h3><p>{text}</p>
        </div>)}</div>
        <Link href="/lessons" className="button outline">編み方の基本を見てみる</Link>
      </section>
      <section className="faq">
        <h2>よくある質問</h2>
        {faq.map(([question, answer], index) => <details key={question} open={index === 0}>
          <summary>{question}</summary><p>{answer}</p>
        </details>)}
      </section>
    </div>
  </>;
}
