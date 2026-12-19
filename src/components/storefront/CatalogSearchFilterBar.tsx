import { Search, X } from 'lucide-react';
import { useLanguage } from '../../i18n/LanguageContext';

export type CatalogModeFilter = 'all' | 'services' | 'products';

interface CatalogSearchFilterBarProps {
  searchQuery: string;
  onSearchChange: (value: string) => void;
  modeFilter: CatalogModeFilter;
  onModeFilterChange: (mode: CatalogModeFilter) => void;
  hasServices: boolean;
  hasProducts: boolean;
  categories: string[];
  selectedCategory: string;
  onSelectCategory: (category: string) => void;
  totalMatchingCount: number;
  categoryCounts?: Record<string, number>;
  totalCatalogCount?: number;
}

export function CatalogSearchFilterBar({
  searchQuery,
  onSearchChange,
  modeFilter,
  onModeFilterChange,
  hasServices,
  hasProducts,
  categories,
  selectedCategory,
  onSelectCategory,
  totalMatchingCount,
  categoryCounts,
  totalCatalogCount,
}: CatalogSearchFilterBarProps) {
  const { t } = useLanguage();
  const showModeTabs = hasServices && hasProducts;

  return (
    <div
      aria-label="Search and filter catalog"
      className="bg-white border border-champagne/40 rounded-2xl p-3.5 sm:p-4 space-y-3"
    >
      <div className="flex flex-col sm:flex-row sm:items-center gap-2.5">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-slate absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder={t.search.placeholder}
            aria-label={t.search.placeholder}
            className="w-full min-h-[42px] pl-9 pr-9 rounded-xl bg-cream border border-champagne/45 text-sm text-espresso placeholder:text-slate focus:outline-none focus:border-champagne"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => onSearchChange('')}
              aria-label={t.search.clearFilters}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 w-6 h-6 rounded-md text-slate hover:text-espresso flex items-center justify-center"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        {showModeTabs && (
          <div
            role="group"
            aria-label="Catalog type filter"
            className="inline-flex bg-cream border border-champagne/35 rounded-xl p-1 gap-1 shrink-0"
          >
            {(
              [
                { id: 'all', label: t.search.modeAll },
                { id: 'services', label: t.search.modeServices },
                { id: 'products', label: t.search.modeProducts },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => onModeFilterChange(opt.id)}
                className={`min-h-[34px] px-3 rounded-lg text-xs font-bold transition ${
                  modeFilter === opt.id
                    ? 'bg-espresso text-white'
                    : 'text-slate hover:text-espresso'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        )}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Category filter">
          <button
            type="button"
            onClick={() => onSelectCategory('All')}
            className={`min-h-[34px] px-3 rounded-lg border text-xs font-bold transition ${
              selectedCategory === 'All'
                ? 'bg-sunburst border-champagne text-espresso'
                : 'bg-cream/70 border-champagne/35 text-espresso hover:border-champagne'
            }`}
          >
            {t.search.allCategories}
            {typeof totalCatalogCount === 'number' ? ` (${totalCatalogCount})` : ''}
          </button>
          {categories.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => onSelectCategory(cat)}
              className={`min-h-[34px] px-3 rounded-lg border text-xs font-bold transition ${
                selectedCategory === cat
                  ? 'bg-sunburst border-champagne text-espresso'
                  : 'bg-white border-champagne/35 text-espresso hover:border-champagne'
              }`}
            >
              {cat}
              {categoryCounts && typeof categoryCounts[cat] === 'number'
                ? ` (${categoryCounts[cat]})`
                : ''}
            </button>
          ))}
        </div>

        <span className="text-xs text-slate tabular-nums">
          {t.search.showingCount}: {totalMatchingCount}
        </span>
      </div>
    </div>
  );
}
