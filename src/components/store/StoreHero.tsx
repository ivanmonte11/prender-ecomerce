'use client';

import React from 'react';
import { ArrowDown, MapPin, Phone, MessageCircle, Truck, Store as StoreIcon, ShieldCheck, CheckCircle2, CreditCard, Sparkles } from 'lucide-react';
import { StoreTenant } from '@/types/store';
import { cleanPhoneNumber, formatPrice } from '@/lib/whatsapp';
import { StorePromoCarousel } from './StorePromoCarousel';

interface StoreHeroProps {
  tenant: StoreTenant;
}

export function StoreHero({ tenant }: StoreHeroProps) {
  const waPhone = cleanPhoneNumber(tenant.phone);

  return (
    <div className="relative bg-white border-b border-gray-100/80 overflow-hidden">
      {/* 1. Fondo Dinámico Ambiental Adaptativo (Capa 1 a 4) */}
      <div
        className="relative h-44 sm:h-60 md:h-72 w-full overflow-hidden transition-all"
        style={{
          backgroundColor: 'var(--brand-secondary, #0f172a)',
        }}
      >
        {tenant.bannerUrl ? (
          <img
            src={tenant.bannerUrl}
            alt={tenant.name}
            className="w-full h-full object-cover object-center"
          />
        ) : (
          <div className="absolute inset-0 overflow-hidden">
            {/* Capa 2: Orbes de Luz Ambiental Desenfocadas */}
            <div
              className="absolute -top-1/2 -right-1/4 w-[500px] h-[500px] sm:w-[700px] sm:h-[700px] rounded-full blur-3xl opacity-25"
              style={{ backgroundColor: 'var(--brand-primary, #2563eb)' }}
            />
            <div
              className="absolute -bottom-1/2 -left-1/4 w-[400px] h-[400px] sm:w-[600px] sm:h-[600px] rounded-full blur-3xl opacity-25"
              style={{ backgroundColor: 'var(--brand-primary, #2563eb)' }}
            />
            {/* Capa 3: Textura de Malla Geométrica */}
            <div className="absolute inset-0 bg-[radial-gradient(rgba(255,255,255,0.12)_1px,transparent_1px)] [background-size:18px_18px]" />
          </div>
        )}

        {/* Capa 4: Gradiente Viñeta Oscuro para Contraste y Legibilidad */}
        <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/20 to-transparent pointer-events-none" />
        <div className="absolute inset-x-0 bottom-0 mx-auto flex max-w-7xl items-end justify-between gap-3 px-4 pb-4 sm:px-6 sm:pb-6 lg:px-8">
          <div className="inline-flex items-center gap-2 rounded-full border border-white/20 bg-black/25 px-3 py-1.5 text-[10px] font-bold uppercase tracking-[0.16em] text-white shadow-sm backdrop-blur-md sm:text-xs">
            <Sparkles className="h-3.5 w-3.5 text-amber-300" />
            <span>Tienda online oficial</span>
          </div>
          <a
            href="#catalogo"
            className="inline-flex shrink-0 items-center gap-2 rounded-full bg-white px-3.5 py-2 text-xs font-bold text-gray-900 shadow-lg transition hover:-translate-y-0.5 hover:bg-gray-100 sm:px-4 sm:text-sm"
          >
            <span>Explorar productos</span>
            <ArrowDown className="h-4 w-4" />
          </a>
        </div>
      </div>

      {/* 2. Contenedor de Información del Comercio */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pb-5">
        <div className="pt-3 sm:pt-0 sm:-mt-16 space-y-4">

          {/* Fila Principal: Logo + Nombre + WhatsApp */}
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">

            {/* Logo e Info Principal */}
            <div className="flex items-center sm:items-end gap-3 sm:gap-4 min-w-0">

              {/* Logo de la Tienda */}
              <div className="relative shrink-0">
                {tenant.logoUrl ? (
                  <img
                    src={tenant.logoUrl}
                    alt={tenant.name}
                    className="h-20 w-20 rounded-2xl object-contain bg-white p-1.5 shadow-xl ring-1 ring-black/10 sm:h-28 sm:w-28 sm:rounded-3xl sm:p-2"
                  />
                ) : (
                  <div
                    style={{
                      background: `linear-gradient(135deg, var(--brand-primary, #2563eb), var(--brand-secondary, #0f172a))`,
                    }}
                    className="h-20 w-20 rounded-2xl text-white flex items-center justify-center font-black text-2xl shadow-xl ring-1 ring-black/10 sm:h-28 sm:w-28 sm:rounded-3xl sm:text-3xl"
                  >
                    {tenant.name.slice(0, 2).toUpperCase()}
                  </div>
                )}

                {/* Badge Verificado de la Plataforma */}
                <div
                  className="absolute -bottom-1 -right-1 bg-cyan-500 text-white p-1 rounded-full ring-2 ring-white shadow-sm"
                  title="Tienda Verificada por Prender"
                >
                  <ShieldCheck className="w-3.5 h-3.5 fill-cyan-500 text-white" />
                </div>
              </div>

              {/* Nombre, Categoría y Dirección */}
              <div className="min-w-0 space-y-1.5">
                <div className="flex items-center gap-2.5 flex-wrap">
                  <h1 className="text-xl sm:text-2xl md:text-3xl font-black text-gray-950 tracking-tight leading-tight">
                    {tenant.name}
                  </h1>
                  {tenant.category && (
                    <span
                      style={{
                        backgroundColor: 'color-mix(in srgb, var(--brand-primary, #2563eb) 12%, transparent)',
                        color: 'var(--brand-primary, #2563eb)',
                        borderColor: 'color-mix(in srgb, var(--brand-primary, #2563eb) 25%, transparent)',
                      }}
                      className="px-2.5 py-0.5 text-[11px] font-bold border rounded-full shrink-0 tracking-wide uppercase"
                    >
                      {tenant.category}
                    </span>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-gray-500 font-medium">
                  {tenant.address && (
                    <div className="flex items-center gap-1.5 min-w-0">
                      <MapPin className="w-3.5 h-3.5 shrink-0" style={{ color: 'var(--brand-primary, #2563eb)' }} />
                      <span className="truncate">{tenant.address}</span>
                    </div>
                  )}
                  {tenant.phone && (
                    <div className="flex items-center gap-1.5">
                      <Phone className="w-3.5 h-3.5 text-gray-400 shrink-0" />
                      <span>{tenant.phone}</span>
                    </div>
                  )}
                </div>
              </div>

            </div>

            {/* Botón WhatsApp */}
            {waPhone && (
              <div className="pt-1 sm:pt-0 shrink-0">
                <a
                  href={`https://wa.me/${waPhone}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-5 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white text-xs sm:text-sm font-bold rounded-xl shadow-md hover:shadow-lg transition-all active:scale-95 cursor-pointer"
                >
                  <MessageCircle className="w-4 h-4 fill-white" />
                  <span>Consultar por WhatsApp</span>
                </a>
              </div>
            )}
          </div>

          {/* Barra Informativa de Servicios */}
          <div className="pt-3 border-t border-gray-100">
            <div className="-mx-4 flex flex-nowrap items-center gap-2 overflow-x-auto px-4 pb-1 no-scrollbar sm:mx-0 sm:flex-wrap sm:overflow-visible sm:px-0">

              <div className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-gray-200 bg-white px-2.5 py-1.5 text-[10px] font-semibold text-gray-700 shadow-xs sm:gap-2 sm:px-3 sm:py-2 sm:text-xs">
                <StoreIcon className="h-4 w-4 shrink-0" style={{ color: 'var(--brand-primary, #2563eb)' }} />
                <span>Retiro local</span>
              </div>

              {tenant.shippingFee !== null && (
                <div className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-1.5 text-[10px] font-semibold text-emerald-800 shadow-xs sm:gap-2 sm:px-3 sm:py-2 sm:text-xs">
                  <Truck className="h-4 w-4 shrink-0 text-emerald-700" />
                  <span>
                    {tenant.freeShippingThreshold && tenant.freeShippingThreshold > 0 ? (
                      <>Gratis desde <strong>{formatPrice(tenant.freeShippingThreshold)}</strong></>
                    ) : tenant.shippingFee === 0 ? (
                      <strong>Envío gratis</strong>
                    ) : (
                      <>Envío <strong>{formatPrice(tenant.shippingFee)}</strong></>
                    )}
                  </span>
                </div>
              )}

              <div className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-gray-200 bg-white px-2.5 py-1.5 text-[10px] font-semibold text-gray-700 shadow-xs sm:gap-2 sm:px-3 sm:py-2 sm:text-xs">
                <CheckCircle2 className="h-4 w-4 shrink-0 text-cyan-600" />
                <span>Pedido directo</span>
              </div>

              {tenant.mpEnabled && (
                <div className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-sky-200 bg-sky-50 px-2.5 py-1.5 text-[10px] font-semibold text-sky-800 shadow-xs sm:gap-2 sm:px-3 sm:py-2 sm:text-xs">
                  <CreditCard className="h-4 w-4 shrink-0 text-sky-700" />
                  <span>Mercado Pago</span>
                </div>
              )}

            </div>
          </div>

          <StorePromoCarousel
            banners={tenant.promoBanners}
            tenantName={tenant.name}
            phone={tenant.phone}
            freeShippingThreshold={tenant.freeShippingThreshold}
            primaryColor={tenant.primaryColor}
            secondaryColor={tenant.secondaryColor}
          />

        </div>
      </div>
    </div>
  );
}