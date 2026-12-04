"use client";

import { Button } from "@/components/common/Button";
import useCartStore from "@/store/cart";
import { useEffect } from "react";
import styles from "./CartStatus.module.css";

export default function CartStatus() {
  const loadCart = useCartStore((state) => state.loadCart);
  const retry = useCartStore((state) => state.retry);
  const dismissError = useCartStore((state) => state.dismissError);
  const error = useCartStore((state) => state.error);

  useEffect(() => {
    void loadCart();
  }, [loadCart]);

  if (!error) return null;

  return (
    <div className={styles.notice}>
      <p role="alert">{error.message}</p>
      <Button onClick={error.retryable ? retry : dismissError}>{error.retryable ? "다시 시도" : "닫기"}</Button>
    </div>
  );
}
