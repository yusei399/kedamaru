import Link from "next/link";
import { sendConsultation } from "./actions";
import { env } from "@/lib/db";

export const dynamic = "force-dynamic";
export const metadata = { title: "お問い合わせ" };

export default async function Contact({ searchParams }: { searchParams: Promise<{ sent?: string; error?: string }> }) {
  const { sent, error } = await searchParams;
  const support = env().SUPPORT_EMAIL;
  return <div className="frame shop-page"><h1>お問い合わせ</h1><section className="panel form-page">
    {sent ? <><h2>お問い合わせを受け付けました</h2><p>入力いただいたメールアドレスにお返事します。</p>
      <Link className="button white" href="/lessons">編み方動画に戻る</Link></> : <>
      <h2>編み方の相談</h2><p>編みかけの写真を添付できます。ご注文についてのご質問もこちらから送れます。</p>
      {support && <p><a className="text-link" href={`mailto:${support}`}>{support}</a></p>}
      {error && <p className="error" role="alert">{error === "limit" ? "送信回数の上限に達しました。時間をおいてお試しください。"
        : error === "photo" ? "JPEG・PNG・WebPの画像（3MBまで）を選んでください。" : "入力内容をご確認ください。"}</p>}
      <form className="fields" action={sendConsultation}>
        <label>メールアドレス<input name="email" type="email" autoComplete="email" required maxLength={254} /></label>
        <label>ご相談内容<textarea name="message" required rows={5} maxLength={1500} /></label>
        <label>写真（任意）<input name="photo" type="file" accept="image/jpeg,image/png,image/webp" /></label>
        <button className="button primary">相談を送る</button>
      </form>
    </>}
  </section></div>;
}
