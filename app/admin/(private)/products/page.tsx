import Link from "next/link";
import { toggleProduct } from "@/app/admin/actions";
import { Art, Difficulty } from "@/app/components/art";
import { requireAdmin } from "@/lib/admin";
import { products } from "@/lib/db";
import { shortPhoto, yen } from "@/lib/model";

export default async function Products({ searchParams }: { searchParams: Promise<{ saved?: string }> }) {
  await requireAdmin();
  const [kits, params] = await Promise.all([products(false), searchParams]);
  return <>
    <div className="admin-heading"><h1>商品</h1><Link className="button primary" href="/admin/products/new">新しい子を登録する</Link></div>
    {params.saved === "1" && <p className="notice" role="status">商品を保存しました。</p>}
    <section className="admin-panel table-scroll"><table>
      <thead><tr><th>商品</th><th>むずかしさ</th><th>キット</th><th>キット在庫</th><th>お店に表示</th></tr></thead>
      <tbody>{kits.map(kit => <tr key={kit.id}>
        <td><Link className="inventory-product" href={`/admin/products/${kit.id}`}><Art src={shortPhoto(kit)} />{kit.name}</Link></td>
        <td><Difficulty level={kit.level} /></td><td>{yen(kit.price)}</td>
        <td><span className={kit.stock <= 10 ? "status tone-yellow" : ""}>{kit.stock ? `残り${kit.stock}` : "在庫切れ"}</span></td>
        <td><form action={toggleProduct.bind(null, kit.id)} className="visibility-form">
          <button type="submit" className={`toggle ${kit.visible ? "on" : ""}`} name="visible" value={kit.visible ? "0" : "1"}
            aria-label={kit.visible ? `${kit.name}を非表示にする` : `${kit.name}を表示する`} /><span>{kit.visible ? "表示中" : "非表示"}</span>
        </form></td>
      </tr>)}</tbody>
    </table></section>
  </>;
}
