import { signedIn } from "@/lib/admin";
import { actionOrigin } from "@/lib/origin";
import { storeImage } from "@/lib/media";

export async function POST(request: Request) {
  if (!actionOrigin(request) || !(await signedIn())) return new Response(null, { status: 403 });
  if (Number(request.headers.get("content-length")) > 3_200_000) {
    return Response.json({ message: "画像は1枚につき3MBまでです。" }, { status: 413 });
  }
  try {
    const file = (await request.formData()).get("photo");
    if (!(file instanceof File) || !file.size) throw new Error("画像を選んでください。");
    return Response.json({ url: await storeImage("product", file) });
  } catch (error) {
    return Response.json({ message: error instanceof Error ? error.message : "写真を追加できませんでした。" }, { status: 400 });
  }
}
