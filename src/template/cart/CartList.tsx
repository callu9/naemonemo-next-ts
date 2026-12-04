"use client";

import type { CartItem as Item } from "@/lib/cart";
import { Container } from "@/atom/Container";
import { Icon } from "@/atom/Icon";
import { Text } from "@/atom/Text";
import CartItem from "@/components/cart/CartItem";
import { Button } from "@/components/common/Button";
import useCartStore from "@/store/cart";
import Link from "next/link";
import { useState } from "react";

export default function CartList({ cartList }: { cartList: Item[] }) {
  const removeFromCart = useCartStore((state) => state.removeFromCart);
  const hasCartError = useCartStore((state) => state.error?.retryable === true);
  const [selected, setSelected] = useState<number[]>([]);
  const productNos = cartList.map((item) => item.productNo);
  const selectedIds = new Set(selected);
  const selectedInCart = productNos.filter((productNo) => selectedIds.has(productNo));
  const allSelected = selectedInCart.length === cartList.length;

  function onSelectAll() {
    setSelected(allSelected ? [] : productNos);
  }
  function onSelect(productNo: number) {
    if (selectedIds.has(productNo)) setSelected(selectedInCart.filter((id) => id !== productNo));
    else setSelected([...selectedInCart, productNo]);
  }
  async function onDeleteSelected() {
    if (await removeFromCart(selectedInCart)) {
      const deleted = new Set(selectedInCart);
      setSelected((current) => current.filter((productNo) => !deleted.has(productNo)));
    }
  }

  return cartList.length === 0 ? (
    <Container className="cart-empty" surface="primary" display="flex" direction="column" gap={16}>
      <Text fontColor="secondary">장바구니에 담은 상품이 없어요</Text>
      <Button property="tertiary">
        <Link href="/" className="display-flex gap-2">
          <Text weight="semibold">마음에 드는 상품 찾으러 가기</Text>
          <Icon iconNm="chevronRight" />
        </Link>
      </Button>
    </Container>
  ) : (
    <Container className="cart-list" surface="primary" justify="stretch" align="upper">
      <Container className="cart-select-all" display="flex" justify="sides">
        <Container display="flex" justify="left" gap={8}>
          <button className="display-flex align-center" onClick={onSelectAll}>
            <Icon
              iconNm={allSelected ? "checkedSquare" : "uncheckedSquare"}
              iconSize={24}
            />
          </button>
          <Text>전체 선택 ({selectedInCart.length}/{cartList.length})</Text>
        </Container>
        <Button className="delete-cart-item" size="small" disabled={hasCartError || selectedInCart.length === 0} onClick={onDeleteSelected}>
          선택 삭제
        </Button>
      </Container>
      {cartList.map((item) => (
        <CartItem
          key={item.productNo}
          item={item}
          checked={selectedIds.has(item.productNo)}
          onSelect={onSelect}
        />
      ))}
    </Container>
  );
}
