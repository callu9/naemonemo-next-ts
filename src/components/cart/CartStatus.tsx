"use client";

import { Button } from "@/components/common/Button";
import useCartStore from "@/store/cart";
import { useEffect } from "react";
import styles from "./CartStatus.module.css";

export default function CartStatus() {
  const loadCart = useCartStore((state) => state.loadCart);
  const retry = useCartStore((state) => state.retry);
  const error = useCartStore((state) => state.error);

  useEffect(() => {
    void loadCart();
  }, [loadCart]);

  if (!error) return null;

  return (
    <div className={styles.notice}>
      <p role="alert">{error}</p>
      <Button onClick={retry}>다시 시도</Button>
    </div>
  );
}
