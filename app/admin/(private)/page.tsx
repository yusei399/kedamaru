import Link from "next/link";
import { OrderTable, YarnList } from "@/app/components/admin-ui";
import { requireAdmin } from "@/lib/admin";
import { recentOrders } from "@/lib/admin-orders";
import { env } from "@/lib/db";
import { yen, type Yarn } from "@/lib/model";

export default async function Dashboard() {
  await requireAdmin();
  const db = env().DB;
  const [orders, yarnResult, ready, questions, revenue] = await Promise.all([
    recentOrders({ limit: 4 }),
    db.prepare("SELECT * FROM yarn ORDER BY rowid").all<Yarn>(),
    db.prepare("SELECT COUNT(*) AS count FROM orders WHERE status='ready'").first<number>("count"),
    db.prepare("SELECT COUNT(*) AS count FROM consultations WHERE resolved=0").first<number>("count"),
    db.prepare(`SELECT date(paid_at, '+9 hours') AS day, SUM(total) AS amount FROM orders
      WHERE paid_at IS NOT NULL AND date(paid_at, '+9 hours') >= date('now', '+9 hours', '-6 days') GROUP BY day`)
      .all<{ day: string; amount: number }>(),
  ]);
  const dayKey = new Intl.DateTimeFormat("sv-SE", { timeZone: "Asia/Tokyo", year: "numeric", month: "2-digit", day: "2-digit" });
  const dayCaption = new Intl.DateTimeFormat("ja-JP", { timeZone: "Asia/Tokyo", day: "numeric", weekday: "short" });
  const days = Array.from({ length: 7 }, (_, index) => {
    const date = new Date(Date.now() - (6 - index) * 86400000);
    return { text: dayCaption.format(date), sales: revenue.results.find(row => row.day === dayKey.format(date))?.amount ?? 0 };
  });
  const peak = Math.max(1, ...days.map(day => day.sales));
  const tiles = [
    ["発送待ちの注文", ready ?? 0, "berry", "/admin/orders?status=ready"],
    ["編み方の相談", questions ?? 0, "blue", "/admin/consultations"],
    ["残りわずかな毛糸", yarnResult.results.filter(item => item.stock <= 10).length, "yellow", "/admin/yarn"],
  ] as const;
  return <>
    <div className="admin-heading"><h1>おはようございます</h1><time>{new Intl.DateTimeFormat("ja-JP", { timeZone: "Asia/Tokyo", month: "long", day: "numeric", weekday: "short" }).format(new Date())}</time></div>
    <div className="admin-tiles">{tiles.map(([title, count, tone, url]) =>
      <Link key={title} className={`admin-tile tone-${tone}`} href={url}><b>{title}</b><strong>{count}</strong></Link>)}</div>
    <div className="dashboard-grid">
      <section className="admin-panel"><div className="section-heading"><h2>この7日間の売上</h2><strong>{yen(days.reduce((sum, day) => sum + day.sales, 0))}</strong></div>
        <div className="sales-chart">{days.map(day => <div key={day.text}>
          <div className="sales-plot"><div className="sales-bar" style={{ height: `calc(${day.sales / peak * 80}% + 3px)` }}><span>{yen(day.sales)}</span></div></div>
          <small>{day.text}</small>
        </div>)}</div>
      </section>
      <section className="admin-panel"><div className="section-heading"><h2>毛糸の在庫</h2></div><YarnList yarn={yarnResult.results.slice(0, 6)} /></section>
    </div>
    <section className="admin-panel"><div className="section-heading"><h2>新しい注文</h2>
      <Link className="text-link" href="/admin/orders">すべての注文</Link></div><OrderTable orders={orders} /></section>
  </>;
}
