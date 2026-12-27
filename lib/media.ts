import { env } from "./db";

type Scope = "product" | "consultation";
const chunkSize = 128 * 1024;

export async function storeImage(scope: Scope, file: File) {
  if (file.size > 3 * 1024 * 1024) throw new Error("画像は1枚につき3MBまでです。");
  const bytes = new Uint8Array(await file.arrayBuffer());
  const text = (start: number, end: number) => String.fromCharCode(...bytes.slice(start, end));
  const type = bytes[0] === 255 && bytes[1] === 216 && bytes[2] === 255 ? "image/jpeg"
    : bytes[0] === 137 && text(1, 8) === "PNG\r\n\x1a\n" ? "image/png"
    : text(0, 4) === "RIFF" && text(8, 12) === "WEBP" ? "image/webp" : "";
  if (!type) throw new Error("JPEG・PNG・WebPの画像を選んでください。");
  const id = crypto.randomUUID();
  const path = `${scope}/${id}`;
  const { DB, MEDIA } = env();
  if (MEDIA) {
    await MEDIA.put(path, bytes, { httpMetadata: { contentType: type } });
  } else {
    const writes = [DB.prepare("INSERT INTO media_files (path, content_type, size) VALUES (?, ?, ?)").bind(path, type, bytes.length)];
    for (let offset = 0; offset < bytes.length; offset += chunkSize) {
      writes.push(DB.prepare("INSERT INTO media_chunks (path, position, bytes) VALUES (?, ?, ?)")
        .bind(path, offset, bytes.slice(offset, offset + chunkSize).buffer));
    }
    await DB.batch(writes);
  }
  return `/api/media/${path}`;
}

export async function readImage(scope: Scope, id: string) {
  const path = `${scope}/${id}`;
  const { DB, MEDIA } = env();
  if (MEDIA) {
    const object = await MEDIA.get(path);
    if (object) return { body: object.body as ReadableStream, type: object.httpMetadata?.contentType };
  }
  const [files, chunks] = await DB.batch([
    DB.prepare("SELECT content_type, size FROM media_files WHERE path = ?").bind(path),
    DB.prepare("SELECT position, bytes FROM media_chunks WHERE path = ? ORDER BY position").bind(path),
  ]);
  const file = files.results[0] as { content_type: string; size: number } | undefined;
  if (!file) return null;
  const stored = chunks.results as { position: number; bytes: number[] }[];
  const bytes = new Uint8Array(file.size);
  for (const chunk of stored) bytes.set(chunk.bytes, chunk.position);
  return { body: bytes, type: file.content_type };
}
