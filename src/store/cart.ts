import { CART_QUANTITY_MAX, CART_QUANTITY_MIN, clampQuantity } from "@/components/cart/quantity";
import type { CartItem } from "@/lib/cart";
import { addCartItem, CartMutationRejected, deleteCartItems, getCartItems } from "@/lib/client-api";
import { create } from "zustand";

type CartStore = {
  cartList: CartItem[];
  pendingCounts: Partial<Record<number, number>>;
  hasLoaded: boolean;
  error: { message: string; retryable: boolean } | null;
  loadCart: () => Promise<boolean>;
  retry: () => Promise<void>;
  dismissError: () => void;
  addToCart: (productNo: number) => Promise<boolean>;
  changeCartItemCount: (productNo: number, change: -1 | 1) => Promise<boolean>;
  removeFromCart: (productNos: number[]) => Promise<boolean>;
};

type CartRequest = () => Promise<CartItem[]>;
type QuantityChange = { productNo: number; change: -1 | 1 };
type PendingRequest = { request: CartRequest; failureMessage: string; resolve: (success: boolean) => void; quantity?: QuantityChange };

export function createCartStore() {
  return create<CartStore>((set, get) => {
    const pending: PendingRequest[] = [];
    let running = false;
    let initialLoad: Promise<boolean> | undefined;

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
          let cartList: CartItem[];
          try {
            cartList = await next.request();
          } catch (error) {
            const message = next.failureMessage;
            if (!(error instanceof CartMutationRejected)) {
              // Keep transient failures queued so retry resumes in click order.
              set({ error: { message, retryable: true } });
              return;
            }

            pending.shift();
            set({ error: { message, retryable: false }, pendingCounts: projectQuantities(get().cartList) });
            next.resolve(false);
            continue;
          }

          pending.shift();
          set({ cartList, hasLoaded: true, pendingCounts: projectQuantities(cartList) });
          next.resolve(true);
        }
      } finally {
        running = false;
      }
    }

    function enqueue(request: CartRequest, failureMessage: string, quantity?: QuantityChange) {
      return new Promise<boolean>((resolve) => {
        pending.push({ request, failureMessage, resolve, quantity });
        if (quantity) set({ pendingCounts: projectQuantities(get().cartList) });
        if (!get().error?.retryable) void drain();
      });
    }

    return {
      cartList: [],
      pendingCounts: {},
      hasLoaded: false,
      error: null,
      loadCart: () => initialLoad ??= enqueue(getCartItems, "장바구니를 불러오지 못했어요."),
      retry: drain,
      dismissError: () => set({ error: null }),
      addToCart: (productNo) => enqueue(() => addCartItem(productNo, 1), "상품을 장바구니에 담지 못했어요."),
      changeCartItemCount: (productNo, change) => enqueue(async () => {
        const { cartList } = get();
        const item = cartList.find((entry) => entry.productNo === productNo);
        if (!item) return cartList;

        const count = clampQuantity(item.count + change, CART_QUANTITY_MIN, CART_QUANTITY_MAX);
        return count === item.count ? cartList : addCartItem(productNo, count);
      }, "상품 수량을 변경하지 못했어요.", { productNo, change }),
      removeFromCart: (productNos) => enqueue(() => deleteCartItems(productNos), "상품을 삭제하지 못했어요."),
    };
  });
}

export default createCartStore();
