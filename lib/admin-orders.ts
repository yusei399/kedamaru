import { env } from "./db";
import type { OrderStatus } from "./model";
import type { OrderRow } from "@/app/components/admin-ui";

export async function recentOrders({ status, query, limit = 100, offset = 0 }: {
  status?: OrderStatus; query?: string; limit?: number; offset?: number;
} = {}) {
  const search = query || "";
  const { results } = await env().DB.prepare(`SELECT o.*,
    (SELECT name FROM order_lines WHERE order_id = o.id ORDER BY id LIMIT 1) AS item_name,
    (SELECT photo FROM order_lines WHERE order_id = o.id ORDER BY id LIMIT 1) AS item_photo,
    (SELECT COUNT(*) FROM order_lines WHERE order_id = o.id) AS item_count
    FROM orders o
    WHERE (? IS NULL OR o.status = ?)
      AND (? = '' OR instr(lower(o.id), lower(?)) > 0 OR instr(o.name, ?) > 0
        OR EXISTS (SELECT 1 FROM order_lines WHERE order_id = o.id AND instr(name, ?) > 0))
    ORDER BY placed_at DESC LIMIT ? OFFSET ?`).bind(status ?? null, status ?? null, search, search.replace(/^#/, ""), search, search, limit, offset).all<OrderRow>();
  return results;
}
