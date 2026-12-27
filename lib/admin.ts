import { createHash, timingSafeEqual } from "node:crypto";
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { env } from "./db";

const sessionCookie = "kedamaru-admin";
const sessionSeconds = 60 * 60 * 12;
const digest = (value: string) => createHash("sha256").update(value).digest();

export function adminPassword() {
  const bindings = env();
  return bindings.ADMIN_PASSWORD || (bindings.DEMO_MODE === "true" ? "kedamaru-demo" : "");
}

export async function limit(action: string, maximum: number, seconds: number) {
  const head = await headers();
  const ip = head.get("cf-connecting-ip") || "local";
  const now = Math.floor(Date.now() / 1000);
  const db = env().DB;
  await db.prepare("DELETE FROM rate_limits WHERE expires <= ?").bind(now).run();
  const result = await db.prepare(`INSERT INTO rate_limits (key,attempts,expires) VALUES (?,1,?)
    ON CONFLICT(key) DO UPDATE SET attempts = attempts + 1 RETURNING attempts`)
    .bind(digest(action + ":" + ip).toString("hex"), now + seconds).first<{ attempts: number }>();
  return (result?.attempts ?? maximum + 1) <= maximum;
}

export async function signIn(password: string) {
  if (!(await limit("login", 10, 900))) return false;
  const expected = adminPassword();
  if (!expected || !timingSafeEqual(digest(password), digest(expected))) return false;
  const token = crypto.randomUUID() + crypto.randomUUID();
  const now = Math.floor(Date.now() / 1000);
  const db = env().DB;
  await db.batch([
    db.prepare("DELETE FROM admin_sessions WHERE expires <= ?").bind(now),
    db.prepare("INSERT INTO admin_sessions VALUES (?,?)").bind(digest(token).toString("hex"), now + sessionSeconds),
  ]);
  (await cookies()).set(sessionCookie, token, {
    httpOnly: true, sameSite: "lax", path: "/", maxAge: sessionSeconds, secure: env().DEMO_MODE !== "true",
  });
  return true;
}

export async function signedIn() {
  const token = (await cookies()).get(sessionCookie)?.value;
  if (!token || token.length !== 72) return false;
  return Boolean(await env().DB.prepare("SELECT token FROM admin_sessions WHERE token = ? AND expires > ?")
    .bind(digest(token).toString("hex"), Math.floor(Date.now() / 1000)).first());
}

export async function requireAdmin() {
  if (!(await signedIn())) redirect("/admin/login");
}

export async function signOut() {
  const jar = await cookies();
  const token = jar.get(sessionCookie)?.value;
  if (token) await env().DB.prepare("DELETE FROM admin_sessions WHERE token = ?").bind(digest(token).toString("hex")).run();
  jar.delete(sessionCookie);
}
