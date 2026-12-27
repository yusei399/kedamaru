import { getCloudflareContext } from "@opennextjs/cloudflare";
import type { Order, OrderLine, Product } from "./model";

type Bindings = {
  DB: D1Database; MEDIA?: R2Bucket; DEMO_MODE?: string; ADMIN_PASSWORD?: string;
  STRIPE_SECRET_KEY?: string; STRIPE_WEBHOOK_SECRET?: string; SITE_ORIGIN?: string;
  VIDEO_BASE_URL?: string; SUPPORT_EMAIL?: string;
};

export function env() {
  return getCloudflareContext().env as unknown as Bindings;
}

type ProductRow = Omit<Product, "photos" | "colors" | "recipe"> & {
  photos: string; colors: string; recipe: string;
};
export function parseProduct(row: ProductRow): Product {
  return { ...row, photos: JSON.parse(row.photos), colors: JSON.parse(row.colors), recipe: JSON.parse(row.recipe) };
}
export async function products(publicOnly = true) {
  const { results } = await env().DB.prepare(
    "SELECT * FROM products " + (publicOnly ? "WHERE visible = 1 " : "") + "ORDER BY position, name",
  ).all<ProductRow>();
  return results.map(parseProduct);
}

export async function orderById(id: string) {
  return env().DB.prepare("SELECT * FROM orders WHERE id = ?").bind(id).first<Order>();
}

export async function orderLines(id: string) {
  return (await env().DB.prepare("SELECT * FROM order_lines WHERE order_id = ? ORDER BY id").bind(id).all<OrderLine>()).results;
}
