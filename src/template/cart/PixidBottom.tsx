"use client";

import { Container } from "@/atom/Container";
import { Icon } from "@/atom/Icon";
import { Text } from "@/atom/Text";
import { Button } from "@/components/common/Button";
import { formatNumber, formatWon } from "@/lib/format";
import type { OrderPrice, PricedCartItem } from "@/lib/pricing";
import { useRef, useState } from "react";

export default function PixidBottom({
  selectedLines,
  orderPrice,
  className,
  dialogClassName,
}: {
  selectedLines: PricedCartItem[];
  orderPrice: OrderPrice;
  className: string;
  dialogClassName: string;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [isConfirmation, setIsConfirmation] = useState(false);

  function openPriceDetails(confirmOrder: boolean) {
    setIsConfirmation(confirmOrder);
    dialog.current?.showModal();
  }

  const details = [
    ["상품 수량", `${formatNumber(orderPrice.quantity)}개`],
    ["상품 금액", formatWon(orderPrice.subtotal)],
    ["쿠폰 할인", formatWon(orderPrice.discount)],
    ["배송비", orderPrice.shippingFee === 0 ? "무료" : formatWon(orderPrice.shippingFee)],
    ["합계", formatWon(orderPrice.total)],
  ];

  return (
    <>
      <div className={className}>
        <Container className="price-btn" display="flex" justify="sides" surface="primary">
          <button type="button" aria-haspopup="dialog" className="icon-wrapper display-flex gap-2" onClick={() => openPriceDetails(false)}>
            <Text usage="title">총 {formatWon(orderPrice.total)}</Text>
            <Icon iconNm="chevronMore" iconSize={32} />
          </button>
          <Button property="invert" size="large" aria-haspopup="dialog" disabled={selectedLines.length === 0} onClick={() => openPriceDetails(true)}>
            데모 주문 확인
          </Button>
        </Container>
      </div>
      <dialog ref={dialog} className={dialogClassName} aria-labelledby="cart-price-title">
        <Container gap={12}>
          <Container display="flex" justify="sides">
            <Text id="cart-price-title" usage="title">{isConfirmation ? "데모 주문 확인" : "선택 상품 금액"}</Text>
            <form method="dialog">
              <Button type="submit">닫기</Button>
            </form>
          </Container>
          {isConfirmation && (
            <ul className="confirmation-items">
              {selectedLines.map(({ item, price }) => (
                <li key={item.productNo}>
                  <Container display="flex" justify="sides" gap={8}>
                    <Text>{item.productName} · {formatNumber(price.quantity)}개</Text>
                    <Text weight="semibold">{formatWon(price.total)}</Text>
                  </Container>
                  {price.appliedCoupon && <Text fontColor="secondary">{price.appliedCoupon.couponTitle}</Text>}
                </li>
              ))}
            </ul>
          )}
          <dl className="price-details">
            {details.map(([label, value]) => (
              <div key={label} className="display-flex justify-sides">
                <dt>{label}</dt>
                <dd>{value}</dd>
              </div>
            ))}
          </dl>
        </Container>
      </dialog>
    </>
  );
}
