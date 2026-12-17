import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { LookbookCarousel } from '../components/LookbookCarousel';
import { ProductCard } from '../components/ProductCard';
import { VideoCarousel } from '../components/VideoCarousel';
import { useStore } from '../context/StoreContext';
import type { Product } from '../types';

export function HomePage() {
  const { products, looks, studioVideos, loading, error } = useStore();

  const activeStudioVideos = useMemo(
    () => studioVideos.filter((video) => video.isActive && Boolean(video.videoUrl)),
    [studioVideos],
  );

  const productsById = useMemo(
    () =>
      products.reduce<Record<string, Product>>((acc, item) => {
        acc[item.id] = item;
        return acc;
      }, {}),
    [products],
  );

  const newArrivals = useMemo(
    () => products.filter((item) => item.featuredOnHome),
    [products],
  );

  return (
    <div className="bg-surface text-ink">
      {/* 1. Edge-to-edge looping studio video carousel */}
      <VideoCarousel videos={activeStudioVideos} />

      {/* 2. Short editorial intro */}
      <section
        data-hero-section
        className="mx-auto max-w-7xl px-4 pt-8 pb-4 sm:px-6 sm:pt-12 sm:pb-6 lg:px-8"
      >
        <div className="max-w-xl text-left">
          <h1 className="font-[family-name:var(--font-display)] text-2xl sm:text-4xl font-normal leading-[1.15] text-ink text-left text-balance">
            Curated Threads. One of One.
          </h1>
          <p className="mt-4 text-sm font-normal leading-[1.5] text-muted text-left">
            Curated thrift for the creatively inclined. Distinctive pieces,
            discovered in Nigeria. Wear something with a story.
          </p>
        </div>

        {error && (
          <p
            role="alert"
            className="mt-6 max-w-2xl border border-line bg-surface-alt px-4 py-3 text-xs leading-[1.5] text-ink text-left"
          >
            {error}
          </p>
        )}
      </section>

      {/* 3. Shop the look */}
      <LookbookCarousel looks={looks} productsById={productsById} />

      {/* 3. New arrivals + single Shop all CTA */}
      <section
        aria-label="New arrivals"
        className="bg-surface pt-10 pb-16 sm:pt-14 sm:pb-20"
      >
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="mb-8 flex items-baseline justify-between gap-4">
            <h2 className="font-[family-name:var(--font-display)] text-2xl sm:text-3xl font-normal leading-[1.15] text-ink">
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
          ) : error ? null : newArrivals.length === 0 ? (
            <p className="text-sm text-muted text-left">
              No pieces are currently featured on the homepage. Browse the full
              collection below.
            </p>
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
