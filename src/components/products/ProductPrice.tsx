import { Container } from "@/atom/Container";
import { Text } from "@/atom/Text";
import type { Product } from "@/lib/catalog";
import { formatWon } from "@/lib/format";
import { calculateLinePrice } from "@/lib/pricing";

export default function ProductPrice({ product }: { product: Pick<Product, "price" | "availableCoupon"> }) {
  const price = calculateLinePrice(product);

  return (
    <Container display="flex" justify="left" gap={4}>
      <Text>{formatWon(price.unitPrice)}</Text>
      {price.availableCoupons.length > 0 && <Text fontColor="secondary">쿠폰 사용 가능</Text>}
    </Container>
  );
}
