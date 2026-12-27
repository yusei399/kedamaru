"use client";

import { useState } from "react";
import { Art, Difficulty, ProductCard } from "./art";
import { saveProduct } from "@/app/admin/actions";
import { backgrounds, categories, levels, type Product } from "@/lib/model";

const empty: Product = {
  id: "", name: "", description: "", level: 1, category: categories[0], price: 3480, hours: 4,
  stock: 0, visible: 0, background: "blue", photos: [], colors: [], recipe: [], position: 100,
};

export function ProductEditor({ product, error }: { product?: Product; error?: string }) {
  const current = product ?? empty;
  const [preview, setPreview] = useState(current);
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState("");

  async function upload(file?: File) {
    if (!file) return;
    setUploadError("");
    setUploading(true);
    try {
      const form = new FormData();
      form.set("photo", file);
      const response = await fetch("/api/media/upload", { method: "POST", body: form });
      const result = await response.json() as { message?: string; url?: string };
      const url = result.url;
      if (!response.ok || !url) throw new Error(result.message ?? "写真を追加できませんでした。");
      setPreview(value => ({ ...value, photos: [...value.photos, url].slice(0, 5) }));
    } catch (error) {
      setUploadError(error instanceof Error ? error.message : "写真を追加できませんでした。");
    } finally {
      setUploading(false);
    }
  }

  return <form action={saveProduct.bind(null, product?.id ?? null)}>
    <div className="admin-heading"><h1>{product ? `${product.name}を編集` : "新しい子を登録する"}</h1>
      <button className="button primary" disabled={uploading}>保存する</button></div>
    {error && <p role="alert" className="error">{error === "stock" ? "注文により在庫が変わりました。最新の在庫数を確認して保存し直してください。" : "入力内容をご確認ください。毛糸の使用数は「毛糸名, 玉数」の形式で入力してください。"}</p>}
    <div className="admin-detail editor-layout">
      <div className="admin-stack">
        <section className="admin-panel"><h2>この子のこと</h2><div className="fields">
          <label>名前<input name="name" required maxLength={80} value={preview.name} onChange={event => setPreview({ ...preview, name: event.target.value })} /></label>
          <label>紹介文<textarea name="description" rows={3} required maxLength={1200} defaultValue={current.description} /></label>
          <fieldset><legend>むずかしさ</legend><div className="editor-levels">{levels.map((level, index) =>
            <label key={level} className={`pill outline ${index + 1 === preview.level ? "selected" : ""}`}>
              <input type="radio" name="level" value={index + 1} checked={index + 1 === preview.level}
                onChange={() => setPreview({ ...preview, level: index + 1 })} />{level}<Difficulty level={index + 1} />
            </label>)}</div></fieldset>
          <label>シリーズ<select name="category" defaultValue={current.category}>
            {!categories.includes(current.category) && <option>{current.category}</option>}
            {categories.map(category => <option key={category}>{category}</option>)}
          </select></label>
        </div></section>
        <section className="admin-panel"><h2>価格と在庫</h2><div className="fields three">
          <label>キットの価格（円）<input type="number" name="price" min={50} max={1000000} required value={preview.price}
            onChange={event => setPreview({ ...preview, price: Number(event.target.value) })} /></label>
          <label>キットの在庫<input type="number" name="stock" min={0} max={100000} required defaultValue={current.stock} /></label>
          <label>編む時間の目安（時間）<input type="number" name="hours" min={1} max={999} required value={preview.hours}
            onChange={event => setPreview({ ...preview, hours: Number(event.target.value) })} /></label>
          <input type="hidden" name="initialStock" value={current.stock} />
          <label className="full-width">毛糸の色（読点またはカンマで区切る）
            <input name="colors" defaultValue={current.colors.join("、")} required maxLength={200} /></label>
          <label className="full-width">1箱に使う毛糸（1行につき「毛糸名, 玉数」）
            <textarea name="recipe" rows={3} maxLength={600} defaultValue={current.recipe.map(line => line.join(", ")).join("\n")} /></label>
        </div></section>
        <section className="admin-panel"><h2>写真</h2><div className="editor-photos">
          {preview.photos.map((url, index) => <div key={url}><input type="hidden" name="photo" value={url} />
            <Art src={url} alt={`商品写真 ${index + 1}`} />
            <button type="button" className="text-link" onClick={() => setPreview(value =>
              ({ ...value, photos: value.photos.filter(photo => photo !== url) }))}>削除</button>
          </div>)}
          {preview.photos.length < 5 && <label className="upload-tile">{uploading ? "追加中…" : "写真を追加"}
            <input type="file" accept="image/jpeg,image/png,image/webp" disabled={uploading} onChange={event => {
              void upload(event.currentTarget.files?.[0]);
              event.currentTarget.value = "";
            }} /></label>}
        </div>
        {uploadError && <p role="alert" className="error">{uploadError}</p>}</section>
      </div>
      <aside className="admin-panel product-preview"><h2>お店での見え方</h2><ProductCard product={preview} link={false} />
        <fieldset><legend>背景の色</legend><div className="swatches">
          {Object.entries(backgrounds).map(([name, color], index) => <label key={name} style={{ background: color }} title={["水色", "ミント", "黄色", "ピンク", "ラベンダー"][index]}>
            <input type="radio" name="background" value={name} checked={preview.background === name}
              onChange={() => setPreview({ ...preview, background: name })} aria-label={["水色", "ミント", "黄色", "ピンク", "ラベンダー"][index]} />
          </label>)}
        </div></fieldset>
        <label className="visible-check"><input name="visible" type="checkbox" defaultChecked={Boolean(current.visible)} />お店に表示する</label>
      </aside>
    </div>
  </form>;
}
