import type { CartListResponse, CartUpdateRequest } from "./cart";
import type { Product } from "./catalog";

export type ProductPage = {
  data: Product[];
  offset: number;
  next?: number;
};

export type RecommendedProducts = {
  productList: Product[];
  offset: number;
  next?: number;
};

export function getRecommendationKey(codeList?: number[]) {
  return codeList?.join(",");
}

export function toRecommendedProducts({ data, offset, next }: ProductPage): RecommendedProducts {
  return { productList: data, offset, next };
}

export async function getProducts(codeList: number[], offset: number): Promise<ProductPage> {
  const params = new URLSearchParams();
  codeList.forEach((recommendCode) => params.append("recommendCode", String(recommendCode)));
  params.append("offset", String(offset));

  return fetch(`/api/products?${params}`).then((response) => response.json());
}

async function requestCart(url: string, options: RequestInit): Promise<CartListResponse> {
  const response = await fetch(url, options);
  if (!response.ok) throw new Error(`Cart request failed: ${response.status}`);

  const data = await response.json();
  if (!Array.isArray(data)) throw new Error("Invalid cart response");
  return data;
}

export function getCartItems(): Promise<CartListResponse> {
  return requestCart("/api/cart", { cache: "no-store" });
}

export function addCartItem(productNo: number, count: number): Promise<CartListResponse> {
  const update: CartUpdateRequest = { productNo, count };
  return requestCart("/api/cart", {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(update),
  });
}

export function deleteCartItems(productNos: number[]): Promise<CartListResponse> {
  const params = new URLSearchParams();
  productNos.forEach((productNo) => params.append("productNo", String(productNo)));
  return requestCart(`/api/cart?${params}`, { method: "DELETE" });
}
