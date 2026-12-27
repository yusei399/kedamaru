import { requireAdmin } from "@/lib/admin";
import { env } from "@/lib/db";
import { dateTime, yen } from "@/lib/model";

export default async function Customers() {
  await requireAdmin();
  const { results } = await env().DB.prepare(`SELECT latest.name, grouped.* FROM (
      SELECT email, COUNT(*) AS orders, SUM(total) AS amount, MAX(placed_at) AS last
      FROM orders WHERE paid_at IS NOT NULL GROUP BY email
    ) grouped JOIN orders latest ON latest.id = (
      SELECT id FROM orders WHERE email = grouped.email AND paid_at IS NOT NULL ORDER BY placed_at DESC, id DESC LIMIT 1
    ) ORDER BY grouped.last DESC LIMIT 100`).all<{ name: string; email: string; orders: number; amount: number; last: string }>();
  return <><div className="admin-heading"><h1>お客さま</h1></div><section className="admin-panel table-scroll">
    <table><thead><tr><th>お名前</th><th>連絡先</th><th>ご注文</th><th>合計</th><th>最後のご注文</th></tr></thead>
      <tbody>{results.map(customer => <tr key={customer.email}><td>{customer.name}</td><td>{customer.email}</td>
        <td>{customer.orders}回</td><td>{yen(customer.amount)}</td><td>{dateTime(customer.last)}</td></tr>)}</tbody></table>
    {!results.length && <p className="empty-text">支払い済みの注文が入ると、お客さまが表示されます。</p>}
  </section></>;
}
