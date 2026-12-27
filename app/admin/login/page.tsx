import { redirect } from "next/navigation";
import { Logo } from "@/app/components/art";
import { adminPassword, signedIn } from "@/lib/admin";
import { env } from "@/lib/db";
import { login } from "../actions";

export const dynamic = "force-dynamic";
export const metadata = { title: "管理画面ログイン", robots: { index: false, follow: false } };

export default async function Login({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  if (await signedIn()) redirect("/admin");
  const { error } = await searchParams;
  return <main className="login-page"><div className="admin-panel login-panel"><Logo /><h1>管理画面</h1>
    {error && <p className="error" role="alert">ログインできませんでした。パスワードを確認するか、時間をおいてお試しください。</p>}
    {adminPassword() ? <form action={login} className="fields">
      <label>パスワード<input name="password" type="password" autoComplete="current-password" maxLength={512} required /></label>
      <button className="button primary">ログイン</button>
      {env().DEMO_MODE === "true" && !env().ADMIN_PASSWORD && <small>デモ用パスワード kedamaru-demo</small>}
    </form> : <p>管理画面のログイン設定が必要です。</p>}
  </div></main>;
}
