import { AdminNav } from "@/app/components/admin-nav";
import { requireAdmin } from "@/lib/admin";
import { env } from "@/lib/db";

export const dynamic = "force-dynamic";
export const metadata = { title: "管理画面", robots: { index: false, follow: false } };

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  await requireAdmin();
  const db = env().DB;
  const [ready, questions] = await Promise.all([
    db.prepare("SELECT COUNT(*) FROM orders WHERE status = 'ready'").first<number>("COUNT(*)"),
    db.prepare("SELECT COUNT(*) FROM consultations WHERE resolved = 0").first<number>("COUNT(*)"),
  ]);
  return <div className="admin-shell"><AdminNav ready={ready ?? 0} questions={questions ?? 0} /><main className="admin-main">{children}</main></div>;
}
