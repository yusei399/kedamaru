import { signedIn } from "@/lib/admin";
import { readImage } from "@/lib/media";

export async function GET(_request: Request, context: RouteContext<"/api/media/[scope]/[id]">) {
  const { scope, id } = await context.params;
  if ((scope !== "product" && scope !== "consultation") || !/^[a-f0-9-]{36}$/.test(id) ||
      (scope === "consultation" && !(await signedIn()))) return new Response(null, { status: 404 });
  const object = await readImage(scope, id);
  if (!object) return new Response(null, { status: 404 });
  return new Response(object.body, { headers: {
    "content-type": object.type ?? "application/octet-stream",
    "x-content-type-options": "nosniff",
    "cache-control": scope === "product" ? "public, max-age=86400" : "private, no-store",
  } });
}
