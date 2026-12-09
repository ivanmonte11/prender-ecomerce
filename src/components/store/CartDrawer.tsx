'use client';

import React, { useMemo, useState } from 'react';
import {
  X,
  Plus,
  Minus,
  Trash2,
  ShoppingBag,
  Truck,
  Store,
  AlertCircle,
  PackageCheck,
  Loader2,
  CreditCard,
  MessageCircle,
} from 'lucide-react';
import { useCart } from '@/context/CartContext';
import { StoreTenant, CheckoutPayload, CartItem, StoreProduct } from '@/types/store';
import { formatPrice, generateWhatsAppOrderUrl } from '@/lib/whatsapp';
import { calculatePromotionalPrice } from '@/lib/discount-promotions';

interface CartDrawerProps {
  tenant: StoreTenant;
  products: StoreProduct[];
}

type PaymentMethod = 'WHATSAPP' | 'MERCADOPAGO';

interface PreferenceResponse {
  init_point?: string;
  error?: string;
}

function isPreferenceResponse(value: unknown): value is PreferenceResponse {
  if (typeof value !== 'object' || value === null) return false;
  const response = value as Record<string, unknown>;
  return (response.init_point === undefined || typeof response.init_point === 'string')
    && (response.error === undefined || typeof response.error === 'string');
}

function getMercadoPagoUrl(value: unknown): string | null {
  if (!isPreferenceResponse(value) || !value.init_point) return null;
  try {
    const url = new URL(value.init_point);
    const allowedDomains = [
      'mercadopago.com',
      'mercadopago.com.ar',
      'mercadopago.com.br',
      'mercadopago.com.mx',
      'mercadopago.com.uy',
      'mercadopago.com.co',
      'mercadopago.com.pe',
      'mercadopago.cl',
    ];
    const isMercadoPagoDomain = allowedDomains.some((domain) =>
      url.hostname === domain || url.hostname.endsWith(`.${domain}`)
    );
    return url.protocol === 'https:' && isMercadoPagoDomain ? url.toString() : null;
  } catch {
    return null;
  }
}

