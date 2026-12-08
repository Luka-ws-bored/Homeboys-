import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { LookbookCarousel } from '../components/LookbookCarousel';
import { ProductCard } from '../components/ProductCard';
import { repository } from '../data/repository';
import type { Look, Product } from '../types';

export function HomePage() {
  const [products, setProducts] = useState<Product[]>([]);
  const [looks, setLooks] = useState<Look[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    Promise.all([
      repository.listProducts({ sort: 'newest' }),
      repository.listLooks(),
    ])
      .then(([allProducts, allLooks]) => {
        if (!active) return;
        setProducts(allProducts);
        setLooks(allLooks);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const productsById = useMemo(
    () =>
      products.reduce<Record<string, Product>>((acc, item) => {
        acc[item.id] = item;
        return acc;
      }, {}),
    [products],
  );

  const newArrivals = useMemo(
    () => products.filter((item) => item.isNew).slice(0, 4),
    [products],
  );

  return (
    <div className="bg-surface text-ink">
      {/* 1. Short editorial intro */}
      <section
        data-hero-section
        className="mx-auto max-w-7xl px-4 pt-10 pb-4 sm:px-6 sm:pt-14 sm:pb-6 lg:px-8"
      >
        <div className="max-w-xl text-left">
          <h1 className="font-[family-name:var(--font-display)] text-2xl sm:text-4xl font-normal leading-[1.1] tracking-tight text-ink text-left text-balance">
            Curated Threads. One of One.
          </h1>
          <p className="mt-4 text-sm font-normal leading-[1.5] text-muted text-left">
            Curated thrift for the creatively inclined. Distinctive pieces,
            discovered in Nigeria. Wear something with a story.
          </p>
        </div>
      </section>

      {/* 2. Shop the look */}
      <LookbookCarousel looks={looks} productsById={productsById} />

      {/* 3. New arrivals + single Shop all CTA */}
      <section
        aria-label="New arrivals"
        className="bg-surface pt-10 pb-16 sm:pt-14 sm:pb-20"
      >
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="mb-8 flex items-baseline justify-between gap-4">
            <h2 className="font-[family-name:var(--font-display)] text-2xl sm:text-3xl font-normal leading-[1.1] tracking-tight text-ink">
              New arrivals
            </h2>
          </div>

          {loading ? (
            <div className="grid grid-cols-2 gap-x-4 gap-y-10 lg:grid-cols-4 lg:gap-x-6">
              {Array.from({ length: 4 }).map((_, idx) => (
                <div key={idx} className="space-y-3">
                  <div className="aspect-[3/4] w-full bg-surface-alt" />
                  <div className="h-4 w-3/4 bg-surface-alt" />
                  <div className="h-3 w-1/2 bg-surface-alt" />
                </div>
              ))}
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-x-4 gap-y-10 lg:grid-cols-4 lg:gap-x-6">
              {newArrivals.map((product) => (
                <ProductCard key={product.id} product={product} />
              ))}
            </div>
          )}

          <div className="mt-12 flex justify-start sm:justify-center">
            <Link
              to="/collection"
              className="btn-press inline-flex h-14 w-full sm:w-auto items-center justify-center bg-ink px-10 py-4 text-[16px] font-medium text-surface transition-opacity duration-150 hover:opacity-85 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink"
            >
              Shop all
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}
