import Link from "next/link";
import { PrintButton } from "@/app/components/print";
import { requireAdmin } from "@/lib/admin";
import { orderById } from "@/lib/db";
import { orderNumber } from "@/lib/model";

export default async function Labels({ searchParams }: { searchParams: Promise<{ order?: string | string[] }> }) {
  await requireAdmin();
  const { order } = await searchParams;
  const ids = [...new Set(Array.isArray(order) ? order : order ? [order] : [])]
    .filter(id => /^[a-zA-Z0-9-]{4,40}$/.test(id)).slice(0, 50);
  const orders = (await Promise.all(ids.map(orderById))).filter(order => order && order.paid_at);
  return <>
    <Link href="/admin/orders" className="back-link">← 注文にもどる</Link>
    <div className="admin-heading"><h1>送り状</h1>{orders.length > 0 && <PrintButton />}</div>
    {!orders.length && <div className="admin-panel">支払い済みの注文を選択してください。</div>}
    {orders.map(order => order && <section key={order.id} className="admin-panel print-label batch-label">
      <h2>{orderNumber(order.id)}</h2>
      <p>〒{order.postal}</p><p>{order.address}</p><p>{order.name} 様</p><p>{order.phone}</p>
    </section>)}
  </>;
}
