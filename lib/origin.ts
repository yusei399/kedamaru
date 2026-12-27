import { env } from "./db";

export function actionOrigin(request: Request) {
  const bindings = env();
  const origin = request.headers.get("origin");
  if (!origin) return null;
  if (bindings.SITE_ORIGIN) return new URL(bindings.SITE_ORIGIN).origin === origin ? origin : null;
  if (bindings.DEMO_MODE !== "true") return null;
  try {
    const url = new URL(origin);
    const loopback = ["localhost", "127.0.0.1", "[::1]"].includes(url.hostname);
    return loopback && url.host === request.headers.get("host") ? url.origin : null;
  } catch {
    return null;
  }
}
