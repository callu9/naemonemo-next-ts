import assert from "node:assert/strict";
import test from "node:test";
import { calculateLinePrice, calculateOrderPrice } from "../src/lib/pricing";

test("coupon eligibility does not change the base price until an eligible coupon is selected", () => {
  const eligible = calculateLinePrice({ price: 94000, availableCoupon: true });
  assert.deepEqual(eligible.availableCoupons.map((coupon) => coupon.couponType), ["rate", "amount"]);
  assert.equal(eligible.appliedCoupon, null);
  assert.equal(eligible.total, 94000);

  const ineligible = calculateLinePrice({ price: 94000 }, 2, "rate");
  assert.deepEqual(ineligible.availableCoupons, []);
  assert.equal(ineligible.appliedCoupon, null);
  assert.equal(ineligible.discount, 0);
  assert.equal(ineligible.total, 188000);
});

test("percentage discount rounds to the nearest won once for the entire product line", () => {
  const price = calculateLinePrice({ price: 15, availableCoupon: true }, 3, "rate");
  assert.equal(price.unitPrice, 15);
  assert.equal(price.quantity, 3);
  assert.equal(price.subtotal, 45);
  assert.equal(price.appliedCoupon?.couponType, "rate");
  assert.equal(price.discount, 5);
  assert.equal(price.total, 40);
});

test("a fixed coupon applies once per line and cannot make its total negative", () => {
  const product = { price: 6000, availableCoupon: true };
  const multiple = calculateLinePrice(product, 2, "amount");
  assert.equal(multiple.appliedCoupon?.couponType, "amount");
  assert.equal(multiple.discount, 10000);
  assert.equal(multiple.total, 2000);

  const single = calculateLinePrice(product, 1, "amount");
  assert.equal(single.discount, 6000);
  assert.equal(single.total, 0);
});

test("the order total sums rounded line discounts and includes free demo shipping", () => {
  const first = calculateLinePrice({ price: 15, availableCoupon: true }, 3, "rate");
  const second = calculateLinePrice({ price: 10001, availableCoupon: true }, 1, "amount");
  assert.deepEqual(calculateOrderPrice([first, second]), {
    quantity: 4,
    subtotal: 10046,
    discount: 10005,
    shippingFee: 0,
    total: 41,
  });
  assert.deepEqual(calculateOrderPrice([]), {
    quantity: 0, subtotal: 0, discount: 0, shippingFee: 0, total: 0,
  });
});
