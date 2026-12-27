import { expect, it } from "vitest";
import { totals } from "./pricing";

it.each([
  [[], false, { products: 0, wrapping: 0, shipping: 0, total: 0 }],
  [[{ price: 6599, quantity: 1 }], false, { products: 6599, wrapping: 0, shipping: 550, total: 7149 }],
  [[{ price: 6400, quantity: 1 }], true, { products: 6400, wrapping: 330, shipping: 550, total: 7280 }],
  [[{ price: 3300, quantity: 2 }], false, { products: 6600, wrapping: 0, shipping: 0, total: 6600 }],
  [[{ price: 4280, quantity: 1 }, { price: 3480, quantity: 1 }], true, { products: 7760, wrapping: 330, shipping: 0, total: 8090 }],
] as const)("calculates product subtotal, shipping threshold, and gift wrapping", (lines, gift, expected) => {
  expect(totals([...lines], gift)).toEqual(expected);
});
