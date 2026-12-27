export const levels = ["はじめて", "すこしだけ", "だいすき"];
export const categories = ["サンリオ", "ドラゴンボール", "ONE PIECE"];
export const backgrounds = { blue: "#d5e8f3", mint: "#d3ebdd", yellow: "#ffe9a8", pink: "#fbdde2", lavender: "#e6ddf3" };
export const colorSwatches: Record<string, string> = {
  マロン: "#ca955b", ミルク: "#efe9df", そらいろ: "#81aecb", たんぽぽ: "#e3bf55",
  すみれ: "#a28bd0", べに: "#bb405a", グレー: "#8795a9", あいいろ: "#465b7b",
  くろ: "#383543", はだいろ: "#e8b989", ももいろ: "#e99abc",
  だいだい: "#e78c4b", わかば: "#8db96c",
};

export type Product = {
  id: string; name: string; description: string; level: number; category: string;
  price: number; hours: number; stock: number; visible: number; background: string;
  photos: string[]; colors: string[]; recipe: [string, number][]; position: number;
};
export type CartLine = { id: string; color: string; quantity: number };
export type BasketLine = CartLine & { product: Product };
export type OrderStatus = "pending" | "ready" | "shipped" | "delivered" | "expired";
export const statuses: Record<OrderStatus, string> = {
  pending: "決済待ち", ready: "発送待ち", shipped: "発送済み", delivered: "お届け済み", expired: "決済期限切れ",
};
export type Order = {
  id: string; placed_at: string; status: OrderStatus; name: string; email: string; phone: string;
  postal: string; address: string; gift: number; message: string; shipping: number; total: number;
  stripe_session: string | null; paid_at: string | null; shipped_at: string | null;
  delivered_at: string | null; gift_packed: number; memo: string;
};
export type OrderLine = {
  id: number; order_id: string; product_id: string; name: string; photo: string | null;
  color: string; price: number; quantity: number; packed: number;
};
export type Consultation = { id: string; created_at: string; email: string; message: string; photo: string | null; resolved: number };
export type Yarn = { name: string; color: string; stock: number };

export const yen = (value: number) => "¥" + value.toLocaleString("ja-JP");
export const orderNumber = (id: string) => "#" + id.slice(0, 8).toUpperCase();
export const dateTime = (value: string) => new Intl.DateTimeFormat("ja-JP", {
  timeZone: "Asia/Tokyo", month: "numeric", day: "numeric", hour: "2-digit", minute: "2-digit",
}).format(new Date(value.includes("T") ? value : value.replace(" ", "T") + "Z"));
export { freeShipping, giftPrice, shippingPrice, totals } from "./pricing";

export function shortPhoto(product: Product) {
  return product.photos[0] === "/art/marron-detail.webp" ? "/art/marron.webp" : product.photos[0];
}
