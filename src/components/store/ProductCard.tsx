'use client';

import React, { useState } from 'react';
import { Plus, Minus, ShoppingBag, Package, Scale, Eye, Camera } from 'lucide-react';
import { StoreProduct } from '@/types/store';
import { formatPrice } from '@/lib/whatsapp';
import { getProductImages } from '@/lib/products';
import { useCart } from '@/context/CartContext';
import { ProductDetailModal } from './ProductDetailModal';
import { calculatePromotionalPrice } from '@/lib/discount-promotions';

interface ProductCardProps {
  product: StoreProduct;
}

export function ProductCard({ product }: ProductCardProps) {
  const { addItem, getItemQuantity, updateQuantity } = useCart();
  const [isDetailOpen, setIsDetailOpen] = useState(false);

  const currentCartQty = getItemQuantity(product.id);
  const isWeight = product.saleType === 'weight';
  const step = isWeight ? 0.25 : 1;
  const minQty = isWeight ? 0.25 : 1;

  const productImages = getProductImages(product);
  const imageSrc = productImages[0] || null;
  const promotions = product.discountPromotion ? [product.discountPromotion] : [];
  const listPricing = calculatePromotionalPrice({
    product,
    paymentMethod: 'OTHER',
    promotions,
    quantity: 1,
  });
  const transferPricing = calculatePromotionalPrice({
    product,
    paymentMethod: 'TRANSFER',
    promotions,
    quantity: 1,
  });

  return (
    <>
      <div className="group relative flex flex-col justify-between overflow-hidden rounded-3xl border border-gray-200/80 bg-white shadow-sm transition-all duration-300 hover:-translate-y-1 hover:border-gray-300 hover:shadow-xl">
        
        {/* Top Image Box */}
        <div
          onClick={() => setIsDetailOpen(true)}
          className="relative flex aspect-square w-full cursor-pointer items-center justify-center overflow-hidden bg-gradient-to-br from-gray-50 to-gray-100 transition-colors group-hover:from-gray-100 group-hover:to-gray-50"
        >
          {imageSrc ? (
            <img
              src={imageSrc}
              alt={product.name}
              className="w-full h-full object-cover object-center group-hover:scale-106 transition-transform duration-500 ease-out"
              loading="lazy"
            />
          ) : (
            <div className="flex flex-col items-center justify-center text-gray-300 group-hover:text-gray-400 transition-colors">
              <Package className="w-12 h-12 stroke-1" />
              <span className="text-[10px] text-gray-400 mt-1 font-medium">Sin imagen</span>
            </div>
          )}

          {/* Badges Overlay */}
          <div className="absolute top-2.5 left-2.5 right-2.5 flex items-center justify-between gap-1 pointer-events-none">
            {isWeight ? (
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 text-[10px] font-bold bg-amber-500 text-white rounded-full shadow-xs">
                <Scale className="w-3 h-3" />
                Por Kg
              </span>
            ) : (
              <span className="px-2.5 py-0.5 text-[10px] font-medium bg-black/60 text-white rounded-full backdrop-blur-xs">
                {product.category}
              </span>
            )}

            {/* Quick View hint */}
            <div className="opacity-0 group-hover:opacity-100 transition-all duration-200 bg-white/95 text-gray-800 p-1.5 rounded-full shadow-md">
              <Eye className="w-3.5 h-3.5" />
            </div>
          </div>

          {listPricing.promotionPercent !== null && (
            <span className="absolute top-11 left-2.5 px-2.5 py-1 text-[11px] font-black bg-rose-600 text-white rounded-full shadow-md">
              {listPricing.promotionPercent}% OFF
            </span>
          )}

          {/* Multiple Photos Badge Indicator */}
          {productImages.length > 1 && (
            <div className="absolute bottom-2.5 right-2.5 pointer-events-none flex items-center gap-1 px-2 py-0.5 text-[10px] font-bold bg-black/60 text-white rounded-full backdrop-blur-xs shadow-xs">
              <Camera className="w-3 h-3" />
              <span>{productImages.length}</span>
            </div>
          )}
        </div>

        {/* Info & Price */}
        <div className="flex flex-1 flex-col justify-between gap-3 p-3.5 sm:p-4">
          <div
            onClick={() => setIsDetailOpen(true)}
            className="cursor-pointer space-y-1"
          >
            <h3 className="font-bold text-gray-900 text-sm sm:text-base leading-snug line-clamp-2 group-hover:opacity-85 transition-opacity">
              {product.name}
            </h3>

            {product.description && (
              <p className="text-xs text-gray-500 line-clamp-2 leading-relaxed">
                {product.description}
              </p>
            )}

            {/* Discrete indicator for variants */}
            {(product.hasVariants || (product.sizes && product.sizes.length > 0) || (product.colors && product.colors.length > 0)) && (
              <div className="pt-1 flex items-center gap-1.5">
                <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-violet-700 bg-violet-50 px-2 py-0.5 rounded-md border border-violet-100">
                  <span className="w-1.5 h-1.5 rounded-full bg-violet-500 shrink-0" />
                  Talles / Colores disponibles
                </span>
              </div>
            )}
          </div>

          {/* Pricing & Add to Cart Area */}
          <div className="space-y-2 border-t border-gray-100 pt-3">
            <div className="flex items-end justify-between gap-2">
              <div className="flex min-w-0 flex-1 flex-col items-start">
                <span className="mb-0.5 text-[11px] font-medium leading-none text-gray-400">
                  {isWeight ? 'Precio x kg' : 'Precio'}
                </span>
                {listPricing.promotionPercent !== null && (
                  <span className="text-xs font-medium leading-tight text-gray-500">
                    Antes:{' '}
                    <del className="font-semibold decoration-2">
                      {formatPrice(listPricing.baseUnitPrice)}
                    </del>
                  </span>
                )}
                <span
                  className={`font-black leading-tight tracking-tight ${
                    listPricing.promotionPercent !== null
                      ? 'text-lg sm:text-xl'
                      : 'text-base sm:text-lg'
                  }`}
                  style={{
                    color: listPricing.promotionPercent !== null
                      ? '#be123c'
                      : 'var(--brand-primary, #2563eb)',
                  }}
                >
                  {formatPrice(listPricing.unitPrice)}
                </span>
              </div>

              {/* Action Buttons */}
              <div className="shrink-0">
                {(product.hasVariants || (product.sizes && product.sizes.length > 0) || (product.colors && product.colors.length > 0)) ? (
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      setIsDetailOpen(true);
                    }}
                    style={{ backgroundColor: 'var(--brand-primary, #2563eb)' }}
                    className="flex shrink-0 items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-bold text-white shadow-xs transition-all hover:brightness-105 hover:shadow-md active:scale-95"
                    aria-label="Ver opciones de variantes"
                  >
                    <ShoppingBag className="w-3.5 h-3.5" />
                    <span>{currentCartQty > 0 ? `Elegir (${currentCartQty})` : 'Elegir'}</span>
                  </button>
                ) : currentCartQty > 0 ? (
                  <div
                    style={{
                      borderColor: 'color-mix(in srgb, var(--brand-primary, #2563eb) 25%, transparent)',
                      backgroundColor: 'color-mix(in srgb, var(--brand-primary, #2563eb) 8%, transparent)',
                    }}
                    className="flex items-center gap-1.5 rounded-full border p-0.5 shadow-2xs"
                  >
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        updateQuantity(product.id, currentCartQty - step);
                      }}
                      className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-full bg-white text-gray-800 shadow-2xs transition-colors hover:bg-gray-100"
                      aria-label="Disminuir"
                    >
                      <Minus className="w-3.5 h-3.5" />
                    </button>
                    <span
                      className="min-w-[20px] px-1 text-center text-xs font-black"
                      style={{ color: 'var(--brand-primary, #2563eb)' }}
                    >
                      {currentCartQty}
                    </span>
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        updateQuantity(product.id, currentCartQty + step);
                      }}
                      style={{ backgroundColor: 'var(--brand-primary, #2563eb)' }}
                      className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-full text-white shadow-2xs transition-all hover:brightness-110"
                      aria-label="Aumentar"
                    >
                      <Plus className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ) : (
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      addItem(product, minQty);
                    }}
                    style={{ backgroundColor: 'var(--brand-primary, #2563eb)' }}
                    className="flex cursor-pointer items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-bold text-white shadow-sm transition-all hover:brightness-105 hover:shadow-md active:scale-95"
                    aria-label="Agregar al carrito"
                  >
                    <ShoppingBag className="w-3.5 h-3.5" />
                    <span>Agregar</span>
                  </button>
                )}
              </div>
            </div>

            {/* Transfer price badge if lower than list price */}
            {product.transferPrice !== null && product.transferPrice !== undefined
              && (product.transferPrice < product.price || transferPricing.promotionPercent !== null) ? (
              <span className="inline-flex max-w-full flex-wrap items-center gap-x-1.5 gap-y-0.5 rounded-md border border-emerald-200/70 bg-emerald-50 px-2 py-1 text-[10px] font-bold leading-tight text-emerald-700">
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 shrink-0" />
                <span>Efectivo/Transf:</span>
                {transferPricing.promotionPercent !== null && (
                  <del className="font-medium opacity-70 decoration-2">
                    {formatPrice(transferPricing.baseUnitPrice)}
                  </del>
                )}
                <span className="font-extrabold">{formatPrice(transferPricing.unitPrice)}</span>
              </span>
            ) : null}
          </div>
        </div>
      </div>

      {/* Product Detail Modal */}
      {isDetailOpen && (
        <ProductDetailModal
          product={product}
          onClose={() => setIsDetailOpen(false)}
        />
      )}
    </>
  );
}
