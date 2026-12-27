import { renderToStaticMarkup } from "react-dom/server";
import { expect, it, vi } from "vitest";
import { products } from "@/lib/db";
import type { Product } from "@/lib/model";
import Home from "./page";

vi.mock("@/lib/db", () => ({ products: vi.fn() }));

it("shows every public kit on the home page", async () => {
  const kits: Product[] = Array.from({ length: 14 }, (_, index) => ({
    id: `sample-${index + 1}`,
    name: `サンプルキット ${index + 1}`,
    description: "",
    level: 1,
    category: "サンリオ",
    price: 4280,
    hours: 4,
    stock: 8,
    visible: 1,
    background: "pink",
    photos: ["/art/kit.webp"],
    colors: ["ももいろ"],
    recipe: [],
    position: index,
  }));
  vi.mocked(products).mockResolvedValue(kits);

  const markup = renderToStaticMarkup(await Home());
  const linkedProducts = [...markup.matchAll(/<a[^>]+class="product-card"[^>]+href="\/kits\/([^"]+)"/g)]
    .map(match => match[1]);

  expect(linkedProducts).toEqual(kits.map(kit => kit.id));
});
