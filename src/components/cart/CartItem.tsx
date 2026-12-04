import { Container } from "@/atom/Container";
import { Icon } from "@/atom/Icon";
import { Text } from "@/atom/Text";
import QuantityStepper from "./QuantityStepper";
import { formatWon } from "@/lib/format";
import type { CouponType, PricedCartItem } from "@/lib/pricing";
import useCartStore from "@/store/cart";
import Image from "next/image";

export default function CartItem({
  line: { item, price },
  checked = false,
  onSelect,
  onCouponChange,
}: {
  line: PricedCartItem;
  checked: boolean;
  onSelect: (productNo: number) => void;
  onCouponChange: (productNo: number, couponType?: CouponType) => void;
}) {
  const changeCartItemCount = useCartStore((state) => state.changeCartItemCount);
  const pendingCount = useCartStore((state) => state.pendingCounts[item.productNo] ?? item.count);
  const hasCartError = useCartStore((state) => state.error?.retryable === true);
  const removeFromCart = useCartStore((state) => state.removeFromCart);
  return (
    <Container className="cart-item" gap={4}>
      <Container className="item-info">
        <Container className="item-name" display="flex" justify="sides" gap={12}>
          <button type="button" aria-label={`${item.productName} 선택`} aria-pressed={checked} className="display-flex alugn-center" onClick={() => onSelect(item.productNo)}>
            {checked ? (
              <Icon iconNm="checkedSquare" iconSize={24} />
            ) : (
              <Icon iconNm="uncheckedSquare" iconSize={24} />
            )}
          </button>
          <Text weight="semibold">{item.productName}</Text>
          <button type="button" aria-label="상품 삭제" className="icon-wrapper" disabled={hasCartError} onClick={() => removeFromCart([item.productNo])}>
            <Icon iconNm="close" iconSize={24} iconColor="tertiary" />
          </button>
        </Container>
        <Container className="item-detail" display="flex" justify="left" gap={12}>
          <div className="img-wrapper">
            {item.imageUrl && <Image src={item.imageUrl} alt="장바구니 상품 이미지" fill sizes="72px" />}
          </div>
          <Container justify="left" align="upper">
            <Text>기준가 {formatWon(price.unitPrice)}</Text>
            {price.appliedCoupon && <Text fontColor="secondary">쿠폰 할인 {formatWon(price.discount)}</Text>}
          </Container>
        </Container>
      </Container>
      <Container className="item-price" display="flex" justify="sides">
        <Text usage="lable">{formatWon(price.total)}</Text>
        <Container className="item-btns" display="flex" gap={12}>
          {price.availableCoupons.length > 0 && (
            <select
              className="item-coupon"
              aria-label={`${item.productName} 쿠폰 적용`}
              value={price.appliedCoupon?.couponType ?? ""}
              onChange={(event) => {
                const coupon = price.availableCoupons.find((option) => option.couponType === event.currentTarget.value);
                onCouponChange(item.productNo, coupon?.couponType);
              }}
            >
              <option value="">쿠폰 적용 안 함</option>
              {price.availableCoupons.map((coupon) => (
                <option key={coupon.couponType} value={coupon.couponType}>{coupon.couponTitle}</option>
              ))}
            </select>
          )}
          <QuantityStepper
            value={item.count}
            pendingValue={pendingCount}
            disabled={hasCartError}
            onChange={(count) => changeCartItemCount(item.productNo, count > pendingCount ? 1 : -1)}
          />
        </Container>
      </Container>
    </Container>
  );
}
