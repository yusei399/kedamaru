import type { Metadata } from "next";
import "@fontsource-variable/fredoka";
import "@fontsource/zen-maru-gothic/500.css";
import "@fontsource/zen-maru-gothic/700.css";
import "@fontsource/zen-maru-gothic/900.css";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: "kedamaru | 編みぐるみキットのお店", template: "%s | kedamaru" },
  description: "毛糸も、かぎ針も、編み方も。ひと箱でそろう編みぐるみキットのお店。",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="ja"><body>{children}</body></html>;
}
