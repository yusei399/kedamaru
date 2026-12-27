"use client";

import { Play } from "lucide-react";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { Art } from "./art";

const chapters = [
  ["毛糸の持ち方", 4, 0, "糸の持ち方と、かぎ針を動かすときの手の位置を確かめます。"],
  ["わの作り目", 6, 1, "糸を輪にして、最初の目を作ります。"],
  ["こま編みと増し目", 18, 24, "増し目をしながら、こま編みで丸く編みます。段数はキットの編み図に合わせましょう。"],
  ["減らし目で形を整える", 16, 18, "目を減らしながら編み地をすぼめて、パーツの形を整えます。"],
  ["小さなパーツを編む", 14, 8, "手足や耳に使う小さなパーツを編みます。左右の段数をそろえましょう。"],
  ["わたを詰めてつなぐ", 12, 0, "形を確かめながら、わたを少しずつ詰めてつなぎます。"],
  ["顔と小物を仕上げる", 10, 0, "それぞれの編み図に合わせて、表情をつけたり、小物を取り付けたりします。"],
] as const;

export function Lessons({ videoBase }: { videoBase: string }) {
  const [index, setIndex] = useState(2);
  const [counts, setCounts] = useState<Record<number, number>>({});
  const [completed, setCompleted] = useState<number[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [speed, setSpeed] = useState(1);
  const [mirror, setMirror] = useState(false);
  const [showVideo, setShowVideo] = useState(false);
  const video = useRef<HTMLVideoElement>(null);
  const [name, , total, description] = chapters[index];
  const count = counts[index] ?? 0;

  useEffect(() => {
    try {
      const stored = JSON.parse(localStorage.getItem("kedamaru-lessons") || "null");
      if (stored && Array.isArray(stored.completed)) { setCompleted(stored.completed); setCounts(stored.counts ?? {}); }
    } catch { /* The counter can still be used without browser storage. */ }
    setLoaded(true);
  }, []);
  useEffect(() => {
    if (loaded) {
      try { localStorage.setItem("kedamaru-lessons", JSON.stringify({ completed, counts })); }
      catch { /* Keep changes in memory when storage is unavailable. */ }
    }
  }, [loaded, completed, counts]);

  useEffect(() => {
    if (video.current) video.current.playbackRate = speed;
  }, [speed, showVideo, index]);

  return <div className="lesson-grid">
    <div>
      <h1>編みぐるみの基本</h1>
      <div className="lesson-screen tone-yellow">
        {showVideo && videoBase ? <video key={index} autoPlay ref={video} controls playsInline className={mirror ? "mirrored-video" : ""}
          src={`${videoBase}/basics-${index + 1}.mp4`} aria-label={name} /> : <>
          <Art src="/art/lesson.webp" className={mirror ? "mirrored-video" : ""} alt="かぎ針で毛糸を編むところ" priority />
          <button className="button primary play-button" aria-label="動画を再生" onClick={() => setShowVideo(true)}><Play fill="currentColor" size={23} /></button>
        </>}
      </div>
      {showVideo && !videoBase && <p className="notice" role="status">編み方動画は準備中です。</p>}
      <div className="lesson-controls"><div className="segmented">{[[0.75, "ゆっくり"], [1, "ふつう"], [1.25, "はやめ"]].map(([value, label]) =>
        <button type="button" key={value} aria-pressed={speed === value} onClick={() => setSpeed(Number(value))}>{label}</button>)}</div>
        <label><input type="checkbox" checked={mirror} onChange={event => setMirror(event.target.checked)} />左利き用に反転する</label></div>
      <section className="lesson-copy"><h2>{name}</h2><p>{description}</p></section>
      {total > 0 && <div className="counter tone-blue"><div><h3>段数カウンター</h3><p>1段編めたら、まるいボタンをひと押し。</p></div>
        <div className="counter-actions">
          <button className="button white" type="button" disabled={count === 0} aria-label="段数を減らす"
            onClick={() => setCounts({ ...counts, [index]: count - 1 })}>−</button>
          <output><b>{count}</b> / {total}段</output>
          <button className="button primary" type="button" disabled={count === total} aria-label="1段編めた"
            onClick={() => setCounts({ ...counts, [index]: count + 1 })}><span className="desktop-only">＋</span><span className="mobile-only">1段編めた</span></button>
        </div>
      </div>}
    </div>
    <aside className="lesson-aside">
      <div className="lesson-progress"><Art src="/art/step-stitch.webp" /><div><b>{chapters.length}つのうち{completed.length}つ編めました</b><progress value={completed.length} max={chapters.length} /></div></div>
      <div className="chapter-list">{chapters.map(([label, minutes], item) => <div key={label} className={index === item ? "active" : ""}>
        <input type="checkbox" aria-label={`${label}を完了`} checked={completed.includes(item)} onChange={event =>
          setCompleted(list => event.target.checked ? [...list, item] : list.filter(value => value !== item))} />
        <button type="button" aria-current={index === item ? "step" : undefined} onClick={() => { setIndex(item); setShowVideo(false); }}>
          <b>{label}</b><small>{minutes}分</small></button>
      </div>)}</div>
      <section className="lesson-help tone-pink"><h3>手が止まってしまったら</h3><p>編みかけの写真を送ってください。どこを直せばいいか、お返事します。</p>
        <Link className="button white" href="/contact">写真を送って相談する</Link></section>
    </aside>
  </div>;
}
