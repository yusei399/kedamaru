import Link from "next/link";
import { notFound } from "next/navigation";
import { savePacking, applyOrderStatus } from "@/app/admin/actions";
import { Art, YarnBall } from "@/app/components/art";
import { Status } from "@/app/components/admin-ui";
import { PrintButton } from "@/app/components/print";
import { requireAdmin } from "@/lib/admin";
import { orderById, orderLines } from "@/lib/db";
import { dateTime, giftPrice, orderNumber, yen } from "@/lib/model";

export default async function OrderDetail({ params }: { params: Promise<{ id: string }> }) {
  await requireAdmin();
  const { id } = await params;
  const order = await orderById(id);
  if (!order) notFound();
  const lines = await orderLines(id);
  const remaining = lines.filter(line => !line.packed).length + (order.gift && !order.gift_packed ? 1 : 0);
  return <>
    <Link className="back-link" href="/admin/orders">← 注文にもどる</Link>
    <div className="admin-heading order-heading"><div><h1>注文 {orderNumber(id)}</h1><Status status={order.status} /><time>{dateTime(order.placed_at)}</time></div>
      {order.paid_at && <PrintButton />}
    </div>
    <form className="admin-detail" action={savePacking.bind(null, id)}>
      <div className="admin-stack">
        <section className="admin-panel"><div className="section-heading"><h2>箱に入れるもの</h2><span className="pill subtle">{remaining ? `あと${remaining}つ箱に入れる` : "梱包チェック完了"}</span></div>
          {lines.map(line => <label className="packing-row" key={line.id}><input type="checkbox" name="packed" value={line.id} defaultChecked={Boolean(line.packed)} />
            <Art src={line.photo} /><span><b>{line.name} × {line.quantity}</b><small>キット　毛糸 {line.color}</small></span><b>{yen(line.price * line.quantity)}</b>
          </label>)}
          {order.gift > 0 && <label className="packing-row"><input type="checkbox" name="gift_packed" defaultChecked={Boolean(order.gift_packed)} />
            <YarnBall color="var(--berry)" /><span><b>ギフト包装</b><small>赤い毛糸のリボンとカード</small></span><b>{yen(giftPrice)}</b></label>}
          <dl className="admin-definitions order-cost"><dt>送料</dt><dd>{order.shipping ? yen(order.shipping) : "無料"}</dd><dt>合計（税込）</dt><dd><b>{yen(order.total)}</b></dd></dl>
        </section>
        {order.message && <section className="admin-panel tone-yellow"><h2>メッセージカード</h2><p>{order.message}</p></section>}
      </div>
      <div className="admin-stack">
        <section className="admin-panel"><h2>お客さま</h2><p><b>{order.name} さん</b></p><dl className="admin-definitions">
          <dt>お届け先</dt><dd>〒{order.postal}<br />{order.address}</dd><dt>連絡先</dt><dd>{order.email}<br />{order.phone}</dd>
          <dt>お支払い</dt><dd>クレジットカード{order.paid_at ? "（支払い済み）" : ""}</dd>
        </dl></section>
        <section className="admin-panel"><h2>これまでの流れ</h2>
          <ul className="timeline">{[["ご注文", order.placed_at], ["お支払い確認", order.paid_at], ["発送", order.shipped_at], ["お届け", order.delivered_at]].map(([label, value]) =>
            <li key={label}><YarnBall color={value ? "var(--berry)" : "#dedce7"} /><b>{label}</b><span>{value ? dateTime(value) : "これから"}</span></li>)}</ul>
        </section>
        <section className="admin-panel"><label className="fields"><b>お店用メモ</b>
          <textarea placeholder="お客さまには見えません" name="memo" rows={3} defaultValue={order.memo} maxLength={3000} /></label>
          <button className="button primary">梱包チェックとメモを保存</button>
        </section>
      </div>
    </form>
    {(order.status === "ready" || order.status === "shipped") && <form className="order-transition" action={applyOrderStatus}>
      <input type="hidden" name="order" value={id} /><button className="button outline" name="status" value={order.status === "ready" ? "shipped" : "delivered"}>
        {order.status === "ready" ? "発送済みにする" : "お届け済みにする"}
      </button></form>}
    <section className="print-label"><h1>{orderNumber(id)}</h1><p>〒{order.postal}</p><p>{order.address}</p><p>{order.name} 様</p><p>{order.phone}</p></section>
  </>;
}
