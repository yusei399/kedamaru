import Link from "next/link";
import { Art, Difficulty, ProductGrid } from "@/app/components/art";
import { products } from "@/lib/db";
import { categories, levels, shortPhoto } from "@/lib/model";

export const dynamic = "force-dynamic";
export const metadata = { title: "編みぐるみキット" };

export default async function Kits({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const params = await searchParams;
  const read = (key: string) => typeof params[key] === "string" ? params[key] : "";
  const level = Number(read("level"));
  const category = String(read("category"));
  const query = String(read("q")).trim().slice(0, 80);
  const sort = read("sort");
  const kits = await products();
  const needle = query.normalize("NFKC").toLowerCase();
  const list = kits.filter(p => (!level || p.level === level) && (!category || p.category === category) &&
    (!needle || `${p.name} ${p.category} ${p.description}`.normalize("NFKC").toLowerCase().includes(needle)));
  const beginnerKit = kits.find(p => p.level === 1 && p.stock > 0 && (!category || p.category === category));
  if (sort === "price") list.sort((a, b) => a.price - b.price);
  if (sort === "time") list.sort((a, b) => a.hours - b.hours);
  function url(changed: Record<string, string>) {
    const next = new URLSearchParams();
    for (const [key, value] of Object.entries({ level: level ? String(level) : "", category, q: query, sort: String(sort), ...changed })) {
      if (value) next.set(key, value);
    }
    return `/kits${next.size ? "?" + next.toString() : ""}`;
  }
  return <div className="frame shop-page">
    <div className="section-heading catalog-heading"><h1>どの子にしますか？</h1><span className="pill dark">自分で編むキット</span></div>
    <div className="catalog">
      <aside className="filters">
        <div><h3>むずかしさ</h3><div className="level-filters">{levels.map((name, index) =>
          <Link className={`pill outline ${index + 1 === level ? "selected" : ""}`} key={name}
            href={url({ level: index + 1 === level ? "" : String(index + 1) })}>{name}<Difficulty level={index + 1} /></Link>)}</div></div>
        <div><h3>シリーズ</h3><div className="category-filters">{["", ...categories].map(name =>
          <Link className={`pill outline ${name === category ? "selected" : ""}`} key={name}
            href={url({ category: name })}>{name || "すべて"}</Link>)}</div></div>
        {beginnerKit && <Link href={`/kits/${beginnerKit.id}`} className="catalog-tip tone-yellow">
          <strong>はじめてにおすすめ</strong><p>{beginnerKit.name}</p><Art src={shortPhoto(beginnerKit)} />
        </Link>}
      </aside>
      <section>
        <div className="catalog-tools"><b>{query && `「${query}」 `}{list.length}種類</b>
          <div className="sort-links" aria-label="ならび順">
            <span>ならび順</span><details><summary>{sort === "price" ? "価格が低い順" : sort === "time" ? "時間が短い順" : "人気順"}</summary>
              <div>{[["", "人気順"], ["price", "価格が低い順"], ["time", "時間が短い順"]].map(([value, name]) =>
                <Link key={name} href={url({ sort: value })}>{name}</Link>)}</div>
            </details>
          </div>
        </div>
        {list.length ? <ProductGrid products={list} columns={3} /> : <div className="panel">
          <p>条件に合うキットがありません。</p><Link className="button outline" href="/kits">すべてのキットを見る</Link>
        </div>}
      </section>
    </div>
  </div>;
}
