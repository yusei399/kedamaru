import Link from "next/link";
import { OrderTable } from "@/app/components/admin-ui";
import { applyOrderStatus } from "@/app/admin/actions";
import { requireAdmin } from "@/lib/admin";
import { recentOrders } from "@/lib/admin-orders";
import { env } from "@/lib/db";
import { statuses, type OrderStatus } from "@/lib/model";

export default async function Orders({ searchParams }: { searchParams: Promise<{ q?: string; status?: string; page?: string }> }) {
  await requireAdmin();
  const params = await searchParams;
  const status = params.status && Object.hasOwn(statuses, params.status) ? params.status as OrderStatus : undefined;
  const query = typeof params.q === "string" ? params.q.trim().slice(0, 100) : "";
  const page = Math.max(1, Math.min(10000, Number.parseInt(params.page || "1", 10) || 1));
  const count = 50;
  const [rows, counts] = await Promise.all([
    recentOrders({ status, query, limit: count + 1, offset: (page - 1) * count }),
    env().DB.prepare("SELECT status, COUNT(*) AS count FROM orders GROUP BY status").all<{ status: OrderStatus; count: number }>(),
  ]);
  const url = (state?: OrderStatus, number = 1) => "/admin/orders?" + new URLSearchParams({
    ...(state ? { status: state } : {}), ...(query ? { q: query } : {}), ...(number > 1 ? { page: String(number) } : {}),
  }).toString();
  return <>
    <div className="admin-heading"><h1>注文</h1>
      <form action="/admin/orders" className="search-form">
        {status && <input type="hidden" name="status" value={status} />}
        <input type="search" name="q" defaultValue={query} placeholder="番号、お名前、商品でさがす" aria-label="注文をさがす" />
        <button className="button outline">検索</button>
      </form>
    </div>
    <nav className="status-tabs" aria-label="注文の状態"><Link className={`pill ${status ? "white" : "dark"}`} href={url()}>
      すべて {counts.results.reduce((sum, row) => sum + row.count, 0)}
    </Link>{(["ready", "shipped", "delivered", "pending", "expired"] as const).map(state => <Link
      key={state} className={`pill ${status === state ? "dark" : "white"}`} href={url(state)}>
      {statuses[state]} {counts.results.find(row => row.status === state)?.count ?? 0}
    </Link>)}</nav>
    <form action={applyOrderStatus} className="admin-panel">
      <div className="section-heading table-actions"><b>注文を選ぶと、まとめて処理できます</b>
        <div><button className="button subtle" name="status" value="shipped">発送済みにする</button>
          <button className="button outline" name="status" value="delivered">お届け済みにする</button>
          <button className="button outline" name="status" value="labels">送り状を印刷</button></div>
      </div>
      <OrderTable orders={rows.slice(0, count)} detailed />
    </form>
    {(page > 1 || rows.length > count) && <nav className="status-tabs pagination" aria-label="ページ">
      {page > 1 && <Link className="button white" href={url(status, page - 1)}>前へ</Link>}
      {rows.length > count && <Link className="button white" href={url(status, page + 1)}>次へ</Link>}
    </nav>}
  </>;
}
