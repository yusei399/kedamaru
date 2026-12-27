import Link from "next/link";
import { notFound } from "next/navigation";
import { ProductEditor } from "@/app/components/product-editor";
import { requireAdmin } from "@/lib/admin";
import { products } from "@/lib/db";

export default async function ProductEdit({ params, searchParams }: {
  params: Promise<{ id: string }>; searchParams: Promise<{ error?: string }>;
}) {
  await requireAdmin();
  const [{ id }, { error }] = await Promise.all([params, searchParams]);
  const current = id === "new" ? undefined : (await products(false)).find(product => product.id === id);
  if (id !== "new" && !current) notFound();
  return <><Link className="back-link" href="/admin/products">← 商品にもどる</Link><ProductEditor product={current} error={error} /></>;
}
