export const CART_QUANTITY_MIN = 1;
export const CART_QUANTITY_MAX = 999;

export function clampQuantity(value: number, min: number, max: number) {
  return Math.min(max, Math.max(min, value));
}
