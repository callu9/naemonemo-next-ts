"use client";

import styles from "./QuantityStepper.module.css";
import { CART_QUANTITY_MAX, CART_QUANTITY_MIN, clampQuantity } from "./quantity";

export default function QuantityStepper({
  value,
  pendingValue = value,
  min = CART_QUANTITY_MIN,
  max = CART_QUANTITY_MAX,
  disabled = false,
  onChange,
}: {
  value: number;
  pendingValue?: number;
  min?: number;
  max?: number;
  disabled?: boolean;
  onChange: (value: number) => void;
}) {
  return (
    <div className={styles.stepper} role="group" aria-label="상품 수량">
      <button type="button" aria-label="수량 줄이기" onClick={() => onChange(clampQuantity(pendingValue - 1, min, max))} disabled={disabled || pendingValue <= min}>
        −
      </button>
      <output aria-live="polite">{value}</output>
      <button type="button" aria-label="수량 늘리기" onClick={() => onChange(clampQuantity(pendingValue + 1, min, max))} disabled={disabled || pendingValue >= max}>
        +
      </button>
    </div>
  );
}
