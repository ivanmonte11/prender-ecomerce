'use client';

import React, { useState, useMemo } from 'react';
import { StoreTenant, StoreProduct } from '@/types/store';
import { StoreHeader } from './StoreHeader';
import { StoreHero } from './StoreHero';
import { CategoryFilter } from './CategoryFilter';
import { ProductCard } from './ProductCard';
import { CartDrawer } from './CartDrawer';
import { CreditCard, Search, PackageOpen, ShieldCheck } from 'lucide-react';

interface StoreCatalogProps {
  tenant: StoreTenant & {
    primaryColor?: string | null;
    secondaryColor?: string | null;
  };
  products: StoreProduct[];
}

export function StoreCatalog({ tenant, products }: StoreCatalogProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string | null>(null);

  // Colores por defecto si no vienen configurados desde la DB
  const primaryColor = tenant.primaryColor || '#2563eb'; // Azul por defecto
  const secondaryColor = tenant.secondaryColor || '#0f172a'; // Slate oscuro por defecto

  // Compute category list with product counts
  const categories = useMemo(() => {
    const map = new Map<string, number>();
    products.forEach((p) => {
      const cat = p.category || 'General';
      map.set(cat, (map.get(cat) || 0) + 1);
    });
    return Array.from(map.entries()).map(([name, count]) => ({
      name,
      count,
    }));
  }, [products]);

  // Filter products by search query and category
  const filteredProducts = useMemo(() => {
    return products.filter((product) => {
      const matchesCategory =
        selectedCategory === null ||
        (product.category || 'General').toLowerCase() === selectedCategory.toLowerCase();

      const normalizedQuery = searchQuery.trim().toLowerCase();
      const matchesSearch =
        !normalizedQuery ||
        product.name.toLowerCase().includes(normalizedQuery) ||
        (product.description && product.description.toLowerCase().includes(normalizedQuery)) ||
        (product.category && product.category.toLowerCase().includes(normalizedQuery));

      return matchesCategory && matchesSearch;
    });
  }, [products, selectedCategory, searchQuery]);

  // Group filtered products by category if no specific category is filtered and no search query
  const groupedProducts = useMemo(() => {
    if (selectedCategory !== null || searchQuery.trim() !== '') {
      return null;
    }

    const groups: { [key: string]: StoreProduct[] } = {};
    products.forEach((product) => {
      const cat = product.category || 'General';
      if (!groups[cat]) groups[cat] = [];
      groups[cat].push(product);
    });

    return groups;
  }, [products, selectedCategory, searchQuery]);

  const promotedProductsCount = useMemo(
    () => products.filter((product) => product.discountPromotion).length,
    [products]
  );

  return (
    <div
      style={
        {
          '--brand-primary': primaryColor,
          '--brand-secondary': secondaryColor,
        } as React.CSSProperties
      }
      className="min-h-screen bg-[#f7f8fc] flex flex-col justify-between selection:bg-black selection:text-white"
    >
      <div>
        {/* Navigation / Header */}
        <StoreHeader
          tenant={tenant}
          searchQuery={searchQuery}
          onSearchChange={setSearchQuery}
        />

        {/* Hero Section */}
        <StoreHero tenant={tenant} />

        {/* Category Navigation Pills */}
        <CategoryFilter
          categories={categories}
          selectedCategory={selectedCategory}
          onSelectCategory={setSelectedCategory}
          totalProductsCount={products.length}
        />

        {/* Main Content Area */}
        <main id="catalogo" className="scroll-mt-36 mx-auto max-w-7xl px-4 py-7 sm:scroll-mt-28 sm:px-6 sm:py-10 lg:px-8">
          <div className="mb-6 flex items-end justify-between gap-3 sm:mb-8">
            <div className="min-w-0">
              <p
                className="mb-1.5 text-[10px] font-extrabold uppercase tracking-[0.18em] sm:text-xs"
                style={{ color: 'var(--brand-primary, #2563eb)' }}
              >
                Catálogo oficial
              </p>
              <h2 className="text-xl font-black tracking-tight text-gray-950 sm:text-2xl md:text-3xl">
                {searchQuery.trim()
                  ? 'Encontrá tu próximo favorito'
                  : selectedCategory || 'Descubrí la tienda'}
              </h2>
              <p className="mt-1 text-xs text-gray-500 sm:text-sm">
                Productos seleccionados de {tenant.name}, con stock actualizado.
              </p>
            </div>
            <div className="hidden shrink-0 flex-col items-end gap-1 sm:flex">
              <span className="rounded-full border border-gray-200 bg-white px-3 py-1.5 text-xs font-bold text-gray-700 shadow-xs">
                {filteredProducts.length} {filteredProducts.length === 1 ? 'producto' : 'productos'}
              </span>
              {promotedProductsCount > 0 && (
                <span className="text-[11px] font-semibold text-rose-700">
                  {promotedProductsCount} {promotedProductsCount === 1 ? 'oferta activa' : 'ofertas activas'}
                </span>
              )}
            </div>
          </div>
          {products.length === 0 ? (
            <div className="bg-white rounded-3xl p-12 border border-gray-100 shadow-sm text-center max-w-md mx-auto space-y-4">
              <div className="w-16 h-16 bg-gray-50 text-gray-400 rounded-2xl flex items-center justify-center mx-auto border border-gray-100">
                <PackageOpen className="w-8 h-8 stroke-1" />
              </div>
              <div className="space-y-1">
                <h3 className="font-extrabold text-gray-900 text-lg">Catálogo sin productos</h3>
                <p className="text-xs text-gray-500">
                  Pronto vas a poder encontrar novedades y productos en esta tienda.
                </p>
              </div>
            </div>
          ) : filteredProducts.length === 0 ? (
            <div className="bg-white rounded-3xl p-12 border border-gray-100 shadow-sm text-center max-w-md mx-auto space-y-4">
              <div className="w-16 h-16 bg-amber-50 text-amber-600 rounded-2xl flex items-center justify-center mx-auto border border-amber-200/50">
                <Search className="w-8 h-8 stroke-1.5" />
              </div>
              <div className="space-y-1">
                <h3 className="font-extrabold text-gray-900 text-lg">Sin resultados</h3>
                <p className="text-xs text-gray-500">
                  No encontramos ningún producto que coincida con tu búsqueda.
                </p>
              </div>
              <button
                onClick={() => {
                  setSearchQuery('');
                  setSelectedCategory(null);
                }}
                className="px-4 py-2 bg-gray-100 hover:bg-gray-200/80 text-gray-800 text-xs font-semibold rounded-xl transition-colors cursor-pointer"
              >
                Ver todos los productos
              </button>
            </div>
          ) : groupedProducts ? (
            // Grouped By Category View
            <div className="space-y-10 sm:space-y-12">
              {Object.entries(groupedProducts).map(([categoryName, items]) => (
                <section key={categoryName} className="space-y-4 sm:space-y-5">
                  <div className="flex items-center justify-between border-b border-gray-200/80 pb-3">
                    <div className="flex items-center gap-2.5">
                      <span
                        className="h-6 w-1 rounded-full"
                        style={{ backgroundColor: 'var(--brand-primary, #2563eb)' }}
                      />
                      <h3 className="text-lg sm:text-xl font-black text-gray-950 tracking-tight">
                        {categoryName}
                      </h3>
                      <span className="rounded-full border border-gray-200 bg-white px-2.5 py-0.5 text-[11px] font-bold text-gray-500 shadow-xs">
                        {items.length}
                      </span>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-5 md:grid-cols-4 xl:grid-cols-5">
                    {items.map((product) => (
                      <ProductCard key={product.id} product={product} />
                    ))}
                  </div>
                </section>
              ))}
            </div>
          ) : (
            // Filtered / Search View
            <div className="space-y-6">
              <div className="flex items-center justify-between">
                <h2 className="text-lg sm:text-xl font-extrabold text-gray-900">
                  {selectedCategory ? selectedCategory : 'Resultados de la búsqueda'}
                  <span className="text-xs font-medium text-gray-400 ml-2">
                    ({filteredProducts.length}{' '}
                    {filteredProducts.length === 1 ? 'producto' : 'productos'})
                  </span>
                </h2>
              </div>

              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-5 md:grid-cols-4 xl:grid-cols-5">
                {filteredProducts.map((product) => (
                  <ProductCard key={product.id} product={product} />
                ))}
              </div>
            </div>
          )}
        </main>

      </div>

      {/* Cart Drawer Modal */}
      <CartDrawer tenant={tenant} products={products} />

      {tenant.mpEnabled && (
        <section
          aria-labelledby="online-payments-title"
          className="mx-auto w-full max-w-7xl px-4 pb-8 sm:px-6 sm:pb-10 lg:px-8"
        >
          <div className="flex flex-col gap-5 rounded-3xl border border-sky-100 bg-gradient-to-br from-white via-white to-sky-50/80 p-5 shadow-sm sm:flex-row sm:items-center sm:justify-between sm:gap-8 sm:p-7">
            <div className="flex items-start gap-3.5">
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-sky-100 text-sky-700">
                <ShieldCheck className="h-5 w-5" />
              </div>
              <div>
                <h2 id="online-payments-title" className="text-base font-black tracking-tight text-gray-950 sm:text-lg">
                  También podés pagar online
                </h2>
                <p className="mt-1 max-w-xl text-xs leading-relaxed text-gray-600 sm:text-sm">
                  Pagá con tarjeta de crédito o débito. Tu pago se procesa de forma segura a través de Mercado Pago.
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2" aria-label="Medios de pago online">
              <span className="inline-flex h-10 min-w-16 items-center justify-center rounded-xl border border-gray-200 bg-white px-3 text-lg font-black italic tracking-tight text-[#1434CB] shadow-xs">
                VISA
              </span>
              <span className="inline-flex h-10 items-center justify-center gap-1.5 rounded-xl border border-gray-200 bg-white px-3 shadow-xs">
                <span className="flex -space-x-1.5" aria-hidden="true">
                  <span className="h-4 w-4 rounded-full bg-[#EB001B]/90" />
                  <span className="h-4 w-4 rounded-full bg-[#F79E1B]/90" />
                </span>
                <span className="text-[11px] font-bold tracking-tight text-gray-800">mastercard</span>
              </span>
              <span className="inline-flex h-10 items-center justify-center rounded-xl border border-gray-200 bg-white px-3 shadow-xs">
                <span className="rounded-md bg-[#2E77BC] px-2 py-1 text-[10px] font-black tracking-wide text-white">
                  AMEX
                </span>
              </span>
              <span className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-gray-200 bg-white px-3 text-[11px] font-semibold text-gray-600 shadow-xs">
                <CreditCard className="h-4 w-4 text-gray-500" />
                Otras tarjetas
              </span>
              <span className="inline-flex h-10 items-center gap-2 rounded-xl border border-sky-100 bg-sky-50 px-3 shadow-xs">
                <span className="flex h-5 w-5 items-center justify-center rounded-full bg-sky-600 text-[9px] font-black text-white">
                  MP
                </span>
                <span className="text-xs font-bold text-sky-800">Mercado Pago</span>
              </span>
            </div>
          </div>
        </section>
      )}

      {/* Footer */}
      <footer className="bg-white border-t border-gray-100 py-8 mt-16 text-center text-xs text-gray-400">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-2">
          <p className="text-gray-600 font-semibold">
            {tenant.name} © {new Date().getFullYear()}
          </p>
          <p className="flex items-center justify-center gap-1.5 text-[11px]">
            <span>Potenciado por</span>
            <a
              href="https://prender.store"
              target="_blank"
              rel="noopener noreferrer"
              className="font-black hover:underline"
              style={{ color: 'var(--brand-primary, #2563eb)' }}
            >
              Prender ERP
            </a>
          </p>
        </div>
      </footer>
    </div>
  );
}