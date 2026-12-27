"use client";

import { Menu, Search, ShoppingBasket, X } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { Logo } from "./art";
import { useCart } from "./cart-state";

export function Header() {
  const pathname = usePathname();
  const { items } = useCart();
  const [panel, setPanel] = useState("");
  const count = items.reduce((sum, line) => sum + line.quantity, 0);

  return <header className={`shop-header ${pathname !== "/" ? "scallop" : ""}`}>
    <div className="frame header-row">
      <Logo />
      <nav className="desktop-nav" aria-label="お店">
        <Link href="/kits">編みぐるみキット</Link><Link href="/lessons">編み方動画</Link>
      </nav>
      <div className="header-actions">
        <button className="icon-button desktop-search" aria-label="キットを探す" aria-expanded={panel === "search"}
          onClick={() => setPanel(panel === "search" ? "" : "search")}><Search size={20} /></button>
        <Link className="basket-button" href="/cart" aria-label={`かごの中 ${count}点`}><ShoppingBasket size={19} />{count}</Link>
        <button className="icon-button mobile-menu" aria-label={panel ? "メニューを閉じる" : "メニューを開く"}
          aria-expanded={Boolean(panel)} onClick={() => setPanel(panel ? "" : "menu")}>{panel ? <X size={23} /> : <Menu size={23} />}</button>
      </div>
    </div>
    {panel && <div className="frame header-panel">
      {panel === "menu" && <nav aria-label="モバイルのお店">
        <Link href="/kits" onClick={() => setPanel("")}>編みぐるみキット</Link>
        <Link href="/lessons" onClick={() => setPanel("")}>編み方動画</Link>
        <Link href="/contact" onClick={() => setPanel("")}>お問い合わせ</Link>
      </nav>}
      <form action="/kits" className="search-form">
        <input name="q" type="search" placeholder="キットの名前で探す" aria-label="キットの名前" />
        <button className="button outline">検索</button>
      </form>
    </div>}
  </header>;
}
