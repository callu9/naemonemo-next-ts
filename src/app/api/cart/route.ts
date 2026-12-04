import { CART_QUANTITY_MAX, CART_QUANTITY_MIN } from "@/components/cart/quantity";
import type { CartErrorResponse, CartListResponse, CartUpdateRequest } from "@/lib/cart";
import { accessCartSession, CART_SESSION_COOKIE, type CartSession } from "@/lib/cart-storage";
import { findProduct } from "@/lib/catalog";
import { type NextRequest, NextResponse } from "next/server";

const headers = { "Cache-Control": "private, no-store" };

function errorResponse(error: CartErrorResponse["error"], status: 400 | 404 | 415) {
  return NextResponse.json<CartErrorResponse>({ error }, { status, headers });
}

function isProductNo(value: unknown): value is number {
  return typeof value === "number" && Number.isSafeInteger(value) && value > 0;
}

function isCartUpdate(value: unknown): value is CartUpdateRequest {
  return typeof value === "object" && value !== null && Object.keys(value).length === 2
    && "productNo" in value && isProductNo(value.productNo)
    && "count" in value && typeof value.count === "number" && Number.isInteger(value.count)
    && value.count >= CART_QUANTITY_MIN && value.count <= CART_QUANTITY_MAX;
}

function cartResponse(
  request: NextRequest,
  session: CartSession,
  countOnly = false,
) {
  const items: CartListResponse = session.cart.flatMap(({ productNo, count }) => {
    const product = findProduct(productNo);
    return product ? [{ ...product, count }] : [];
  });
  const response = NextResponse.json<CartListResponse | number>(countOnly ? items.length : items, { headers });
  if (session.sessionId) {
    response.cookies.set(CART_SESSION_COOKIE, session.sessionId, {
      httpOnly: true,
      sameSite: "strict",
      secure: request.nextUrl.protocol === "https:",
      path: "/api/cart",
    });
  }
  return response;
}

export async function GET(request: NextRequest) {
  const types = request.nextUrl.searchParams.getAll("type");
  if (types.length > 1 || (types.length === 1 && types[0] !== "count")) {
    return errorResponse("invalid_request", 400);
  }

  const session = await accessCartSession(request.cookies.get(CART_SESSION_COOKIE)?.value);
  return cartResponse(request, session, types[0] === "count");
}

export async function PUT(request: NextRequest) {
  const contentType = request.headers.get("content-type")?.split(";", 1)[0].trim().toLowerCase();
  if (contentType !== "application/json") return errorResponse("unsupported_media_type", 415);

  const update: unknown = await request.json().catch(() => null);
  if (!isCartUpdate(update)) return errorResponse("invalid_request", 400);
  if (!findProduct(update.productNo)) return errorResponse("product_not_found", 404);

  const session = await accessCartSession(request.cookies.get(CART_SESSION_COOKIE)?.value, (cart) => {
    const existing = cart.find((item) => item.productNo === update.productNo);
    if (!existing) return [...cart, update];
    if (existing.count === update.count) return cart;
    return cart.map((item) => item.productNo === update.productNo ? update : item);
  });
  return cartResponse(request, session);
}

export async function DELETE(request: NextRequest) {
  const productNos = request.nextUrl.searchParams.getAll("productNo")
    .map((value) => /^\d+$/.test(value) ? Number(value) : NaN);
  if (productNos.length === 0 || !productNos.every(isProductNo)) return errorResponse("invalid_request", 400);
  if (!productNos.every(findProduct)) return errorResponse("product_not_found", 404);

  const deleted = new Set(productNos);
  const session = await accessCartSession(request.cookies.get(CART_SESSION_COOKIE)?.value, (cart) => {
    const remaining = cart.filter((item) => !deleted.has(item.productNo));
    return remaining.length === cart.length ? cart : remaining;
  });
  return cartResponse(request, session);
}
