"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Boxes, CircleUserRound, House, LogOut, MessageSquare, Package, ShoppingBag, Store } from "lucide-react";
import { logout } from "@/app/admin/actions";
import { Logo } from "./art";

export function AdminNav({ ready, questions }: { ready: number; questions: number }) {
  const pathname = usePathname();
  const links = [
    ["/admin", "ホーム", House, 0],
    ["/admin/orders", "注文", Package, ready],
    ["/admin/products", "商品", ShoppingBag, 0],
    ["/admin/yarn", "毛糸の在庫", Boxes, 0],
    ["/admin/consultations", "編み方の相談", MessageSquare, questions],
    ["/admin/customers", "お客さま", CircleUserRound, 0],
  ] as const;
  return <aside className="admin-sidebar">
    <Logo />
    <nav aria-label="管理画面">
      {links.map(([url, text, Icon, count]) => {
        const active = url === "/admin" ? pathname === url : pathname.startsWith(url);
        return <Link key={url} href={url} aria-current={active ? "page" : undefined}><Icon size={18} />
          <span>{text}</span>{count > 0 && <b>{count}</b>}</Link>;
      })}
    </nav>
    <div className="admin-nav-end"><Link href="/"><Store size={18} />お店を見る</Link>
      <form action={logout}><button type="submit"><LogOut size={17} />ログアウト</button></form></div>
  </aside>;
}
