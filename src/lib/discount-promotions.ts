export type DiscountPromotionScope = 'GLOBAL' | 'CATEGORY' | 'PRODUCT';

export interface ActiveDiscountPromotion {
  id: string;
  name: string;
  percent: number;
  scope: DiscountPromotionScope;
  productId: string | null;
  categoryName: string | null;
  isActive: boolean;
  startsAt: Date | string | null;
  endsAt: Date | string | null;
  createdAt: Date | string;
}

export interface DiscountableProduct {
  id: string;
  category?: string | null;
  price: number;
  transferPrice?: number | null;
  cardPrice?: number | null;
}

export interface PromotionalPrice {
  baseUnitPrice: number;
  unitPrice: number;
  quantity: number;
  subtotal: number;
  promotionPercent: number | null;
  promotionDiscount: number;
  promotionName: string | null;
  promotionScope: DiscountPromotionScope | null;
}

function roundMoney(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

function normalizeCategory(category: string | null | undefined): string {
  return (category ?? '').trim().replace(/\s+/g, ' ').toLocaleLowerCase();
}

function toTimestamp(value: Date | string | null | undefined): number | null {
  if (!value) return null;
  const timestamp = value instanceof Date ? value.getTime() : new Date(value).getTime();
  return Number.isFinite(timestamp) ? timestamp : null;
}

export function resolveProductPriceForPayment(
  product: DiscountableProduct,
  paymentMethod: string
): number {
  if (paymentMethod === 'CASH' || paymentMethod === 'TRANSFER') {
    return product.transferPrice ?? product.price;
  }
  if (paymentMethod === 'CARD') {
    return product.cardPrice ?? product.price;
  }
  return product.price;
}

export function resolveDiscountPromotion(
  product: DiscountableProduct,
  promotions: readonly ActiveDiscountPromotion[],
  now: Date = new Date()
): ActiveDiscountPromotion | null {
  const currentTime = now.getTime();
  const category = normalizeCategory(product.category);
  const candidates = promotions.flatMap((promotion) => {
    const percent = Number(promotion.percent);
    if (!promotion.isActive || !Number.isFinite(percent) || percent <= 0 || percent > 100) return [];

    const startsAt = toTimestamp(promotion.startsAt);
    const endsAt = toTimestamp(promotion.endsAt);
    if (promotion.startsAt && startsAt === null) return [];
    if (promotion.endsAt && endsAt === null) return [];
    if (startsAt !== null && startsAt > currentTime) return [];
    if (endsAt !== null && endsAt < currentTime) return [];

    const matches =
      (promotion.scope === 'PRODUCT' && promotion.productId === product.id)
      || (promotion.scope === 'CATEGORY'
        && category !== ''
        && normalizeCategory(promotion.categoryName) === category)
      || promotion.scope === 'GLOBAL';
    if (!matches) return [];

    const scopeRank = promotion.scope === 'PRODUCT' ? 3 : promotion.scope === 'CATEGORY' ? 2 : 1;
    const createdAt = toTimestamp(promotion.createdAt) ?? 0;
    return [{ promotion, percent, scopeRank, createdAt }];
  });

  candidates.sort((left, right) =>
    right.scopeRank - left.scopeRank
    || right.percent - left.percent
    || right.createdAt - left.createdAt
    || left.promotion.id.localeCompare(right.promotion.id)
  );

  return candidates[0]?.promotion ?? null;
}

export function calculatePromotionalPrice(input: {
  product: DiscountableProduct;
  paymentMethod: string;
  promotions: readonly ActiveDiscountPromotion[];
  quantity: number;
  now?: Date;
}): PromotionalPrice {
  const { product, paymentMethod, promotions, quantity } = input;
  const baseUnitPrice = roundMoney(resolveProductPriceForPayment(product, paymentMethod));
  const promotion = resolveDiscountPromotion(product, promotions, input.now);
  const promotionPercent = promotion ? Number(promotion.percent) : null;
  const unitPrice = promotionPercent === null
    ? baseUnitPrice
    : roundMoney(baseUnitPrice * (1 - promotionPercent / 100));
  const promotionDiscount = promotionPercent === null
    ? 0
    : roundMoney((baseUnitPrice - unitPrice) * quantity);

  return {
    baseUnitPrice,
    unitPrice,
    quantity,
    subtotal: roundMoney(unitPrice * quantity),
    promotionPercent,
    promotionDiscount,
    promotionName: promotion?.name ?? null,
    promotionScope: promotion?.scope ?? null,
  };
}
