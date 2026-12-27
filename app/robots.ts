import type { MetadataRoute } from "next";
import { env } from "@/lib/db";

export const dynamic = "force-dynamic";

export default function robots(): MetadataRoute.Robots {
  const acceptingPayments = env().STRIPE_SECRET_KEY?.startsWith("sk_live_");
  return { rules: { userAgent: "*", disallow: acceptingPayments ? ["/admin", "/api", "/checkout"] : "/" } };
}
