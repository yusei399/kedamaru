import { resolveConsultation } from "@/app/admin/actions";
import { Art } from "@/app/components/art";
import { requireAdmin } from "@/lib/admin";
import { env } from "@/lib/db";
import { dateTime, type Consultation } from "@/lib/model";

export default async function Consultations() {
  await requireAdmin();
  const { results } = await env().DB.prepare("SELECT * FROM consultations ORDER BY resolved, created_at DESC LIMIT 100").all<Consultation>();
  return <><div className="admin-heading"><h1>編み方の相談</h1></div>
    {!results.length && <div className="admin-panel">相談はまだ届いていません。</div>}
    {results.map(item => <article key={item.id} className="admin-panel consultation-card">
      <div className="section-heading"><h2>{item.email}</h2><time>{dateTime(item.created_at)}</time></div>
      <p>{item.message}</p>{item.photo && <a href={item.photo} target="_blank" rel="noreferrer"><Art src={item.photo} alt="相談の写真" /></a>}
      <div className="consultation-actions"><a className="button outline" href={`mailto:${item.email}?subject=${encodeURIComponent("kedamaru 編み方のご相談")}`}>メールで返信する</a>
        <form action={resolveConsultation.bind(null, item.id)}><button name="resolved" value={item.resolved ? "0" : "1"} className="button subtle">
          {item.resolved ? "未対応に戻す" : "対応済みにする"}
        </button></form></div>
    </article>)}
  </>;
}
