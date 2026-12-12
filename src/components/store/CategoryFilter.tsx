'use client';

import React from 'react';
import { Layers } from 'lucide-react';

interface CategoryFilterProps {
  categories: { name: string; count: number }[];
  selectedCategory: string | null;
  onSelectCategory: (category: string | null) => void;
  totalProductsCount: number;
}

export function CategoryFilter({
  categories,
  selectedCategory,
  onSelectCategory,
  totalProductsCount,
}: CategoryFilterProps) {
  if (categories.length === 0) return null;

  return (
    <div className="sticky top-[7.25rem] sm:top-[5.5rem] z-30 bg-white/95 backdrop-blur-md border-b border-gray-100 py-2.5 shadow-xs">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center gap-3">
          <span className="hidden shrink-0 text-[10px] font-bold uppercase tracking-[0.16em] text-gray-400 md:block">
            Categorías
          </span>
          <div className="flex min-w-0 items-center gap-2 overflow-x-auto no-scrollbar py-1">
            {/* Botón "Todos" */}
            <button
              onClick={() => onSelectCategory(null)}
              style={
                selectedCategory === null
                  ? {
                      backgroundColor: 'var(--brand-primary, #2563eb)',
                      color: '#ffffff',
                    }
                  : undefined
              }
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full text-xs sm:text-sm font-semibold whitespace-nowrap transition-all cursor-pointer ${
                selectedCategory === null
                  ? 'shadow-sm brightness-100'
                  : 'bg-gray-50 hover:bg-gray-100 text-gray-700 border border-gray-200/80'
              }`}
            >
              <Layers className="w-3.5 h-3.5" />
              <span>Todos</span>
              <span
                className={`ml-1 text-[11px] px-1.5 py-0.2 rounded-full font-bold ${
                  selectedCategory === null
                    ? 'bg-black/20 text-white'
                    : 'bg-gray-200 text-gray-600'
                }`}
              >
                {totalProductsCount}
              </span>
            </button>

            {/* Categorías */}
            {categories.map((cat) => {
              const isSelected = selectedCategory === cat.name;
              return (
                <button
                  key={cat.name}
                  onClick={() => onSelectCategory(cat.name)}
                  style={
                    isSelected
                      ? {
                          backgroundColor: 'var(--brand-primary, #2563eb)',
                          color: '#ffffff',
                        }
                      : undefined
                  }
                  className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-xs sm:text-sm font-semibold whitespace-nowrap transition-all cursor-pointer ${
                    isSelected
                      ? 'shadow-sm'
                      : 'bg-gray-50 hover:bg-gray-100 text-gray-700 border border-gray-200/80'
                  }`}
                >
                  <span>{cat.name}</span>
                  <span
                    className={`ml-1 text-[11px] px-1.5 py-0.2 rounded-full font-bold ${
                      isSelected
                        ? 'bg-black/20 text-white'
                        : 'bg-gray-200 text-gray-600'
                    }`}
                  >
                    {cat.count}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
