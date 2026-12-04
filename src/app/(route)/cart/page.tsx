"use client";

import { Container } from "@/atom/Container";
import { CartHeader } from "@/components/common/Header";
import { calculateLinePrice, calculateOrderPrice, type CouponType } from "@/lib/pricing";
import useCartStore from "@/store/cart";
import CartList from "@/template/cart/CartList";
import PixidBottom from "@/template/cart/PixidBottom";
import RecommendArea from "@/template/cart/RecommendArea";
import { useEffect, useState } from "react";
import styles from "./cart.module.css";

export default function Cart() {
  const cartList = useCartStore((state) => state.cartList);
  const hasLoaded = useCartStore((state) => state.hasLoaded);
  const hasError = useCartStore((state) => Boolean(state.error));
  const [selected, setSelected] = useState<number[]>([]);
  const [couponTypes, setCouponTypes] = useState<Partial<Record<number, CouponType>>>({});

  useEffect(() => useCartStore.subscribe((state, previous) => {
    if (state.cartList === previous.cartList) return;
    const productNos = new Set(state.cartList.map((item) => item.productNo));
    setSelected((current) => {
      const remaining = current.filter((productNo) => productNos.has(productNo));
      return remaining.length === current.length ? current : remaining;
    });
    setCouponTypes((current) => {
      const entries = Object.entries(current);
      const remaining = entries.filter(([productNo]) => productNos.has(Number(productNo)));
      return remaining.length === entries.length ? current : Object.fromEntries(remaining);
    });
  }), []);

  const selectedIds = new Set(selected);
  const lines = cartList.map((item) => ({
    item,
    price: calculateLinePrice(item, item.count, couponTypes[item.productNo]),
  }));
  const selectedLines = lines.filter(({ item }) => selectedIds.has(item.productNo));
  const orderPrice = calculateOrderPrice(selectedLines.map(({ price }) => price));
  const codeList = cartList.length > 0 ? [...new Set(cartList.map((item) => item.recommendCode))] : [0];

  return (
    <>
      <CartHeader />
      <Container
        className={styles.cart}
        surface="tertiary"
        display="flex"
        direction="column"
        justify="left"
        align="stretch"
        gap={10}
      >
        {hasLoaded ? (
          <>
            <CartList
              lines={lines}
              selectedIds={selectedIds}
              onSelectionChange={setSelected}
              onCouponChange={(productNo, couponType) => setCouponTypes((current) => ({ ...current, [productNo]: couponType }))}
            />
            <RecommendArea codeList={codeList} />
            <PixidBottom
              selectedLines={selectedLines}
              orderPrice={orderPrice}
              className={styles.pixidBottom}
              dialogClassName={styles.priceDialog}
            />
          </>
        ) : !hasError && <p role="status">장바구니를 불러오는 중이에요.</p>}
      </Container>
    </>
  );
}
