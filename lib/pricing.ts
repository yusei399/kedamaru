export const giftPrice = 330;
export const freeShipping = 6600;
export const shippingPrice = 550;

export function totals(lines: { price: number; quantity: number }[], gift: boolean) {
  const products = lines.reduce((sum, item) => sum + item.price * item.quantity, 0);
  const wrapping = gift ? giftPrice : 0;
  const shipping = products > 0 && products < freeShipping ? shippingPrice : 0;
  return { products, wrapping, shipping, total: products + wrapping + shipping };
}
