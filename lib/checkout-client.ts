import type { CartLine } from "./model";

const attemptKey = "kedamaru-checkout";

type Attempt = { id: string; fingerprint: string; url?: string };
type CheckoutData = { items: CartLine[]; gift: boolean; total: number } & Record<string, unknown>;
type CheckoutResult = { url: string } | { message: string };

function readAttempt(): Attempt | null {
  try {
    const value = JSON.parse(window.sessionStorage.getItem(attemptKey) ?? "null");
    if (typeof value?.id !== "string" || typeof value.fingerprint !== "string") return null;
    return value;
  } catch {
    return null;
  }
}

function saveAttempt(attempt: Attempt | null) {
  try {
    if (attempt) window.sessionStorage.setItem(attemptKey, JSON.stringify(attempt));
    else window.sessionStorage.removeItem(attemptKey);
  } catch {
    // Checkout can still continue if the browser restricts storage.
  }
}

function isStripe(url: URL) {
  return url.origin === "https://checkout.stripe.com";
}

export function resumeCheckoutUrl(): string | null {
  try {
    const url = readAttempt()?.url;
    return url && isStripe(new URL(url)) ? url : null;
  } catch {
    return null;
  }
}

export async function submitCheckout(data: CheckoutData): Promise<CheckoutResult> {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(JSON.stringify(data)));
  const fingerprint = Array.from(new Uint8Array(digest))
    .map(byte => byte.toString(16).padStart(2, "0")).join("");
  const previous = readAttempt();
  const id = previous?.fingerprint === fingerprint ? previous.id : crypto.randomUUID();
  saveAttempt({ id, fingerprint });

  const response = await fetch("/api/checkout", {
    method: "POST", headers: { "content-type": "application/json" },
    body: JSON.stringify({ ...data, id }),
  });
  const result = await response.json() as { url?: string; message?: string } | null;
  if (!response.ok || !result?.url) {
    if (response.status === 410 || response.status === 503) saveAttempt(null);
    return { message: result?.message || "決済画面を開けませんでした。" };
  }

  const url = new URL(result.url);
  if (isStripe(url)) {
    saveAttempt({ id, fingerprint, url: result.url });
  } else if (url.origin !== window.location.origin || url.pathname !== "/checkout/success") {
    return { message: "決済画面を開けませんでした。" };
  }
  return { url: result.url };
}

export function navigateToCheckout(url: string) {
  window.location.assign(url);
}
