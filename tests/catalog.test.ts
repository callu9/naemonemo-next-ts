import assert from "node:assert/strict";
import test from "node:test";
import { GET as getFeedsResponse } from "../src/app/api/feeds/route";
import { toRecommendedProducts } from "../src/lib/client-api";
import { getFeeds, getProducts, type Feed } from "../src/lib/catalog";
import { feeds, products } from "../src/mocks";

test("getFeeds uses the catalog metadata and keeps the feed's product order", () => {
  const feedList = getFeeds();
  const catalog = getProducts([152, 354], 0, products.length).data;

  for (const { feedNo, productNos, priorityScore } of [
    { feedNo: 87420, productNos: [2160141, 2253393], priorityScore: 520 },
    { feedNo: 86932, productNos: [1866581, 824183], priorityScore: 180 },
  ]) {
    const feed = feedList.find((item) => item.feedNo === feedNo);
    assert.ok(feed);
    assert.deepEqual(feed.relatedProducts.map((product) => product.productNo), productNos);

    const [relatedProduct] = feed.relatedProducts;
    const catalogProduct = catalog.find((product) => product.productNo === productNos[0]);
    assert.ok(catalogProduct);
    assert.equal(relatedProduct.productName, catalogProduct.productName);
    assert.equal(relatedProduct.imageUrl, catalogProduct.imageUrl);
    assert.equal(relatedProduct.priorityScore, priorityScore);
    assert.equal(relatedProduct.availableCoupon, catalogProduct.availableCoupon ?? false);
  }
});

test("getFeeds reflects a catalog name or image change", (context) => {
  const product = products.find((item) => item.productNo === 2160141);
  assert.ok(product);
  const { productName, imageUrl } = product;
  context.after(() => Object.assign(product, { productName, imageUrl }));

  product.productName = "카탈로그에서 변경한 상품명";
  product.imageUrl = "https://example.com/catalog-product.jpg";

  const relatedProduct = getFeeds()
    .find((feed) => feed.feedNo === 87420)
    ?.relatedProducts.find((item) => item.productNo === 2160141);

  assert.equal(relatedProduct?.productName, "카탈로그에서 변경한 상품명");
  assert.equal(relatedProduct?.imageUrl, "https://example.com/catalog-product.jpg");
});

test("getFeeds skips missing catalog products without reordering the rest", (context) => {
  const feed = feeds.find((item) => item.feedNo === 87420);
  assert.ok(feed);
  feed.relatedProducts.splice(1, 0, { ...feed.relatedProducts[0], productNo: -1 });
  context.after(() => { feed.relatedProducts.splice(1, 1); });

  const relatedProducts = getFeeds().find((item) => item.feedNo === 87420)?.relatedProducts;
  assert.deepEqual(relatedProducts?.map((product) => product.productNo), [2160141, 2253393]);
});

test("the feeds API returns an empty image URL for a product without an image", async (context) => {
  const feed = feeds.find((item) => item.feedNo === 18027);
  assert.ok(feed);
  const originalProducts = feed.relatedProducts;
  feed.relatedProducts = [...originalProducts, { productNo: 2034152 }];
  context.after(() => { feed.relatedProducts = originalProducts; });

  const response = await getFeedsResponse();
  const feedList: Feed[] = await response.json();
  const [relatedProduct] = feedList.find((item) => item.feedNo === 18027)?.relatedProducts ?? [];

  assert.equal(response.status, 200);
  assert.equal(relatedProduct?.productNo, 2034152);
  assert.equal(relatedProduct.imageUrl, "");
});

test("getProducts returns a page for the requested recommendation code", () => {
  const result = getProducts([338], 0, 1);

  assert.equal(result.data.length, 1);
  assert.equal(result.data[0].recommendCode, 338);
  assert.equal(result.offset, 1);
  assert.equal(result.next, 2);
});

test("toRecommendedProducts maps an API page to component state", () => {
  const product = getProducts([338], 0, 1).data[0];

  assert.deepEqual(toRecommendedProducts({ data: [product], offset: 1, next: 2 }), {
    productList: [product],
    offset: 1,
    next: 2,
  });
});