export function CartDrawer({ tenant, products }: CartDrawerProps) {
  const {
    items,
    removeItem,
    updateQuantity,
    clearCart,
    deliveryType,
    setDeliveryType,
    notes,
    setNotes,
    isCartOpen,
    closeCart,
    totalItemsCount,
  } = useCart();

  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [customerEmail, setCustomerEmail] = useState('');
  const [address, setAddress] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('WHATSAPP');

  const productsById = useMemo(
    () => new Map(products.map((product) => [product.id, product])),
    [products]
  );

  const getItemPricing = (item: CartItem, method: 'CARD' | 'TRANSFER' | 'OTHER') => {
    const product = productsById.get(item.productId);
    const discountPromotion = product?.discountPromotion ?? item.discountPromotion ?? null;
    return calculatePromotionalPrice({
      product: product ?? {
        id: item.productId,
        category: item.category,
        price: item.price,
        transferPrice: item.transferPrice,
        cardPrice: item.cardPrice,
      },
      paymentMethod: method,
      promotions: discountPromotion ? [discountPromotion] : [],
      quantity: item.quantity,
    });
  };

  const transferSubtotal = useMemo(
    () => items.reduce((sum, item) => sum + getItemPricing(item, 'TRANSFER').subtotal, 0),
    [items, productsById]
  );
  const listSubtotal = useMemo(
    () => items.reduce((sum, item) => sum + getItemPricing(item, 'OTHER').subtotal, 0),
    [items, productsById]
  );
  const cardSubtotal = useMemo(
    () => items.reduce((sum, item) => sum + getItemPricing(item, 'CARD').subtotal, 0),
    [items, productsById]
  );
  const selectedPricingMethod = tenant.mpEnabled && paymentMethod === 'MERCADOPAGO'
    ? 'CARD'
    : 'OTHER';
  const checkoutPricingMethod = selectedPricingMethod === 'CARD' ? 'CARD' : 'TRANSFER';
  const subtotal = selectedPricingMethod === 'CARD' ? cardSubtotal : listSubtotal;
  const freeShippingThreshold = tenant.freeShippingThreshold || 0;
  const standardShippingFee = tenant.shippingFee || 0;
  const isFreeShipping = deliveryType === 'DELIVERY'
    && ((freeShippingThreshold > 0 && subtotal >= freeShippingThreshold) || standardShippingFee === 0);
  const shippingFee = deliveryType === 'DELIVERY' && !isFreeShipping ? standardShippingFee : 0;
  const amountForFreeShipping = freeShippingThreshold > 0 && subtotal < freeShippingThreshold
    ? freeShippingThreshold - subtotal
    : 0;
  const total = subtotal + shippingFee;
  const transferTotal = transferSubtotal + shippingFee;
  const alternateTotal = transferTotal;

  if (!isCartOpen) return null;

  const handleSubmitOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);

    // Validation
    if (!customerName.trim()) {
      setErrorMessage('Por favor ingresá tu nombre completo.');
      return;
    }
    if (!customerPhone.trim()) {
      setErrorMessage('Por favor ingresá tu teléfono o WhatsApp.');
      return;
    }
    if (deliveryType === 'DELIVERY' && !address.trim()) {
      setErrorMessage('Por favor ingresá la dirección de entrega.');
      return;
    }
    if (tenant.mpEnabled && paymentMethod === 'MERCADOPAGO' && !customerEmail.trim()) {
      setErrorMessage('Por favor ingresá tu email para realizar el pago online.');
      return;
    }
    if (items.length === 0) {
      setErrorMessage('Tu carrito está vacío.');
      return;
    }

    setIsSubmitting(true);

    try {
      const payload: CheckoutPayload = {
        tenantId: tenant.id,
        paymentMethod: checkoutPricingMethod,
        customerName: customerName.trim(),
        customerPhone: customerPhone.trim(),
        customerEmail: customerEmail.trim() || undefined,
        deliveryType,
        address: deliveryType === 'DELIVERY' ? address.trim() : undefined,
        notes: notes.trim() || undefined,
        items: items.map((item: CartItem) => {
          const itemPricing = getItemPricing(item, checkoutPricingMethod);
          const product = productsById.get(item.productId);
          return {
            productId: item.productId,
            productName: product?.name ?? item.name,
            saleType: product?.saleType ?? item.saleType,
            selectedSize: item.selectedSize || undefined,
            selectedColor: item.selectedColor || undefined,
            transferPrice: product?.transferPrice ?? item.transferPrice ?? undefined,
            quantity: item.quantity,
            unitPrice: itemPricing.unitPrice,
            subtotal: itemPricing.subtotal,
          };
        }),
        subtotal,
        shippingFee: deliveryType === 'DELIVERY' ? (isFreeShipping ? 0 : shippingFee) : 0,
        total,
      };

      if (tenant.mpEnabled && paymentMethod === 'MERCADOPAGO') {
        const returnUrl = `${window.location.origin}/store/${encodeURIComponent(tenant.slug)}/order-status`;
        const response = await fetch(`/api/${encodeURIComponent(tenant.slug)}/checkout/preference`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            ...payload,
            paymentMethod: 'MERCADOPAGO',
            back_urls: {
              success: returnUrl,
              pending: returnUrl,
              failure: returnUrl,
            },
            auto_return: 'approved',
          }),
        });
        const responseData: unknown = await response.json();

        if (!response.ok) {
          const message = isPreferenceResponse(responseData) && typeof responseData.error === 'string'
            ? responseData.error
            : 'No se pudo iniciar el pago online. Intentá nuevamente.';
          throw new Error(message);
        }
        const mercadoPagoUrl = getMercadoPagoUrl(responseData);
        if (!mercadoPagoUrl) {
          throw new Error('La respuesta de pago no contiene una dirección de Mercado Pago válida.');
        }

        sessionStorage.setItem(`prender_checkout_${tenant.slug}`, JSON.stringify({
          customerName: customerName.trim(),
          customerPhone: customerPhone.trim(),
          customerEmail: customerEmail.trim(),
          deliveryType,
          address: deliveryType === 'DELIVERY' ? address.trim() : '',
          notes: notes.trim(),
          items: items.map((item) => ({
            name: productsById.get(item.productId)?.name ?? item.name,
            quantity: item.quantity,
            unitPrice: getItemPricing(item, 'CARD').unitPrice,
            selectedSize: item.selectedSize,
            selectedColor: item.selectedColor?.name,
          })),
          subtotal,
          shippingFee: deliveryType === 'DELIVERY' ? (isFreeShipping ? 0 : shippingFee) : 0,
          total,
        }));
        window.location.assign(mercadoPagoUrl);
        return;
      }

      // 1. Send Order to Backend API
      const res = await fetch('/api/checkout', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      if (!res.ok) {
        const errText = await res.text();
        console.error('Server Error:', errText);
        let errorMsg = 'Error al procesar el pedido. Intenta nuevamente.';
        try {
          const parsed = JSON.parse(errText);
          if (parsed && typeof parsed === 'object' && parsed.error) {
            errorMsg = parsed.error;
          }
        } catch {
          // errText no es un JSON válido (ej. 404/500 HTML)
        }
        throw new Error(errorMsg);
      }

      const data = await res.json();

      if (!data.success) {
        throw new Error(data.error || 'Error al procesar el pedido. Intentá nuevamente.');
      }

      const orderNumber = data.orderNumber || 'WEB-PEDIDO';

      // 2. Generate WhatsApp URL (aprovecha la generada por el backend si existe, o fallback local)
      const currentShippingFee = deliveryType === 'DELIVERY' ? (isFreeShipping ? 0 : shippingFee) : 0;
      const whatsappUrl = data.whatsappUrl || generateWhatsAppOrderUrl({
        orderNumber,
        storeName: tenant.name,
        storePhone: tenant.phone,
        customerName: customerName.trim(),
        customerPhone: customerPhone.trim(),
        deliveryType,
        address: deliveryType === 'DELIVERY' ? address.trim() : undefined,
        notes: notes.trim() || undefined,
        items: items.map((i: CartItem) => ({
          name: productsById.get(i.productId)?.name ?? i.name,
          quantity: i.quantity,
          unitPrice: getItemPricing(i, 'TRANSFER').unitPrice,
          transferPrice: getItemPricing(i, 'TRANSFER').unitPrice,
          selectedSize: i.selectedSize,
          selectedColor: i.selectedColor,
          saleType: productsById.get(i.productId)?.saleType ?? i.saleType,
        })),
        subtotal,
        transferSubtotal,
        shippingFee: currentShippingFee,
        total,
        transferTotal,
      });

      // 3. Clear cart & open WhatsApp
      clearCart();
      closeCart();

      // Open WhatsApp in a new tab
      window.location.href = whatsappUrl;
    } catch (err: unknown) {
      console.error('Error in checkout:', err);
      setErrorMessage(err instanceof Error
        ? err.message
        : 'Ocurrió un error inesperado. Por favor reintentá.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 overflow-hidden animate-in fade-in duration-200">
      {/* Backdrop */}
      <div
        onClick={closeCart}
        className="absolute inset-0 bg-black/60 backdrop-blur-xs transition-opacity"
      />

      <div className="fixed inset-y-0 right-0 max-w-full flex pl-6 sm:pl-10">
        <div className="w-screen max-w-md bg-white shadow-2xl flex flex-col justify-between overflow-hidden animate-in slide-in-from-right duration-300">

          {/* Header */}
          <div className="p-4 sm:p-5 border-b border-gray-100 flex items-center justify-between bg-white z-10">
            <div className="flex items-center gap-2">
              <ShoppingBag className="w-5 h-5" style={{ color: 'var(--brand-primary, #2563eb)' }} />
              <h2 className="text-lg font-bold text-gray-900">Tu Carrito</h2>
              <span
                style={{
                  backgroundColor: 'color-mix(in srgb, var(--brand-primary, #2563eb) 10%, transparent)',
                  color: 'var(--brand-primary, #2563eb)',
                }}
                className="text-xs font-bold px-2.5 py-0.5 rounded-full"
              >
                {totalItemsCount} {totalItemsCount === 1 ? 'producto' : 'productos'}
              </span>
            </div>
            <button
              onClick={closeCart}
              className="p-1.5 text-gray-400 hover:text-gray-700 hover:bg-gray-100 rounded-full transition-colors cursor-pointer"
              aria-label="Cerrar carrito"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Cart Content (Scrollable) */}
          <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-5">
            {items.length === 0 ? (
              <div className="h-full flex flex-col items-center justify-center text-center py-16 space-y-4">
                <div className="w-20 h-20 bg-gray-50 rounded-full flex items-center justify-center text-gray-300 border border-gray-100">
                  <ShoppingBag className="w-10 h-10 stroke-1" />
                </div>
                <div className="space-y-1 max-w-xs">
                  <p className="font-bold text-gray-900 text-base">Tu carrito está vacío</p>
                  <p className="text-xs text-gray-500">
                    Navegá por nuestro catálogo y agregá los productos que más te gusten.
                  </p>
                </div>
                <button
                  onClick={closeCart}
                  style={{ backgroundColor: 'var(--brand-primary, #2563eb)' }}
                  className="px-5 py-2.5 text-white text-xs font-bold rounded-xl shadow-xs transition-all active:scale-95 hover:brightness-105 cursor-pointer"
                >
                  Explorar Catálogo
                </button>
              </div>
            ) : (
              <>
                {/* Free Shipping Progress */}
                {tenant.freeShippingThreshold && tenant.freeShippingThreshold > 0 && (
                  <div
                    style={{
                      backgroundColor: 'color-mix(in srgb, var(--brand-primary, #2563eb) 6%, #ffffff)',
                      borderColor: 'color-mix(in srgb, var(--brand-primary, #2563eb) 20%, transparent)',
                    }}
                    className="p-3.5 border rounded-2xl space-y-2"
                  >
                    <div className="flex items-center justify-between text-xs font-semibold text-gray-900">
                      <span className="flex items-center gap-1.5">
                        <Truck className="w-4 h-4" style={{ color: 'var(--brand-primary, #2563eb)' }} />
                        {isFreeShipping ? '¡Tenés Envío Gratis!' : 'Envío Gratis'}
                      </span>
                      <span className="font-bold" style={{ color: 'var(--brand-primary, #2563eb)' }}>
                        {isFreeShipping
                          ? '100%'
                          : `Faltan ${formatPrice(amountForFreeShipping)}`}
                      </span>
                    </div>
                    <div className="w-full bg-gray-200/70 rounded-full h-1.5 overflow-hidden">
                      <div
                        className="h-full rounded-full transition-all duration-300"
                        style={{
                          backgroundColor: 'var(--brand-primary, #2563eb)',
                          width: `${Math.min(
                            100,
                            (subtotal / tenant.freeShippingThreshold) * 100
                          )}%`,
                        }}
                      />
                    </div>
                  </div>
                )}

                {/* Items List */}
                <div className="space-y-3 divide-y divide-gray-100">
                  {items.map((item: CartItem) => {
                    const isWeight = item.saleType === 'weight';
                    const step = isWeight ? 0.25 : 1;
                    const itemKey = item.itemKey || item.productId;
                    const pricing = getItemPricing(item, selectedPricingMethod);
                    const transferPricing = getItemPricing(item, 'TRANSFER');
                    return (
                      <div key={itemKey} className="pt-3 first:pt-0 flex gap-3 items-center">
                        <div className="w-14 h-14 rounded-xl bg-gray-50 border border-gray-100 flex items-center justify-center shrink-0 overflow-hidden">
                          {item.image ? (
                            <img
                              src={item.image}
                              alt={item.name}
                              className="w-full h-full object-cover"
                            />
                          ) : (
                            <ShoppingBag className="w-6 h-6 text-gray-300 stroke-1" />
                          )}
                        </div>

                        <div className="flex-1 min-w-0">
                          <h4 className="font-bold text-gray-900 text-xs sm:text-sm truncate">
                            {item.name}
                          </h4>

                          {/* Selected Variants Badges */}
                          {(item.selectedSize || item.selectedColor) && (
                            <div className="flex flex-wrap items-center gap-1.5 mt-0.5 mb-1">
                              {item.selectedSize && (
                                <span className="inline-flex items-center text-[10px] font-bold px-1.5 py-0.5 rounded-md bg-violet-50 text-violet-700 border border-violet-100">
                                  Talle: {item.selectedSize}
                                </span>
                              )}
                              {item.selectedColor && (
                                <span className="inline-flex items-center gap-1 text-[10px] font-semibold px-1.5 py-0.5 rounded-md bg-gray-100 text-gray-700 border border-gray-200">
                                  <span
                                    className="w-2 h-2 rounded-full border border-black/10 shrink-0"
                                    style={{ backgroundColor: item.selectedColor.hex }}
                                  />
                                  {item.selectedColor.name}
                                </span>
                              )}
                            </div>
                          )}

                          <div className="flex flex-wrap items-center gap-1.5">
                            {pricing.promotionPercent !== null && (
                              <span className="text-[10px] font-black text-rose-700 bg-rose-50 px-1.5 py-0.2 rounded border border-rose-200/60">
                                {pricing.promotionPercent}% OFF
                              </span>
                            )}
                            {pricing.promotionPercent !== null && (
                              <span className="text-xs font-medium text-gray-500 line-through decoration-2">
                                {formatPrice(pricing.baseUnitPrice)}
                              </span>
                            )}
                            <span className={pricing.promotionPercent !== null
                              ? 'text-sm font-black text-rose-700'
                              : 'text-[11px] text-gray-500'}>
                              {formatPrice(pricing.unitPrice)} {isWeight ? 'x kg' : 'c/u'}
                            </span>
                            {transferPricing.unitPrice < pricing.unitPrice && (
                              <span className="text-[10px] font-bold text-emerald-700 bg-emerald-50 px-1.5 py-0.2 rounded border border-emerald-200/60">
                                Transf:{' '}
                                {transferPricing.promotionPercent !== null && (
                                  <span className="line-through opacity-70">
                                    {formatPrice(transferPricing.baseUnitPrice)}
                                  </span>
                                )}
                                {formatPrice(transferPricing.unitPrice)}
                              </span>
                            )}
                          </div>

                          <p
                            className={`mt-0.5 ${
                              pricing.promotionPercent !== null
                                ? 'text-sm font-black text-rose-700'
                                : 'text-xs font-black'
                            }`}
                            style={pricing.promotionPercent === null
                              ? { color: 'var(--brand-primary, #2563eb)' }
                              : undefined}
                          >
                            {formatPrice(pricing.subtotal)}
                          </p>
                        </div>

                        {/* Stepper + Delete */}
                        <div className="flex items-center gap-1.5 shrink-0">
                          <div className="flex items-center border border-gray-200 rounded-lg bg-gray-50 p-0.5">
                            <button
                              onClick={() => updateQuantity(itemKey, item.quantity - step)}
                              className="w-6 h-6 flex items-center justify-center rounded-md bg-white text-gray-700 hover:bg-gray-100 shadow-2xs transition-colors cursor-pointer"
                              aria-label="Restar"
                            >
                              <Minus className="w-3 h-3" />
                            </button>
                            <span className="text-xs font-bold text-gray-900 px-2 min-w-[28px] text-center">
                              {item.quantity}
                              {isWeight ? 'kg' : ''}
                            </span>
                            <button
                              onClick={() => updateQuantity(itemKey, item.quantity + step)}
                              style={{ backgroundColor: 'var(--brand-primary, #2563eb)' }}
                              className="w-6 h-6 flex items-center justify-center rounded-md text-white hover:brightness-110 shadow-2xs transition-colors cursor-pointer"
                              aria-label="Sumar"
                            >
                              <Plus className="w-3 h-3" />
                            </button>
                          </div>

                          <button
                            onClick={() => removeItem(itemKey)}
                            className="p-1.5 text-gray-400 hover:text-red-600 rounded-lg hover:bg-red-50 transition-colors cursor-pointer"
                            aria-label="Eliminar producto"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>

                {/* Delivery Type Selector */}
                <div className="space-y-2 pt-2 border-t border-gray-100">
                  <label className="text-xs font-bold text-gray-700 uppercase tracking-wider block">
                    Forma de Entrega
                  </label>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => setDeliveryType('PICKUP')}
                      style={
                        deliveryType === 'PICKUP'
                          ? {
                            borderColor: 'var(--brand-primary, #2563eb)',
                            backgroundColor: 'color-mix(in srgb, var(--brand-primary, #2563eb) 8%, transparent)',
                          }
                          : undefined
                      }
                      className={`flex flex-col items-center justify-center p-3 rounded-2xl border text-center transition-all cursor-pointer ${deliveryType === 'PICKUP'
                          ? 'ring-1 shadow-xs'
                          : 'border-gray-200 bg-white hover:bg-gray-50 text-gray-600'
                        }`}
                    >
                      <Store
                        className="w-4 h-4 mb-1"
                        style={deliveryType === 'PICKUP' ? { color: 'var(--brand-primary, #2563eb)' } : undefined}
                      />
                      <span className="text-xs font-bold">Retiro en local</span>
                      <span className="text-[10px] text-gray-500">Gratis</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setDeliveryType('DELIVERY')}
                      style={
                        deliveryType === 'DELIVERY'
                          ? {
                            borderColor: 'var(--brand-primary, #2563eb)',
                            backgroundColor: 'color-mix(in srgb, var(--brand-primary, #2563eb) 8%, transparent)',
                          }
                          : undefined
                      }
                      className={`flex flex-col items-center justify-center p-3 rounded-2xl border text-center transition-all cursor-pointer ${deliveryType === 'DELIVERY'
                          ? 'ring-1 shadow-xs'
                          : 'border-gray-200 bg-white hover:bg-gray-50 text-gray-600'
                        }`}
                    >
                      <Truck
                        className="w-4 h-4 mb-1"
                        style={deliveryType === 'DELIVERY' ? { color: 'var(--brand-primary, #2563eb)' } : undefined}
                      />
                      <span className="text-xs font-bold">Envío a domicilio</span>
                      <span className="text-[10px] text-gray-500">
                        {isFreeShipping ? '¡Gratis!' : formatPrice(shippingFee)}
                      </span>
                    </button>
                  </div>
                </div>

                {/* Customer Checkout Form */}
                <form id="checkout-form" onSubmit={handleSubmitOrder} className="space-y-3 pt-2 border-t border-gray-100">
                  {tenant.mpEnabled && (
                    <fieldset className="space-y-2">
                      <legend className="text-xs font-bold text-gray-700 uppercase tracking-wider">
                        Método de pago
                      </legend>
                      <button
                        type="button"
                        onClick={() => setPaymentMethod('WHATSAPP')}
                        aria-pressed={paymentMethod === 'WHATSAPP'}
                        className={`w-full flex items-center gap-3 p-3 rounded-xl border text-left transition-colors ${
                          paymentMethod === 'WHATSAPP'
                            ? 'border-emerald-500 bg-emerald-50 ring-1 ring-emerald-500'
                            : 'border-gray-200 hover:bg-gray-50'
                        }`}
                      >
                        <MessageCircle className="w-5 h-5 text-emerald-600 shrink-0" />
                        <span>
                          <span className="block text-xs font-bold text-gray-900">
                            Acordar con el Comercio / Efectivo / Transferencia
                          </span>
                          <span className="block text-[11px] text-gray-500">
                            Confirmá los detalles por WhatsApp
                          </span>
                        </span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setPaymentMethod('MERCADOPAGO')}
                        aria-pressed={paymentMethod === 'MERCADOPAGO'}
                        className={`w-full flex items-center gap-3 p-3 rounded-xl border text-left transition-colors ${
                          paymentMethod === 'MERCADOPAGO'
                            ? 'border-sky-500 bg-sky-50 ring-1 ring-sky-500'
                            : 'border-gray-200 hover:bg-gray-50'
                        }`}
                      >
                        <CreditCard className="w-5 h-5 text-sky-700 shrink-0" />
                        <span>
                          <span className="block text-xs font-bold text-gray-900">
                            Pagar Online (Mercado Pago / Tarjeta de Crédito o Débito)
                          </span>
                          <span className="block text-[11px] text-gray-500">
                            Pago seguro con Mercado Pago
                          </span>
                        </span>
                      </button>
                    </fieldset>
                  )}

                  <label className="text-xs font-bold text-gray-700 uppercase tracking-wider block">
                    Datos del Pedido
                  </label>

                  <div>
                    <input
                      type="text"
                      required
                      value={customerName}
                      onChange={(e) => setCustomerName(e.target.value)}
                      placeholder="Nombre y Apellido *"
                      className="w-full px-3.5 py-2.5 text-xs sm:text-sm bg-gray-50 border border-gray-200 rounded-xl focus:bg-white focus:border-gray-400 outline-hidden transition-all"
                    />
                  </div>

                  <div>
                    <input
                      type="tel"
                      required
                      value={customerPhone}
                      onChange={(e) => setCustomerPhone(e.target.value)}
                      placeholder="Teléfono / WhatsApp (Ej: 1123456789) *"
                      className="w-full px-3.5 py-2.5 text-xs sm:text-sm bg-gray-50 border border-gray-200 rounded-xl focus:bg-white focus:border-gray-400 outline-hidden transition-all"
                    />
                  </div>

                  <div>
                    <input
                      type="email"
                      value={customerEmail}
                      onChange={(e) => setCustomerEmail(e.target.value)}
                      placeholder="Email (opcional)"
                      className="w-full px-3.5 py-2.5 text-xs sm:text-sm bg-gray-50 border border-gray-200 rounded-xl focus:bg-white focus:border-gray-400 outline-hidden transition-all"
                    />
                  </div>

                  {deliveryType === 'DELIVERY' && (
                    <div>
                      <input
                        type="text"
                        required
                        value={address}
                        onChange={(e) => setAddress(e.target.value)}
                        placeholder="Dirección completa y piso/depto *"
                        className="w-full px-3.5 py-2.5 text-xs sm:text-sm bg-gray-50 border border-gray-200 rounded-xl focus:bg-white focus:border-gray-400 outline-hidden transition-all"
                      />
                    </div>
                  )}

                  <div>
                    <textarea
                      rows={2}
                      value={notes}
                      onChange={(e) => setNotes(e.target.value)}
                      placeholder="Aclaraciones especiales (horario, timbre, etc.)..."
                      className="w-full px-3.5 py-2.5 text-xs sm:text-sm bg-gray-50 border border-gray-200 rounded-xl focus:bg-white focus:border-gray-400 outline-hidden resize-none transition-all"
                    />
                  </div>
                </form>

                {errorMessage && (
                  <div className="p-3 bg-red-50 border border-red-200 text-red-700 text-xs rounded-xl flex items-start gap-2">
                    <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-red-600" />
                    <span>{errorMessage}</span>
                  </div>
                )}
              </>
            )}
          </div>

          {/* Footer with Totals & Submit */}
          {items.length > 0 && (
            <div className="p-4 sm:p-5 border-t border-gray-100 bg-gray-50/80 space-y-3 z-10">
              <div className="space-y-1.5 text-xs text-gray-600">
                <div className="flex justify-between">
                  <span>Subtotal</span>
                  <span className="font-semibold text-gray-900">{formatPrice(subtotal)}</span>
                </div>
                {deliveryType === 'DELIVERY' && (
                  <div className="flex justify-between">
                    <span>Costo de envío</span>
                    <span className="font-semibold text-gray-900">
                      {isFreeShipping ? (
                        <span className="font-bold" style={{ color: 'var(--brand-primary, #2563eb)' }}>¡Gratis!</span>
                      ) : (
                        formatPrice(shippingFee)
                      )}
                    </span>
                  </div>
                )}
                <div className="flex justify-between text-base font-black text-gray-950 pt-2 border-t border-gray-200">
                  <span>Total</span>
                  <span style={{ color: 'var(--brand-primary, #2563eb)' }}>{formatPrice(total)}</span>
                </div>

                {/* Transfer Discount Highlight Card */}
                {alternateTotal < total && (
                  <div className="mt-2.5 p-2.5 rounded-xl bg-emerald-50 border border-emerald-200/80 text-emerald-950 flex items-center justify-between shadow-2xs">
                    <div className="flex items-center gap-2">
                      <span className="text-base">💰</span>
                      <div>
                        <p className="font-bold text-xs text-emerald-900 leading-tight">
                          {selectedPricingMethod === 'CARD'
                            ? 'Total Transferencia / Efectivo'
                            : 'Total con Mercado Pago / Tarjeta'}
                        </p>
                        <p className="text-[10px] text-emerald-700 font-medium">
                          ¡Ahorrás {formatPrice(total - alternateTotal)}!
                        </p>
                      </div>
                    </div>
                    <span className="font-black text-emerald-800 text-sm">
                      {formatPrice(alternateTotal)}
                    </span>
                  </div>
                )}
              </div>

              <button
                type="submit"
                form="checkout-form"
                disabled={isSubmitting}
                style={{ backgroundColor: 'var(--brand-primary, #2563eb)' }}
                className="w-full py-3.5 px-4 disabled:opacity-50 text-white font-bold rounded-2xl shadow-md hover:shadow-lg transition-all active:scale-98 flex items-center justify-center gap-2 cursor-pointer disabled:cursor-not-allowed hover:brightness-105 text-sm"
              >
                {isSubmitting ? (
                  <>
                    <Loader2 className="w-5 h-5 animate-spin" />
                    <span>
                      {tenant.mpEnabled && paymentMethod === 'MERCADOPAGO'
                        ? 'Redirigiendo a Mercado Pago...'
                        : 'Registrando pedido...'}
                    </span>
                  </>
                ) : (
                  <>
                    {tenant.mpEnabled && paymentMethod === 'MERCADOPAGO'
                      ? <CreditCard className="w-5 h-5" />
                      : <PackageCheck className="w-5 h-5" />}
                    <span>
                      {tenant.mpEnabled && paymentMethod === 'MERCADOPAGO'
                        ? `Pagar Online (${formatPrice(total)})`
                        : `Confirmar Pedido (${formatPrice(total)})`}
                    </span>
                  </>
                )}
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
