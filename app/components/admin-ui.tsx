import Link from "next/link";
import { Art, YarnBall } from "./art";
import { dateTime, orderNumber, statuses, yen, type Order, type OrderStatus, type Yarn } from "@/lib/model";

export type OrderRow = Order & { item_name?: string; item_photo?: string; item_count: number };
export function Status({ status }: { status: OrderStatus }) {
  return <span className={`status status-${status}`}>{statuses[status]}</span>;
}

export function YarnList({ yarn }: { yarn: Yarn[] }) {
  return <div className="yarn-grid">{yarn.map(item => <div key={item.name}>
    <YarnBall color={item.color} /><b>{item.name}</b><span className={item.stock <= 10 ? "status tone-yellow" : ""}>{item.stock}玉</span>
  </div>)}</div>;
}

export function OrderTable({ orders, detailed = false }: { orders: OrderRow[]; detailed?: boolean }) {
  return <div className="table-scroll"><table>
    <thead><tr>{detailed && <th>選択</th>}<th>注文</th>{detailed && <th>日時</th>}<th>お客さま</th><th>内容</th><th>金額</th><th>状態</th></tr></thead>
    <tbody>{orders.map(order => <tr key={order.id}>
      {detailed && <td><input type="checkbox" name="order" value={order.id} aria-label={`注文 ${orderNumber(order.id)} を選択`} /></td>}
      <td><Link className="text-link" href={`/admin/orders/${order.id}`}>{orderNumber(order.id)}</Link></td>
      {detailed && <td>{dateTime(order.placed_at)}</td>}
      <td>{order.name}</td><td><div className="order-row-item">{detailed && <Art src={order.item_photo} />}
        <span>{order.item_name ?? "キット"}{order.item_count > 1 ? ` ほか${order.item_count - 1}点` : ""}{order.gift > 0 && <small className="status tone-yellow">ギフト</small>}</span>
      </div></td><td>{yen(order.total)}</td><td><Status status={order.status} /></td>
    </tr>)}</tbody>
  </table>{!orders.length && <p className="empty-text">該当する注文はありません。</p>}</div>;
}
