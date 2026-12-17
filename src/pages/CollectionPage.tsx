import { ChevronDown, SlidersHorizontal, X } from 'lucide-react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { ProductCard } from '../components/ProductCard';
import { repository } from '../data/repository';
import type { Condition, Gender, Product, SortOption } from '../types';

const CATEGORY_OPTIONS = [
  { label: 'Outerwear', value: 'Outerwear' },
  { label: 'Tops', value: 'Tops' },
  { label: 'Pants / Bottoms', value: 'Bottoms' },
  { label: 'Accessories', value: 'Accessories' },
] as const;

const CONDITION_OPTIONS: Condition[] = ['Mint', 'Gently Worn', 'Distressed'];
const SIZE_OPTIONS = ['S', 'M', 'L', 'XL', 'One Size'] as const;

type AvailabilityFilter = 'all' | 'available' | 'sold';

const AVAILABILITY_OPTIONS: Array<{ label: string; value: AvailabilityFilter }> = [
  { label: 'All', value: 'all' },
  { label: 'Available', value: 'available' },
  { label: 'Sold archive', value: 'sold' },
];

type FilterGroupKey = 'category' | 'condition' | 'size' | 'availability';

interface CategoryMeta {
  title: string;
  intro: string;
}

function formatCategoryLabel(value: string): string {
  const lower = value.trim().toLowerCase();
  if (lower === 'bottoms' || lower === 'pants/bottoms' || lower === 'pants / bottoms') {
    return 'Pants / Bottoms';
  }
  if (lower === 'tops') return 'Tops';
  const match = CATEGORY_OPTIONS.find(
    (opt) => opt.value.toLowerCase() === lower || opt.label.toLowerCase() === lower,
  );
  if (match) return match.label;
  return value.charAt(0).toUpperCase() + value.slice(1);
}

function normalizeConditionParam(raw: string | null): Condition | '' {
  if (!raw) return '';
  const normalized = raw.trim().toLowerCase().replace(/[_-]+/g, ' ');
  if (normalized === 'mint') return 'Mint';
  if (normalized === 'gently worn') return 'Gently Worn';
  if (normalized === 'distressed') return 'Distressed';
  return '';
}

function normalizeAvailabilityParam(raw: string | null): AvailabilityFilter {
  if (!raw) return 'all';
  const normalized = raw.trim().toLowerCase();
  if (normalized === 'available') return 'available';
  if (normalized === 'sold') return 'sold';
  return 'all';
}

function getCollectionMeta(
  categoryParam?: string,
  onlyNew?: boolean,
  searchQuery?: string,
): CategoryMeta {
  if (searchQuery) {
    return {
      title: `Search: "${searchQuery}"`,
      intro: 'Matching one-of-one garments across the archive.',
    };
  }
  if (onlyNew) {
    return {
      title: 'New in',
      intro: 'Freshly sourced silhouettes added to the studio rack.',
    };
  }
  if (categoryParam === 'woman') {
    return {
      title: 'Babes',
      intro: 'Tailored linen, structured denim, and relaxed everyday staples.',
    };
  }
  if (categoryParam === 'man') {
    return {
      title: 'Guys',
      intro: 'Utility outerwear, pleated trousers, and heavyweight cotton.',
    };
  }
  if (categoryParam) {
    const formatted =
      categoryParam.charAt(0).toUpperCase() + categoryParam.slice(1);
    return {
      title: formatted,
      intro: `Curated ${formatted.toLowerCase()} pieces, inspected and one-of-one.`,
    };
  }
  return {
    title: 'Shop all',
    intro: 'Every curated piece currently catalogued in the Lagos archive.',
  };
}

