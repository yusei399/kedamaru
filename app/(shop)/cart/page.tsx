import { Basket } from "@/app/components/basket";
import { products } from "@/lib/db";

export const dynamic = "force-dynamic";
export const metadata = { title: "かごの中" };

export default async function Cart() {
  return <div className="frame shop-page"><h1>かごの中</h1><Basket products={await products()} /></div>;
}
