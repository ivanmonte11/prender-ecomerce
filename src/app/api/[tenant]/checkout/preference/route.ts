import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import {
  parseCheckoutStockItems,
  validateAndReserveCheckoutStock,
} from '@/lib/checkout-stock';
import { calculatePromotionalPrice, type ActiveDiscountPromotion } from '@/lib/discount-promotions';

interface RouteContext {
  params: Promise<{ tenant: string }>;
}

export async function POST(request: NextRequest, { params }: RouteContext) {
  const { tenant } = await params;
  if (!/^[a-zA-Z0-9_-]+$/.test(tenant)) {
    return NextResponse.json({ error: 'Identificador de tienda no válido.' }, { status: 400 });
  }

  const store = await prisma.tenant.findUnique({
    where: { slug: tenant },
    select: {
      id: true,
      mpEnabled: true,
      shippingFee: true,
      freeShippingThreshold: true,
    },
  });
  if (!store) {
    return NextResponse.json({ error: 'La tienda no existe.' }, { status: 404 });
  }
  if (!store.mpEnabled) {
    return NextResponse.json(
      { error: 'Esta tienda no tiene habilitados los pagos online.' },
      { status: 403 }
    );
  }

  let checkoutBody: unknown;
  try {
    checkoutBody = await request.json();
  } catch {
    return NextResponse.json({ error: 'El pedido no contiene datos válidos.' }, { status: 400 });
  }
  if (typeof checkoutBody !== 'object' || checkoutBody === null || !('items' in checkoutBody)) {
    return NextResponse.json({ error: 'El pedido debe contener productos.' }, { status: 400 });
  }
  const stockItems = parseCheckoutStockItems(checkoutBody.items);
  if (!stockItems) {
    return NextResponse.json({ error: 'Los productos o cantidades del pedido no son válidos.' }, { status: 400 });
  }
  const stockError = await prisma.$transaction((transaction) =>
    validateAndReserveCheckoutStock(transaction, store.id, stockItems, false)
  );
  if (stockError) {
    return NextResponse.json({ error: stockError }, { status: 409 });
  }

  const productIds = Array.from(new Set(stockItems.map((item) => item.productId)));
  const [products, activePromotions] = await Promise.all([
    prisma.product.findMany({
      where: {
        id: { in: productIds },
        tenantId: store.id,
        isActive: true,
        publicadoWeb: true,
      },
      select: {
        id: true,
        name: true,
        price: true,
        transferPrice: true,
        cardPrice: true,
        category: true,
        quantity: true,
      },
    }),
    prisma.discountPromotion.findMany({
      where: { tenantId: store.id, isActive: true },
    }),
  ]);
  if (products.length !== productIds.length) {
    return NextResponse.json({ error: 'Uno o más productos ya no están disponibles.' }, { status: 400 });
  }

  const productsById = new Map(products.map((product) => [product.id, product]));
  const promotions: ActiveDiscountPromotion[] = activePromotions.map((promotion) => ({
    ...promotion,
    percent: Number(promotion.percent),
  }));
  const recalculatedItems = stockItems.map((item) => {
    const product = productsById.get(item.productId);
    if (!product) return null;
    const pricing = calculatePromotionalPrice({
      product: {
        id: product.id,
        category: product.category,
        price: Number(product.price),
        transferPrice: product.transferPrice === null ? null : Number(product.transferPrice),
        cardPrice: product.cardPrice === null ? null : Number(product.cardPrice),
      },
      paymentMethod: 'CARD',
      promotions,
      quantity: item.quantity,
    });
    return {
      ...item,
      productName: product.name,
      unitPrice: pricing.unitPrice,
      subtotal: pricing.subtotal,
      promotionBaseUnitPrice: pricing.promotionPercent === null ? null : pricing.baseUnitPrice,
      promotionPercent: pricing.promotionPercent,
      promotionDiscount: pricing.promotionDiscount,
      promotionName: pricing.promotionName,
      promotionScope: pricing.promotionScope,
    };
  });
  if (recalculatedItems.some((item) => item === null)) {
    return NextResponse.json({ error: 'Uno o más productos ya no están disponibles.' }, { status: 400 });
  }
  const pricedItems = recalculatedItems.filter((item): item is NonNullable<typeof item> => item !== null);
  const subtotal = pricedItems.reduce((sum, item) => sum + item.subtotal, 0);
  const shippingFee = typeof checkoutBody === 'object'
    && checkoutBody !== null
    && 'deliveryType' in checkoutBody
    && checkoutBody.deliveryType === 'DELIVERY'
    ? Number(store.freeShippingThreshold) > 0
      && subtotal >= Number(store.freeShippingThreshold)
      ? 0
      : Number(store.shippingFee) || 0
    : 0;
  const total = Number((subtotal + shippingFee).toFixed(2));
  const trustedCheckoutBody = {
    ...checkoutBody,
    items: pricedItems,
    subtotal,
    shippingFee,
    total,
    paymentMethod: 'MERCADOPAGO',
  };

  const erpBaseUrl = process.env.ERP_API_BASE_URL;
  if (!erpBaseUrl) {
    return NextResponse.json(
      { error: 'El servicio de pagos no está configurado. Contactá a la tienda.' },
      { status: 503 }
    );
  }

  let preferenceUrl: URL;
  try {
    const baseUrl = new URL(erpBaseUrl);
    if (baseUrl.protocol !== 'https:' && baseUrl.hostname !== 'localhost') {
      throw new Error('ERP_API_BASE_URL debe usar HTTPS.');
    }
    preferenceUrl = new URL(
      `/api/${encodeURIComponent(tenant)}/checkout/preference`,
      baseUrl
    );
  } catch (error: unknown) {
    console.error('ERP_API_BASE_URL no es válido:', error);
    return NextResponse.json(
      { error: 'La configuración del servicio de pagos no es válida.' },
      { status: 500 }
    );
  }

  try {
    const upstreamResponse = await fetch(preferenceUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(trustedCheckoutBody),
      cache: 'no-store',
    });
    const responseBody = await upstreamResponse.text();

    return new NextResponse(responseBody, {
      status: upstreamResponse.status,
      headers: {
        'Content-Type': upstreamResponse.headers.get('Content-Type') || 'application/json',
        'Cache-Control': 'no-store',
      },
    });
  } catch (error: unknown) {
    console.error(`Error al solicitar preferencia de pago para ${tenant}:`, error);
    return NextResponse.json(
      { error: 'No se pudo conectar con el servicio de pagos. Intentá nuevamente.' },
      { status: 502 }
    );
  }
}
