import type { Product } from "./catalog";

export type CartItem = Product & { count: number };
export type CartUpdateRequest = Pick<CartItem, "productNo" | "count">;
export type CartListResponse = CartItem[];
export type CartErrorResponse = {
  error: "invalid_request" | "product_not_found" | "unsupported_media_type";
};
