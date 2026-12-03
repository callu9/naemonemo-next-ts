import type { CartItem } from "./cart";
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

async function requestCart(url: string, options: RequestInit): Promise<CartItem[]> {
  const response = await fetch(url, options);
  if (!response.ok) throw new Error(`Cart request failed: ${response.status}`);

  const data = await response.json();
  if (!Array.isArray(data)) throw new Error("Invalid cart response");
  return data;
}

export function getCartItems(): Promise<CartItem[]> {
  return requestCart("/api/cart", { cache: "no-store" });
}

export function addCartItem(product: Product, count: number): Promise<CartItem[]> {
  return requestCart("/api/cart", {
    method: "PUT",
    body: JSON.stringify({ product, count }),
  });
}

export function deleteCartItems(productNos: number[]): Promise<CartItem[]> {
  const params = new URLSearchParams();
  productNos.forEach((productNo) => params.append("productNo", String(productNo)));
  return requestCart(`/api/cart?${params}`, { method: "DELETE" });
}
