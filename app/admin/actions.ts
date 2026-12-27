"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { requireAdmin, signIn, signOut } from "@/lib/admin";
import { env, products } from "@/lib/db";
import { backgrounds, categories } from "@/lib/model";

export async function login(data: FormData) {
  const password = String(data.get("password") || "");
  if (!(await signIn(password.slice(0, 512)))) redirect("/admin/login?error=1");
  redirect("/admin");
}
export async function logout() {
  await signOut();
  redirect("/admin/login");
}
export async function applyOrderStatus(data: FormData) {
  await requireAdmin();
  const ids = [...new Set(data.getAll("order").filter((id): id is string =>
    typeof id === "string" && /^[a-zA-Z0-9-]{4,40}$/.test(id)))].slice(0, 50);
  const action = data.get("status");
  if (action === "labels") {
    const labels = new URLSearchParams(ids.map(id => ["order", id]));
    redirect("/admin/orders/labels?" + labels.toString());
  }
  if (!ids.length || (action !== "shipped" && action !== "delivered")) return;
  const previous = action === "shipped" ? "ready" : "shipped";
  const column = action === "shipped" ? "shipped_at" : "delivered_at";
  const db = env().DB;
  const now = new Date().toISOString();
  await db.batch(ids.map(id => db.prepare(`UPDATE orders SET status = ?, ${column} = ? WHERE id = ? AND status = ? AND paid_at IS NOT NULL`)
    .bind(action, now, id, previous)));
  revalidatePath("/admin");
  revalidatePath("/admin/orders");
  for (const id of ids) revalidatePath(`/admin/orders/${id}`);
}
export async function savePacking(id: string, data: FormData) {
  await requireAdmin();
  const ids = data.getAll("packed").map(Number).filter(Number.isSafeInteger);
  const db = env().DB;
  const memo = String(data.get("memo") ?? "").slice(0, 3000);
  await db.batch([
    db.prepare("UPDATE order_lines SET packed = 0 WHERE order_id = ?").bind(id),
    ...ids.slice(0, 20).map(line => db.prepare("UPDATE order_lines SET packed = 1 WHERE id = ? AND order_id = ?").bind(line, id)),
    db.prepare("UPDATE orders SET gift_packed = ?, memo = ? WHERE id = ?").bind(Number(data.has("gift_packed")), memo, id),
  ]);
  revalidatePath(`/admin/orders/${id}`);
}
export async function toggleProduct(id: string, data: FormData) {
  await requireAdmin();
  await env().DB.prepare("UPDATE products SET visible = ? WHERE id = ?").bind(Number(data.get("visible") === "1"), id).run();
  revalidatePath("/admin/products");
  revalidatePath("/kits");
  revalidatePath("/");
}
export async function saveProduct(id: string | null, data: FormData) {
  await requireAdmin();
  const formText = (key: string) => String(data.get(key) ?? "").trim();
  const name = formText("name").slice(0, 80);
  const description = formText("description").slice(0, 1200);
  const level = Number(formText("level"));
  const category = formText("category");
  const background = formText("background");
  const price = Number(formText("price"));
  const stock = Number(formText("stock"));
  const initialStock = Number(formText("initialStock"));
  const hours = Number(formText("hours"));
  const colors = [...new Set(formText("colors").split(/[、,]/).map(name => name.trim()).filter(Boolean))].slice(0, 8);
  const recipe = formText("recipe").split("\n").filter(line => line.trim()).map(line => {
    const [name, qty] = line.split(/[、,]/);
    return [name.trim(), Number(qty)] as const;
  });
  const fail = (reason: string) => redirect(`/admin/products/${id ?? "new"}?error=${reason}`);
  const current = id ? (await products(false)).find(product => product.id === id) : undefined;
  if (id && !current) fail("input");
  if (!name || !description || ![1, 2, 3].includes(level) ||
      (!categories.includes(category) && category !== current?.category) ||
      !Object.hasOwn(backgrounds, background) || !colors.length || colors.some(color => color.length > 24) ||
      !Number.isInteger(price) || price < 50 || price > 1000000 ||
      !Number.isInteger(stock) || stock < 0 || stock > 100000 || !Number.isInteger(initialStock) || initialStock < 0 ||
      !Number.isInteger(hours) || hours < 1 || hours > 999 ||
      recipe.some(([name, quantity]) => !name || !Number.isInteger(quantity) || quantity < 1 || quantity > 99)) fail("input");

  const kept = data.getAll("photo").filter((url): url is string =>
    typeof url === "string" && (Boolean(current?.photos.includes(url)) || /^\/api\/media\/product\/[a-f0-9-]{36}$/.test(url)));
  const photos = [...new Set(kept)].slice(0, 5);
  const visible = data.has("visible") ? 1 : 0;
  const db = env().DB;
  const target = id ?? crypto.randomUUID().slice(0, 12);
  const fields = [name, description, level, category, price, hours, visible, background,
    JSON.stringify(photos), JSON.stringify(colors), JSON.stringify(recipe)];
  if (id) {
    const result = stock === initialStock
      ? await db.prepare(`UPDATE products SET name=?, description=?, level=?, category=?, price=?, hours=?,
          visible=?, background=?, photos=?, colors=?, recipe=? WHERE id=?`).bind(...fields, id).run()
      : await db.prepare(`UPDATE products SET name=?, description=?, level=?, category=?, price=?, hours=?,
          visible=?, background=?, photos=?, colors=?, recipe=?, stock=? WHERE id=? AND stock=?`).bind(...fields, stock, id, initialStock).run();
    if (!result.meta.changes) fail("stock");
  } else {
    await db.prepare(`INSERT INTO products (name,description,level,category,price,hours,visible,background,photos,colors,recipe,stock,id)
      VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)`).bind(...fields, stock, target).run();
  }
  revalidatePath("/");
  revalidatePath("/kits");
  revalidatePath(`/kits/${target}`);
  redirect("/admin/products?saved=1");
}
export async function updateYarn(data: FormData) {
  await requireAdmin();
  const stock = Number(data.get("stock"));
  const name = String(data.get("name") ?? "").trim().slice(0, 50);
  const color = String(data.get("color") ?? "");
  if (!name || !Number.isInteger(stock) || stock < 0 || stock > 100000 || !/^#[a-f0-9]{6}$/i.test(color)) return;
  await env().DB.prepare(`INSERT INTO yarn (name,color,stock) VALUES (?,?,?)
    ON CONFLICT(name) DO UPDATE SET color=excluded.color, stock=excluded.stock`).bind(name, color, stock).run();
  revalidatePath("/admin/yarn");
  revalidatePath("/admin");
}
export async function resolveConsultation(id: string, data: FormData) {
  await requireAdmin();
  await env().DB.prepare("UPDATE consultations SET resolved = ? WHERE id = ?").bind(Number(data.get("resolved") === "1"), id).run();
  revalidatePath("/admin/consultations");
  revalidatePath("/admin");
}
