"use client";

import type { Product } from "@/lib/catalog";
import { Container } from "@/atom/Container";
import { Text } from "@/atom/Text";
import CartToggleButton from "@/components/cart/CartToggleButton";
import Image from "next/image";
import ProductPrice from "./ProductPrice";

export default function ProductItem({ product }: { product: Product }) {
  return (
    <Container
      className="recommend-product-list-item"
      align="upper"
      gap={24}
      id={`product-${product.productNo}`}
    >
      <div className="img-wrapper">
        {product.imageUrl && <Image src={product.imageUrl} alt="상품 이미지" fill sizes="200px" />}
      </div>
      <Container className="product-info-area" display="flex" justify="sides" align="upper" gap={8}>
        <Container className="product-info" align="sides" gap={8}>
          <Text className="product-name">{product.productName}</Text>
          <ProductPrice product={product} />
        </Container>
        <CartToggleButton productNo={product.productNo} className="icon-wrapper" />
      </Container>
    </Container>
  );
}
