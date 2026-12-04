import { coupons } from "../mocks/data/coupons";
import type { CartItem } from "./cart";
import type { Product } from "./catalog";

export type CouponType = (typeof coupons)[number]["couponType"];
type PricingProduct = Pick<Product, "price" | "availableCoupon">;

export function calculateLinePrice(product: PricingProduct, quantity = 1, couponType?: CouponType) {
  const unitPrice = product.price;
  const subtotal = unitPrice * quantity;
  const availableCoupons = product.availableCoupon ? coupons : [];
  const appliedCoupon = availableCoupons.find((coupon) => coupon.couponType === couponType) ?? null;
  const couponDiscount = appliedCoupon?.couponType === "rate"
    ? Math.round(subtotal * appliedCoupon.discountRate / 100)
    : appliedCoupon?.discountAmount ?? 0;
  const discount = Math.min(subtotal, couponDiscount);

  return { unitPrice, quantity, subtotal, availableCoupons, appliedCoupon, discount, total: subtotal - discount };
}

export type LinePrice = ReturnType<typeof calculateLinePrice>;
export type PricedCartItem = { item: CartItem; price: LinePrice };

export function calculateOrderPrice(lines: readonly LinePrice[]) {
  let quantity = 0;
  let subtotal = 0;
  let discount = 0;
  for (const line of lines) {
    quantity += line.quantity;
    subtotal += line.subtotal;
    discount += line.discount;
  }

  const shippingFee = 0;
  return { quantity, subtotal, discount, shippingFee, total: subtotal - discount + shippingFee };
}

export type OrderPrice = ReturnType<typeof calculateOrderPrice>;
