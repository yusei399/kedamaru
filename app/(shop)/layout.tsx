import Link from "next/link";
import { CartProvider } from "@/app/components/cart-state";
import { Header } from "@/app/components/shop-header";

export default function ShopLayout({ children }: { children: React.ReactNode }) {
  return <CartProvider>
    <div className="shop-layout">
      <Header />
      <main className="shop-main">{children}</main>
      <footer className="shop-footer">
        <div className="frame footer-row">
          <div><Link href="/" className="wordmark">kedamaru</Link><p>編みぐるみキットのお店</p></div>
          <nav aria-label="お店のご案内">
            <Link href="/contact">お問い合わせ</Link><Link href="/info/shipping">送料とお届け</Link>
            <Link href="/info/returns">返品と交換</Link><Link href="/info/legal">特定商取引法に基づく表記</Link>
            <Link href="/info/privacy">プライバシーポリシー</Link>
          </nav>
        </div>
      </footer>
    </div>
  </CartProvider>;
}
