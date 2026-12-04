"use client";

import { Container } from "@/atom/Container";
import { Icon } from "@/atom/Icon";
import { Text } from "@/atom/Text";
import CartItem from "@/components/cart/CartItem";
import { Button } from "@/components/common/Button";
import type { CouponType, PricedCartItem } from "@/lib/pricing";
import useCartStore from "@/store/cart";
import Link from "next/link";

export default function CartList({
  lines,
  selectedIds,
  onSelectionChange,
  onCouponChange,
}: {
  lines: PricedCartItem[];
  selectedIds: ReadonlySet<number>;
  onSelectionChange: (selected: number[]) => void;
  onCouponChange: (productNo: number, couponType?: CouponType) => void;
}) {
  const removeFromCart = useCartStore((state) => state.removeFromCart);
  const hasCartError = useCartStore((state) => state.error?.retryable === true);
  const productNos = lines.map(({ item }) => item.productNo);
  const selectedInCart = productNos.filter((productNo) => selectedIds.has(productNo));
  const allSelected = selectedInCart.length === lines.length;

  function onSelectAll() {
    onSelectionChange(allSelected ? [] : productNos);
  }
  function onSelect(productNo: number) {
    onSelectionChange(selectedIds.has(productNo)
      ? selectedInCart.filter((id) => id !== productNo)
      : [...selectedInCart, productNo]);
  }

  return lines.length === 0 ? (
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
          <button type="button" aria-label="모든 상품 선택" aria-pressed={allSelected} className="display-flex align-center" onClick={onSelectAll}>
            <Icon
              iconNm={allSelected ? "checkedSquare" : "uncheckedSquare"}
              iconSize={24}
            />
          </button>
          <Text>전체 선택 ({selectedInCart.length}/{lines.length})</Text>
        </Container>
        <Button className="delete-cart-item" size="small" disabled={hasCartError || selectedInCart.length === 0} onClick={() => removeFromCart(selectedInCart)}>
          선택 삭제
        </Button>
      </Container>
      {lines.map((line) => (
        <CartItem
          key={line.item.productNo}
          line={line}
          checked={selectedIds.has(line.item.productNo)}
          onSelect={onSelect}
          onCouponChange={onCouponChange}
        />
      ))}
    </Container>
  );
}
