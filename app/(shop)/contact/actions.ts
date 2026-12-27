"use server";

import { redirect } from "next/navigation";
import { limit } from "@/lib/admin";
import { env } from "@/lib/db";
import { storeImage } from "@/lib/media";

export async function sendConsultation(form: FormData) {
  const email = String(form.get("email") ?? "").trim();
  const message = String(form.get("message") ?? "").trim();
  if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || !message || message.length > 1500) redirect("/contact?error=input");
  if (!(await limit("contact", 5, 3600))) redirect("/contact?error=limit");

  const file = form.get("photo");
  let photo: string | null = null;
  if (file instanceof File && file.size) {
    try { photo = await storeImage("consultation", file); }
    catch { redirect("/contact?error=photo"); }
  }
  await env().DB.prepare("INSERT INTO consultations (id,created_at,email,message,photo) VALUES (?,?,?,?,?)")
    .bind(crypto.randomUUID(), new Date().toISOString(), email, message, photo).run();
  redirect("/contact?sent=1");
}
