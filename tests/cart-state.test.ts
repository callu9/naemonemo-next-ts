import assert from "node:assert/strict";
import test from "node:test";
import useCartStore, { createCartStore } from "../src/store/cart";

const product = { productNo: 42, productName: "테스트 상품", price: 1000, priorityScore: 0, recommendCode: 0 };
const item = { ...product, count: 1 };

function waitForCartFailure(store: ReturnType<typeof createCartStore>) {
  return new Promise<void>((resolve) => {
    const unsubscribe = store.subscribe(({ error }) => {
      if (error) {
        unsubscribe();
        resolve();
      }
    });
  });
}

test("a fresh cart loads the current API list instead of the client fixtures", async (context) => {
  assert.deepEqual(useCartStore.getState().cartList, []);
  const fetchMock = context.mock.method(globalThis, "fetch", async () => Response.json([item]));
  const store = createCartStore();

  assert.equal(store.getState().hasLoaded, false);
  await Promise.all([store.getState().loadCart(), store.getState().loadCart()]);
  assert.equal(fetchMock.mock.callCount(), 1);
  assert.equal(store.getState().hasLoaded, true);
  assert.deepEqual(store.getState().cartList, [item]);
});

test("a failed initial read can be retried and an empty server cart is a successful load", { timeout: 2000 }, async (context) => {
  const fetchMock = context.mock.method(globalThis, "fetch", async () => Response.json([]));
  fetchMock.mock.mockImplementationOnce(async () => { throw new TypeError("offline"); });
  const store = createCartStore();

  const failure = waitForCartFailure(store);
  const load = store.getState().loadCart();
  await failure;
  assert.equal(store.getState().hasLoaded, false);

  await store.getState().retry();
  await load;
  assert.equal(store.getState().error, null);
  assert.equal(store.getState().hasLoaded, true);
  assert.deepEqual(store.getState().cartList, []);
});

test("a delayed failed quantity update keeps the list and retry applies both directions in order", { timeout: 2000 }, async (context) => {
  const writes: number[] = [];
  let failRequest!: (response: Response) => void;
  const delayedFailure = new Promise<Response>((resolve) => { failRequest = resolve; });
  const fetchMock = context.mock.method(globalThis, "fetch", async (_url: string, options?: RequestInit) => {
    if (options?.method !== "PUT") return Response.json([item]);
    const { count } = JSON.parse(String(options.body));
    assert.deepEqual(JSON.parse(String(options.body)), { productNo: item.productNo, count });
    assert.equal(new Headers(options.headers).get("content-type"), "application/json");
    writes.push(count);
    return writes.length === 1 ? delayedFailure : Response.json([{ ...item, count }]);
  });
  const store = createCartStore();
  await store.getState().loadCart();

  const failure = waitForCartFailure(store);
  const first = store.getState().changeCartItemCount(item.productNo, 1);
  assert.equal(store.getState().pendingCounts[item.productNo], 2);
  const reverse = store.getState().changeCartItemCount(item.productNo, -1);
  assert.equal(store.getState().pendingCounts[item.productNo], 1);
  const second = store.getState().changeCartItemCount(item.productNo, 1);
  const third = store.getState().changeCartItemCount(item.productNo, 1);
  assert.equal(store.getState().pendingCounts[item.productNo], 3);
  assert.equal(fetchMock.mock.callCount(), 2);
  assert.deepEqual(store.getState().cartList, [item]);

  failRequest(new Response(null, { status: 500 }));
  await failure;
  assert.deepEqual(writes, [2]);
  assert.deepEqual(store.getState().cartList, [item]);

  await store.getState().retry();
  await Promise.all([first, reverse, second, third]);
  assert.deepEqual(writes, [2, 2, 1, 2, 3]);
  assert.deepEqual(store.getState().cartList, [{ ...item, count: 3 }]);
  assert.deepEqual(store.getState().pendingCounts, {});
  assert.equal(store.getState().error, null);
});

test("an offline delete keeps the previous list and retry accepts the resulting empty list", { timeout: 2000 }, async (context) => {
  const fetchMock = context.mock.method(globalThis, "fetch", async (_url: string, options?: RequestInit) => {
    return Response.json(options?.method === "DELETE" ? [] : [item]);
  });
  const store = createCartStore();
  await store.getState().loadCart();
  fetchMock.mock.mockImplementationOnce(async () => { throw new TypeError("offline"); });

  const failure = waitForCartFailure(store);
  const deletion = store.getState().removeFromCart([item.productNo]);
  await failure;
  assert.deepEqual(store.getState().cartList, [item]);

  await store.getState().retry();
  await deletion;
  assert.deepEqual(store.getState().cartList, []);
});

test("a rejected cart mutation does not resend or block the next queued mutation", { timeout: 2000 }, async (context) => {
  const staleProductNo = 4040000;
  const nextProduct = { ...item, productNo: 1866581 };
  const writes: number[] = [];
  context.mock.method(globalThis, "fetch", async (_url: string, options?: RequestInit) => {
    if (options?.method !== "PUT") return Response.json([item]);
    const { productNo } = JSON.parse(String(options.body));
    writes.push(productNo);
    return productNo === staleProductNo
      ? Response.json({ error: "product_not_found" }, { status: 404 })
      : Response.json([item, nextProduct]);
  });
  const store = createCartStore();
  await store.getState().loadCart();

  const failure = waitForCartFailure(store);
  const rejected = store.getState().addToCart(staleProductNo);
  const added = store.getState().addToCart(nextProduct.productNo);
  await failure;
  assert.deepEqual(writes, [staleProductNo, nextProduct.productNo]);
  assert.deepEqual(await Promise.all([rejected, added]), [false, true]);
  assert.deepEqual(store.getState().cartList, [item, nextProduct]);
  assert.equal(store.getState().error?.retryable, false);
  store.getState().dismissError();
  assert.equal(store.getState().error, null);
});
