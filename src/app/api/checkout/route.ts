import { NextRequest, NextResponse } from 'next/server';
import { Prisma } from '@prisma/client';
import { prisma } from '@/lib/prisma';
import { generateWhatsAppOrderUrl } from '@/lib/whatsapp';
import {
  parseCheckoutStockItems,
  validateAndReserveCheckoutStock,
  type CheckoutStockItem,
} from '@/lib/checkout-stock';
import type { DeliveryType, ProductColor } from '@/types/store';
import { calculatePromotionalPrice, type ActiveDiscountPromotion } from '@/lib/discount-promotions';

interface CheckoutLine extends Omit<CheckoutStockItem, 'selectedColor'> {
  selectedColor: ProductColor | null;
}

interface CheckoutRequest {
  tenantId: string;
  customerName: string;
  customerPhone: string;
  customerEmail: string | null;
  deliveryType: DeliveryType;
  paymentMethod: 'TRANSFER' | 'CARD';
  address: string | null;
  notes: string | null;
  items: CheckoutLine[];
}

class StockValidationError extends Error {}
class CheckoutProductError extends Error {}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

function parseCheckoutRequest(value: unknown): CheckoutRequest | null {
  if (!isRecord(value)
    || typeof value.tenantId !== 'string'
    || typeof value.customerName !== 'string'
    || typeof value.customerPhone !== 'string'
    || (value.deliveryType !== 'PICKUP' && value.deliveryType !== 'DELIVERY')
    || (value.paymentMethod !== undefined
      && value.paymentMethod !== 'TRANSFER'
      && value.paymentMethod !== 'CARD')
    || !Array.isArray(value.items)) {
    return null;
  }

  const stockItems = parseCheckoutStockItems(value.items);
  if (!stockItems || stockItems.length !== value.items.length) return null;

  const items: CheckoutLine[] = [];
  for (let index = 0; index < value.items.length; index += 1) {
    const rawItem = value.items[index];
    if (!isRecord(rawItem)) return null;

    const rawColor = rawItem.selectedColor;
    let selectedColor: ProductColor | null = null;
    if (isRecord(rawColor) && typeof rawColor.name === 'string' && typeof rawColor.hex === 'string') {
      selectedColor = { name: rawColor.name, hex: rawColor.hex };
    } else if (rawColor !== undefined && rawColor !== null) {
      return null;
    }

    items.push({
      ...stockItems[index],
      selectedColor,
    });
  }

  return {
    tenantId: value.tenantId,
    customerName: value.customerName.trim(),
    customerPhone: value.customerPhone.trim(),
    customerEmail: typeof value.customerEmail === 'string' ? value.customerEmail.trim() : null,
    deliveryType: value.deliveryType,
    paymentMethod: value.paymentMethod === 'CARD' ? 'CARD' : 'TRANSFER',
    address: typeof value.address === 'string' ? value.address.trim() : null,
    notes: typeof value.notes === 'string' ? value.notes.trim() : null,
    items,
  };
}