export function CollectionPage() {
  const { category: routeCategory } = useParams<{ category?: string }>();
  const [searchParams, setSearchParams] = useSearchParams();

  const onlyNew = searchParams.get('filter') === 'new';
  const searchQuery = searchParams.get('q') ?? '';
  const urlCategory = searchParams.get('category') ?? '';
  const urlCondition = normalizeConditionParam(searchParams.get('condition'));
  const urlAvailability = normalizeAvailabilityParam(
    searchParams.get('availability'),
  );

  const routeGender: Gender | undefined =
    routeCategory === 'woman' || routeCategory === 'man'
      ? routeCategory
      : undefined;

  const fixedCategory =
    routeCategory && !routeGender ? routeCategory : undefined;

  const [isRefineOpen, setIsRefineOpen] = useState(false);
  const [expandedGroups, setExpandedGroups] = useState<
    Record<FilterGroupKey, boolean>
  >({
    category: !fixedCategory,
    condition: Boolean(fixedCategory),
    size: false,
    availability: false,
  });

  const [selectedCategory, setSelectedCategory] = useState<string>(urlCategory);
  const [selectedCondition, setSelectedCondition] = useState<Condition | ''>(
    urlCondition,
  );
  const [selectedSize, setSelectedSize] = useState<string>('');
  const [availabilityFilter, setAvailabilityFilter] =
    useState<AvailabilityFilter>(urlAvailability);
  const [sort, setSort] = useState<SortOption>('newest');

  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [repoVersion, setRepoVersion] = useState(0);

  useEffect(() => {
    return repository.subscribe(() => {
      setRepoVersion((v) => v + 1);
    });
  }, []);

  useEffect(() => {
    setSelectedCategory(urlCategory);
    setSelectedCondition(urlCondition);
    setAvailabilityFilter(urlAvailability);
    setExpandedGroups({
      category: !fixedCategory,
      condition: Boolean(fixedCategory),
      size: false,
      availability: false,
    });
  }, [
    routeCategory,
    fixedCategory,
    urlCategory,
    urlCondition,
    urlAvailability,
  ]);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setLoadError(null);

    repository
      .listProducts({
        gender: routeGender,
        category: fixedCategory || selectedCategory || undefined,
        condition: selectedCondition || undefined,
        size: selectedSize || undefined,
        availability: availabilityFilter,
        onlyNew,
        search: searchQuery || undefined,
        sort,
      })
      .then((list) => {
        if (active) setProducts(list);
      })
      .catch((err) => {
        if (active) {
          setProducts([]);
          setLoadError(
            err instanceof Error
              ? err.message
              : 'Unable to load catalog from Supabase.',
          );
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [
    routeGender,
    fixedCategory,
    selectedCategory,
    selectedCondition,
    selectedSize,
    availabilityFilter,
    onlyNew,
    searchQuery,
    sort,
    repoVersion,
  ]);

  const meta = getCollectionMeta(routeCategory, onlyNew, searchQuery);

  const toggleGroup = (key: FilterGroupKey) => {
    setExpandedGroups((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const updateCategoryFilter = useCallback(
    (nextValue: string) => {
      setSelectedCategory(nextValue);
      const next = new URLSearchParams(searchParams);
      if (nextValue) next.set('category', nextValue);
      else next.delete('category');
      setSearchParams(next, { replace: true });
    },
    [searchParams, setSearchParams],
  );

  const updateConditionFilter = useCallback(
    (nextValue: Condition | '') => {
      setSelectedCondition(nextValue);
      const next = new URLSearchParams(searchParams);
      if (nextValue) next.set('condition', nextValue);
      else next.delete('condition');
      setSearchParams(next, { replace: true });
    },
    [searchParams, setSearchParams],
  );

  const updateAvailabilityFilter = useCallback(
    (nextValue: AvailabilityFilter) => {
      setAvailabilityFilter(nextValue);
      const next = new URLSearchParams(searchParams);
      if (nextValue !== 'all') next.set('availability', nextValue);
      else next.delete('availability');
      setSearchParams(next, { replace: true });
    },
    [searchParams, setSearchParams],
  );

  const activeChips = useMemo(() => {
    const chips: Array<{ key: string; label: string; onRemove: () => void }> = [];

    if (onlyNew) {
      chips.push({
        key: 'new',
        label: 'New in',
        onRemove: () => {
          const next = new URLSearchParams(searchParams);
          next.delete('filter');
          setSearchParams(next);
        },
      });
    }
    if (searchQuery) {
      chips.push({
        key: 'search',
        label: `Search: ${searchQuery}`,
        onRemove: () => {
          const next = new URLSearchParams(searchParams);
          next.delete('q');
          setSearchParams(next);
        },
      });
    }
    if (selectedCategory) {
      chips.push({
        key: 'category',
        label: formatCategoryLabel(selectedCategory),
        onRemove: () => updateCategoryFilter(''),
      });
    }
    if (selectedCondition) {
      chips.push({
        key: 'condition',
        label: selectedCondition,
        onRemove: () => updateConditionFilter(''),
      });
    }
    if (selectedSize) {
      chips.push({
        key: 'size',
        label: `Size: ${selectedSize}`,
        onRemove: () => setSelectedSize(''),
      });
    }
    if (availabilityFilter !== 'all') {
      chips.push({
        key: 'availability',
        label:
          availabilityFilter === 'available'
            ? 'Available only'
            : 'Sold archive',
        onRemove: () => updateAvailabilityFilter('all'),
      });
    }

    return chips;
  }, [
    onlyNew,
    searchQuery,
    selectedCategory,
    selectedCondition,
    selectedSize,
    availabilityFilter,
    searchParams,
    setSearchParams,
    updateCategoryFilter,
    updateConditionFilter,
    updateAvailabilityFilter,
  ]);

  const clearAllFilters = () => {
    setSelectedCategory('');
    setSelectedCondition('');
    setSelectedSize('');
    setAvailabilityFilter('all');
    if (
      onlyNew ||
      searchQuery ||
      urlCategory ||
      urlCondition ||
      urlAvailability !== 'all'
    ) {
      setSearchParams({});
    }
  };

  const isEmptyNewIn =
    onlyNew &&
    !selectedCategory &&
    !selectedCondition &&
    !selectedSize &&
    availabilityFilter === 'all' &&
    !searchQuery;

  const filterTransitionKey = `${routeCategory ?? 'all'}|${selectedCategory}|${selectedCondition}|${selectedSize}|${availabilityFilter}|${onlyNew}|${searchQuery}|${sort}`;

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8 lg:py-12">
      {/* Header & editorial intro */}
      <header className="pb-6 text-left">
        <h1 className="font-[family-name:var(--font-display)] text-3xl sm:text-4xl font-normal leading-[1.15] text-ink">
          {meta.title}
        </h1>
        <p className="mt-3 max-w-xl text-sm font-normal leading-[1.5] text-muted text-left">
          {meta.intro}
        </p>
      </header>

      {/* Quick condition + availability filter bar */}
      <div className="flex flex-col gap-3 pb-4 lg:flex-row lg:items-center lg:justify-between">
        <div
          role="group"
          aria-label="Filter by condition"
          className="flex flex-wrap items-center gap-2"
        >
          <button
            type="button"
            onClick={() => updateConditionFilter('')}
            aria-pressed={selectedCondition === ''}
            className={`min-h-11 border px-4 py-2 text-xs transition-opacity duration-150 whitespace-nowrap cursor-pointer ${
              selectedCondition === ''
                ? 'border-ink bg-ink text-surface'
                : 'border-line bg-surface text-ink hover:opacity-75'
            }`}
          >
            All
          </button>
          {CONDITION_OPTIONS.map((cond) => {
            const active = selectedCondition === cond;
            return (
              <button
                key={cond}
                type="button"
                onClick={() => updateConditionFilter(active ? '' : cond)}
                aria-pressed={active}
                className={`min-h-11 border px-4 py-2 text-xs transition-opacity duration-150 whitespace-nowrap cursor-pointer ${
                  active
                    ? 'border-ink bg-ink text-surface'
                    : 'border-line bg-surface text-ink hover:opacity-75'
                }`}
              >
                {cond}
              </button>
            );
          })}
        </div>

        <div
          role="group"
          aria-label="Filter by availability"
          className="inline-flex w-fit max-w-full border border-line divide-x divide-line bg-surface"
        >
          {AVAILABILITY_OPTIONS.map((opt) => {
            const active = availabilityFilter === opt.value;
            return (
              <button
                key={opt.value}
                type="button"
                onClick={() =>
                  updateAvailabilityFilter(
                    active && opt.value !== 'all' ? 'all' : opt.value,
                  )
                }
                aria-pressed={active}
                className={`min-h-11 px-3.5 py-2 text-xs transition-colors duration-150 whitespace-nowrap shrink-0 cursor-pointer ${
                  active
                    ? 'bg-ink text-surface'
                    : 'bg-surface text-ink hover:bg-surface-alt'
                }`}
              >
                {opt.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Controls row: Refine + piece count + sort select */}
      <div className="flex items-center justify-between gap-2 border-b border-line py-2.5">
        <div className="flex min-w-0 items-center gap-2.5 sm:gap-4">
          <button
            type="button"
            onClick={() => setIsRefineOpen((prev) => !prev)}
            aria-expanded={isRefineOpen}
            className="inline-flex min-h-11 items-center gap-1.5 px-1 text-xs font-normal text-ink transition-opacity duration-150 hover:opacity-70 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <SlidersHorizontal
              className="h-3.5 w-3.5 text-muted"
              strokeWidth={1.5}
              aria-hidden="true"
            />
            <span>Refine</span>
            {activeChips.length > 0 && (
              <span className="text-muted tabular-nums">
                [{activeChips.length}]
              </span>
            )}
          </button>

          <span className="text-xs font-normal tabular-nums text-muted whitespace-nowrap">
            {products.length} {products.length === 1 ? 'piece' : 'pieces'}
          </span>
        </div>

        <div className="relative shrink-0">
          <label htmlFor="collection-sort" className="sr-only">
            Sort products
          </label>
          <select
            id="collection-sort"
            value={sort}
            onChange={(e) => setSort(e.target.value as SortOption)}
            className="min-h-11 max-w-[132px] min-[400px]:max-w-none appearance-none rounded-none border border-line bg-surface py-2 pl-3 pr-8 font-mono text-xs text-ink focus:border-ink focus:outline-none cursor-pointer"
          >
            <option value="newest">Newest</option>
            <option value="price_asc">Price low to high</option>
            <option value="price_desc">Price high to low</option>
          </select>
          <ChevronDown
            className="pointer-events-none absolute right-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-ink"
            strokeWidth={1.5}
            aria-hidden="true"
          />
        </div>
      </div>

      {/* Collapsible filter panel: all groups collapsed except first, with Show N pieces button */}
      {isRefineOpen && (
        <section
          aria-label="Filter collection"
          className="bg-surface-alt px-4 py-4 sm:px-6 sm:py-6"
        >
          <div className="divide-y divide-line">
            {!fixedCategory && (
              <div>
                <button
                  type="button"
                  onClick={() => toggleGroup('category')}
                  aria-expanded={expandedGroups.category}
                  className="flex min-h-11 w-full items-center justify-between py-2.5 text-left text-xs font-normal text-ink cursor-pointer"
                >
                  <span>Category</span>
                  <ChevronDown
                    className={`h-4 w-4 text-muted transition-transform duration-150 ${
                      expandedGroups.category ? 'rotate-180' : ''
                    }`}
                    strokeWidth={1.5}
                  />
                </button>
                {expandedGroups.category && (
                  <div className="pb-4 pt-1 flex flex-wrap gap-2">
                    {CATEGORY_OPTIONS.map((cat) => {
                      const active =
                        selectedCategory.toLowerCase() ===
                          cat.value.toLowerCase() ||
                        selectedCategory.toLowerCase() ===
                          cat.label.toLowerCase();
                      return (
                        <button
                          key={cat.value}
                          type="button"
                          onClick={() =>
                            updateCategoryFilter(active ? '' : cat.value)
                          }
                          className={`min-h-11 border px-4 py-2 text-xs transition-opacity duration-150 cursor-pointer ${
                            active
                              ? 'border-ink bg-ink text-surface'
                              : 'border-line bg-surface text-ink hover:opacity-75'
                          }`}
                        >
                          {cat.label}
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            )}

            <div>
              <button
                type="button"
                onClick={() => toggleGroup('condition')}
                aria-expanded={expandedGroups.condition}
                className="flex min-h-11 w-full items-center justify-between py-2.5 text-left text-xs font-normal text-ink cursor-pointer"
              >
                <span>Condition</span>
                <ChevronDown
                  className={`h-4 w-4 text-muted transition-transform duration-150 ${
                    expandedGroups.condition ? 'rotate-180' : ''
                  }`}
                  strokeWidth={1.5}
                />
              </button>
              {expandedGroups.condition && (
                <div className="pb-4 pt-1 flex flex-wrap gap-2">
                  {CONDITION_OPTIONS.map((cond) => {
                    const active = selectedCondition === cond;
                    return (
                      <button
                        key={cond}
                        type="button"
                        onClick={() =>
                          updateConditionFilter(active ? '' : cond)
                        }
                        className={`min-h-11 border px-4 py-2 text-xs transition-opacity duration-150 cursor-pointer ${
                          active
                            ? 'border-ink bg-ink text-surface'
                            : 'border-line bg-surface text-ink hover:opacity-75'
                        }`}
                      >
                        {cond}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            <div>
              <button
                type="button"
                onClick={() => toggleGroup('size')}
                aria-expanded={expandedGroups.size}
                className="flex min-h-11 w-full items-center justify-between py-2.5 text-left text-xs font-normal text-ink cursor-pointer"
              >
                <span>Size</span>
                <ChevronDown
                  className={`h-4 w-4 text-muted transition-transform duration-150 ${
                    expandedGroups.size ? 'rotate-180' : ''
                  }`}
                  strokeWidth={1.5}
                />
              </button>
              {expandedGroups.size && (
                <div className="pb-4 pt-1 flex flex-wrap gap-2">
                  {SIZE_OPTIONS.map((size) => {
                    const active = selectedSize === size;
                    return (
                      <button
                        key={size}
                        type="button"
                        onClick={() => setSelectedSize(active ? '' : size)}
                        className={`min-h-11 border px-4 py-2 text-xs transition-opacity duration-150 cursor-pointer ${
                          active
                            ? 'border-ink bg-ink text-surface'
                            : 'border-line bg-surface text-ink hover:opacity-75'
                        }`}
                      >
                        {size}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            <div>
              <button
                type="button"
                onClick={() => toggleGroup('availability')}
                aria-expanded={expandedGroups.availability}
                className="flex min-h-11 w-full items-center justify-between py-2.5 text-left text-xs font-normal text-ink cursor-pointer"
              >
                <span>Availability</span>
                <ChevronDown
                  className={`h-4 w-4 text-muted transition-transform duration-150 ${
                    expandedGroups.availability ? 'rotate-180' : ''
                  }`}
                  strokeWidth={1.5}
                />
              </button>
              {expandedGroups.availability && (
                <div className="pb-4 pt-1 flex flex-wrap gap-2">
                  {AVAILABILITY_OPTIONS.map((opt) => {
                    const active = availabilityFilter === opt.value;
                    return (
                      <button
                        key={opt.value}
                        type="button"
                        onClick={() =>
                          updateAvailabilityFilter(
                            active && opt.value !== 'all' ? 'all' : opt.value,
                          )
                        }
                        aria-pressed={active}
                        className={`min-h-11 border px-4 py-2 text-xs transition-opacity duration-150 cursor-pointer ${
                          active
                            ? 'border-ink bg-ink text-surface'
                            : 'border-line bg-surface text-ink hover:opacity-75'
                        }`}
                      >
                        {opt.value === 'available' ? 'Available only' : opt.label}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          </div>

          <div className="pt-5">
            <button
              type="button"
              onClick={() => setIsRefineOpen(false)}
              className="inline-flex min-h-12 w-full sm:w-auto items-center justify-center bg-ink px-6 py-3 text-sm font-medium text-surface transition-opacity duration-150 hover:opacity-85 cursor-pointer"
            >
              Show {products.length} {products.length === 1 ? 'piece' : 'pieces'}
            </button>
          </div>
        </section>
      )}

      {/* Active filter chips + Clear all */}
      {activeChips.length > 0 && (
        <div className="flex flex-wrap items-center gap-2 pt-4">
          {activeChips.map((chip) => (
            <button
              key={chip.key}
              type="button"
              onClick={chip.onRemove}
              aria-label={`Remove filter ${chip.label}`}
              className="animate-badge-enter inline-flex min-h-11 items-center gap-2 border border-line bg-surface-alt px-3.5 py-2 text-xs text-ink transition-opacity duration-150 hover:opacity-75 cursor-pointer"
            >
              <span>{chip.label}</span>
              <X className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
            </button>
          ))}
          <button
            type="button"
            onClick={clearAllFilters}
            className="inline-flex min-h-11 items-center px-2 text-xs text-muted underline underline-offset-4 hover:text-ink cursor-pointer"
          >
            Clear all
          </button>
        </div>
      )}

      {/* Product Grid */}
      <div className="pt-8">
        {loading ? (
          <div className="grid grid-cols-2 gap-x-4 gap-y-10 sm:grid-cols-3 lg:grid-cols-4 lg:gap-x-6">
            {Array.from({ length: 8 }).map((_, idx) => (
              <div key={idx} className="space-y-3">
                <div className="aspect-[3/4] w-full bg-surface-alt" />
                <div className="h-4 w-3/4 bg-surface-alt" />
                <div className="h-3 w-1/2 bg-surface-alt" />
              </div>
            ))}
          </div>
        ) : loadError ? (
          <div
            role="alert"
            className="border border-line bg-surface-alt px-4 py-4 text-xs leading-[1.5] text-ink text-left"
          >
            {loadError}
          </div>
        ) : products.length === 0 ? (
          <div className="py-14 text-left">
            <p className="font-[family-name:var(--font-display)] text-lg font-normal leading-[1.1] text-ink">
              {isEmptyNewIn
                ? 'No new pieces available right now.'
                : 'No pieces match those filters.'}
            </p>
            <p className="mt-2 text-sm font-normal leading-[1.5] text-muted text-left">
              {isEmptyNewIn
                ? 'Browse the rest of the curated archive while new drops are catalogued.'
                : 'Every garment is one-of-one. Clear the current filters to see all available pieces.'}
            </p>
            {isEmptyNewIn ? (
              <Link
                to="/collection"
                className="btn-press mt-6 inline-flex min-h-12 items-center justify-center bg-ink px-6 py-3 text-sm font-medium text-surface transition-opacity duration-150 hover:opacity-85"
              >
                Shop all pieces
              </Link>
            ) : (
              <button
                type="button"
                onClick={clearAllFilters}
                className="mt-6 inline-flex min-h-12 items-center justify-center bg-ink px-6 py-3 text-sm font-medium text-surface transition-opacity duration-150 hover:opacity-85 cursor-pointer"
              >
                Clear filters
              </button>
            )}
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-x-4 gap-y-10 sm:grid-cols-3 lg:grid-cols-4 lg:gap-x-6">
            {products.map((product) => (
              <ProductCard
                key={product.id}
                product={product}
                transitionKey={filterTransitionKey}
              />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
