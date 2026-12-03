import { CART_QUANTITY_MAX, CART_QUANTITY_MIN, clampQuantity } from "@/components/cart/quantity";
import type { CartItem } from "@/lib/cart";
import { addCartItem, deleteCartItems, getCartItems } from "@/lib/client-api";
import type { Product } from "@/lib/catalog";
import { create } from "zustand";

type CartStore = {
  cartList: CartItem[];
  pendingCounts: Partial<Record<number, number>>;
  hasLoaded: boolean;
  error: string | null;
  loadCart: () => Promise<void>;
  retry: () => Promise<void>;
  addToCart: (product: Product) => Promise<void>;
  changeCartItemCount: (productNo: number, change: -1 | 1) => Promise<void>;
  removeFromCart: (productNos: number[]) => Promise<void>;
};

type CartRequest = () => Promise<CartItem[]>;
type QuantityChange = { productNo: number; change: -1 | 1 };
type PendingRequest = { request: CartRequest; error: string; resolve: () => void; quantity?: QuantityChange };

export function createCartStore() {
  return create<CartStore>((set, get) => {
    const pending: PendingRequest[] = [];
    let running = false;
    let initialLoad: Promise<void> | undefined;

    function projectQuantities(cartList: CartItem[]) {
      const pendingCounts: CartStore["pendingCounts"] = {};
      for (const { quantity } of pending) {
        if (!quantity) continue;
        const { productNo, change } = quantity;
        const count = pendingCounts[productNo] ?? cartList.find((item) => item.productNo === productNo)?.count;
        if (count !== undefined) {
          pendingCounts[productNo] = clampQuantity(count + change, CART_QUANTITY_MIN, CART_QUANTITY_MAX);
        }
      }
      return pendingCounts;
    }

    async function drain() {
      if (running) return;
      running = true;
      try {
        if (get().error) set({ error: null });
        while (pending.length > 0) {
          const next = pending[0];
          try {
            const cartList = await next.request();
            pending.shift();
            set({ cartList, hasLoaded: true, pendingCounts: projectQuantities(cartList) });
            next.resolve();
          } catch {
            // Keep the failed request in place so retry resumes in click order.
            set({ error: next.error });
            return;
          }
        }
      } finally {
        running = false;
      }
    }

    function enqueue(request: CartRequest, error: string, quantity?: QuantityChange) {
      return new Promise<void>((resolve) => {
        pending.push({ request, error, resolve, quantity });
        if (quantity) set({ pendingCounts: projectQuantities(get().cartList) });
        if (!get().error) void drain();
      });
    }

    return {
      cartList: [],
      pendingCounts: {},
      hasLoaded: false,
      error: null,
      loadCart: () => initialLoad ??= enqueue(getCartItems, "장바구니를 불러오지 못했어요."),
      retry: drain,
      addToCart: (product) => enqueue(() => addCartItem(product, 1), "상품을 장바구니에 담지 못했어요."),
      changeCartItemCount: (productNo, change) => enqueue(async () => {
        const { cartList } = get();
        const item = cartList.find((entry) => entry.productNo === productNo);
        if (!item) return cartList;

        const count = clampQuantity(item.count + change, CART_QUANTITY_MIN, CART_QUANTITY_MAX);
        return count === item.count ? cartList : addCartItem(item, count);
      }, "상품 수량을 변경하지 못했어요.", { productNo, change }),
      removeFromCart: (productNos) => enqueue(() => deleteCartItems(productNos), "상품을 삭제하지 못했어요."),
    };
  });
}

export default createCartStore();