export async function POST(request: NextRequest) {
  try {
    const body: unknown = await request.json();
    const checkout = parseCheckoutRequest(body);
    if (!checkout || !checkout.customerName || !checkout.customerPhone) {
      return NextResponse.json(
        { success: false, error: 'Completá tus datos y revisá los productos del pedido.' },
        { status: 400 }
      );
    }
    if (checkout.deliveryType === 'DELIVERY' && !checkout.address) {
      return NextResponse.json(
        { success: false, error: 'La dirección de entrega es obligatoria.' },
        { status: 400 }
      );
    }

    const tenant = await prisma.tenant.findUnique({
      where: { id: checkout.tenantId },
      select: {
        id: true,
        name: true,
        phone: true,
        status: true,
        eCommerceEnabled: true,
        shippingFee: true,
        freeShippingThreshold: true,
      },
    });
    if (!tenant) {
      return NextResponse.json(
        { success: false, error: 'La tienda no existe.' },
        { status: 404 }
      );
    }
    if (tenant.status !== 'ACTIVE' || !tenant.eCommerceEnabled) {
      return NextResponse.json(
        { success: false, error: 'La tienda no está habilitada para recibir pedidos en este momento.' },
        { status: 403 }
      );
    }

    const randomSuffix = Math.floor(100 + Math.random() * 900);
    const orderNumber = `#WEB-${Date.now().toString().slice(-4)}${randomSuffix}`;

    const { order, whatsappItems, subtotal, shippingFee, total } = await prisma.$transaction(async (transaction) => {
      const stockError = await validateAndReserveCheckoutStock(
        transaction,
        tenant.id,
        checkout.items.map((item) => ({
          productId: item.productId,
          quantity: item.quantity,
          selectedSize: item.selectedSize,
          selectedColor: item.selectedColor?.name || null,
        })),
        true
      );
      if (stockError) throw new StockValidationError(stockError);

      const productIds = checkout.items.map((item) => item.productId);
      const [products, activePromotions] = await Promise.all([
        transaction.product.findMany({
          where: {
            id: { in: productIds },
            tenantId: tenant.id,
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
            saleType: true,
          },
        }),
        transaction.discountPromotion.findMany({
          where: { tenantId: tenant.id, isActive: true },
        }),
      ]);
      if (products.length !== new Set(productIds).size) {
        throw new CheckoutProductError('Uno o más productos ya no están disponibles en esta tienda.');
      }

      const productById = new Map(products.map((product) => [product.id, product]));
      const promotions: ActiveDiscountPromotion[] = activePromotions.map((promotion) => ({
        ...promotion,
        percent: Number(promotion.percent),
      }));
      const orderItems = checkout.items.map((item) => {
        const product = productById.get(item.productId);
        if (!product) throw new CheckoutProductError('Uno o más productos ya no están disponibles en esta tienda.');

        const pricing = calculatePromotionalPrice({
          product: {
            id: product.id,
            category: product.category,
            price: Number(product.price),
            transferPrice: product.transferPrice === null ? null : Number(product.transferPrice),
            cardPrice: product.cardPrice === null ? null : Number(product.cardPrice),
          },
          paymentMethod: checkout.paymentMethod,
          promotions,
          quantity: item.quantity,
        });
        const variantParts: string[] = [];
        if (item.selectedSize) variantParts.push(`Talle: ${item.selectedSize}`);
        if (item.selectedColor) variantParts.push(`Color: ${item.selectedColor.name}`);
        const variantSuffix = variantParts.length ? ` (${variantParts.join(' | ')})` : '';

        return {
          productId: product.id,
          productName: `${product.name}${variantSuffix}`,
          selectedSize: item.selectedSize,
          selectedColor: item.selectedColor?.name ?? null,
          quantity: item.quantity,
          unitPrice: new Prisma.Decimal(pricing.unitPrice),
          subtotal: new Prisma.Decimal(pricing.subtotal),
          promotionBaseUnitPrice: pricing.promotionPercent === null
            ? null
            : new Prisma.Decimal(pricing.baseUnitPrice),
          promotionPercent: pricing.promotionPercent === null
            ? null
            : new Prisma.Decimal(pricing.promotionPercent),
          promotionDiscount: new Prisma.Decimal(pricing.promotionDiscount),
          promotionName: pricing.promotionName,
          promotionScope: pricing.promotionScope,
        };
      });

      const subtotal = orderItems.reduce((sum, item) => sum + Number(item.subtotal), 0);
      const shippingFee = checkout.deliveryType === 'DELIVERY'
        ? Number(tenant.freeShippingThreshold) > 0
          && subtotal >= Number(tenant.freeShippingThreshold)
          ? 0
          : Number(tenant.shippingFee) || 0
        : 0;
      const total = Number((subtotal + shippingFee).toFixed(2));
      const order = await transaction.onlineOrder.create({
        data: {
          orderNumber,
          tenantId: tenant.id,
          customerName: checkout.customerName,
          customerPhone: checkout.customerPhone,
          customerEmail: checkout.customerEmail,
          deliveryType: checkout.deliveryType,
          address: checkout.deliveryType === 'DELIVERY' ? checkout.address : null,
          notes: checkout.notes,
          total: new Prisma.Decimal(total),
          status: 'PENDING',
          items: {
            create: orderItems,
          },
        },
        include: { items: true },
      });
      const whatsappItems = orderItems.map((item, index) => {
        const product = productById.get(checkout.items[index].productId);
        return {
          name: item.productName,
          quantity: item.quantity,
          unitPrice: Number(item.unitPrice),
          selectedSize: item.selectedSize,
          selectedColor: item.selectedColor
            ? { name: item.selectedColor, hex: checkout.items[index].selectedColor?.hex ?? '' }
            : null,
          saleType: product?.saleType,
        };
      });
      return { order, whatsappItems, subtotal, shippingFee, total };
    });

    const transferSubtotal = subtotal;
    const transferTotal = total;
    const whatsappUrl = generateWhatsAppOrderUrl({
      orderNumber: order.orderNumber,
      storeName: tenant.name,
      storePhone: tenant.phone,
      customerName: checkout.customerName,
      customerPhone: checkout.customerPhone,
      deliveryType: checkout.deliveryType,
      address: checkout.address,
      notes: checkout.notes,
      items: whatsappItems,
      subtotal: transferSubtotal,
      transferSubtotal,
      shippingFee,
      total,
      transferTotal,
    });

    return NextResponse.json({
      success: true,
      orderId: order.id,
      orderNumber: order.orderNumber,
      whatsappUrl,
    });
  } catch (error: unknown) {
    if (error instanceof StockValidationError) {
      return NextResponse.json(
        { success: false, error: error.message },
        { status: 409 }
      );
    }
    if (error instanceof CheckoutProductError) {
      return NextResponse.json(
        { success: false, error: error.message },
        { status: 400 }
      );
    }
    console.error('Error al crear orden de compra online:', error);
    return NextResponse.json(
      { success: false, error: 'Ocurrió un error al procesar el pedido.' },
      { status: 500 }
    );
  }
}
