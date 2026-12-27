import { updateYarn } from "@/app/admin/actions";
import { YarnBall } from "@/app/components/art";
import { requireAdmin } from "@/lib/admin";
import { env } from "@/lib/db";
import type { Yarn } from "@/lib/model";

export default async function YarnPage() {
  await requireAdmin();
  const { results } = await env().DB.prepare("SELECT * FROM yarn ORDER BY rowid").all<Yarn>();
  return <>
    <div className="admin-heading"><h1>毛糸の在庫</h1></div>
    <section className="admin-panel">
      {results.map(yarn => <form className="yarn-row" key={yarn.name} action={updateYarn}>
        <input type="hidden" name="name" value={yarn.name} /><input type="hidden" name="color" value={yarn.color} />
        <YarnBall color={yarn.color} /><b>{yarn.name}</b><label><input type="number" min={0} max={100000} required name="stock"
          defaultValue={yarn.stock} aria-label={`${yarn.name}の在庫数`} /> 玉</label><button className="button outline">保存</button>
      </form>)}
    </section>
    <section className="admin-panel"><h2>毛糸を登録する</h2><form className="fields three" action={updateYarn}>
      <label>色の名前<input name="name" required maxLength={50} /></label><label>色<input type="color" name="color" defaultValue="#c89458" /></label>
      <label>在庫（玉）<input type="number" name="stock" min={0} max={100000} required /></label><button className="button primary">登録する</button>
    </form></section>
  </>;
}
