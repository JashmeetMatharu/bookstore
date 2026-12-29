import React, { useEffect, useState } from 'react';
import { ChevronLeft, ChevronRight, Search, SlidersHorizontal } from 'lucide-react';
import type { Book, Genre } from '../lib/types';
import { BookCard } from './BookCard';

interface ExploreViewProps {
  genres: Genre[];
  initialQuery: string;
  initialGenre: string;
  wishlistIds: Set<number>;
  onSelectBook: (book: Book) => void;
  onAddToCart: (book: Book) => void;
  onToggleWishlist: (book: Book) => void;
}

export function ExploreView({
  genres,
  initialQuery,
  initialGenre,
  wishlistIds,
  onSelectBook,
  onAddToCart,
  onToggleWishlist,
}: ExploreViewProps) {
  const [query, setQuery] = useState(initialQuery);
  const [genre, setGenre] = useState(initialGenre || 'all');
  const [sort, setSort] = useState('popular');
  const [maxPrice, setMaxPrice] = useState(60);
  const [page, setPage] = useState(1);
  const [books, setBooks] = useState<Book[]>([]);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    setQuery(initialQuery);
    setPage(1);
  }, [initialQuery]);

  useEffect(() => {
    setGenre(initialGenre || 'all');
    setPage(1);
  }, [initialGenre]);

  useEffect(() => {
    let active = true;
    const timer = setTimeout(async () => {
      setLoading(true);
      setError('');
      try {
        const params = new URLSearchParams({
          q: query,
          genre,
          sort,
          maxPrice: String(maxPrice),
          page: String(page),
          pageSize: '9',
        });
        const res = await fetch(`/api/books?${params.toString()}`);
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || 'Failed to load catalogue');
        if (active) {
          setBooks(data.books);
          setTotal(data.total);
          setTotalPages(data.totalPages);
        }
      } catch (err) {
        if (active) setError(err instanceof Error ? err.message : 'Failed to load books.');
      } finally {
        if (active) setLoading(false);
      }
    }, 150);

    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [query, genre, sort, maxPrice, page]);

  const activeGenreName =
    genre === 'all' ? 'All Genres' : genres.find((g) => g.slug === genre)?.name ?? 'Books';

  return (
    <div className="max-w-7xl mx-auto px-6 lg:px-10 py-12 lg:py-16">
      <div className="pb-8 border-b border-[#D4C4A8] flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <p className="text-xs tracking-[0.14em] uppercase text-[#415A77]">The Catalogue</p>
          <h1 className="font-serif text-3xl sm:text-4xl font-semibold text-[#0D1B2A] mt-1">
            {activeGenreName}
          </h1>
          <p className="text-sm text-[#1B263B]/75 mt-1 tabular-nums">
            Showing {books.length} of {total} curated title{total === 1 ? '' : 's'}
          </p>
        </div>

        <div className="flex flex-col sm:flex-row gap-3 w-full md:w-auto">
          <div className="relative flex-1 md:w-72">
            <Search className="w-4 h-4 text-[#415A77] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                setPage(1);
              }}
              placeholder="Title, author, or keyword..."
              className="w-full pl-9 pr-3 py-2.5 rounded-md border border-[#D4C4A8] bg-white/80 text-sm focus:outline-none focus:ring-2 focus:ring-[#415A77]"
            />
          </div>
          <select
            aria-label="Sort books"
            value={sort}
            onChange={(e) => {
              setSort(e.target.value);
              setPage(1);
            }}
            className="px-3 py-2.5 rounded-md border border-[#D4C4A8] bg-white/80 text-sm text-[#0D1B2A] focus:outline-none focus:ring-2 focus:ring-[#415A77]"
          >
            <option value="popular">Most Popular</option>
            <option value="rating">Highest Rated</option>
            <option value="newest">Newest Arrivals</option>
            <option value="price_asc">Price: Low to High</option>
            <option value="price_desc">Price: High to Low</option>
          </select>
        </div>
      </div>

      <div className="mt-8 grid lg:grid-cols-12 gap-10">
        {/* Sidebar Filters */}
        <aside className="lg:col-span-3 space-y-8">
          <div>
            <div className="flex items-center gap-2 text-xs font-semibold tracking-[0.12em] uppercase text-[#0D1B2A] mb-3">
              <SlidersHorizontal className="w-3.5 h-3.5 text-[#415A77]" />
              Price Range
            </div>
            <div className="space-y-2">
              <div className="flex justify-between text-xs text-[#1B263B] tabular-nums">
                <span>$0</span>
                <span>Up to ${maxPrice}</span>
              </div>
              <input
                type="range"
                min={10}
                max={60}
                step={2}
                value={maxPrice}
                onChange={(e) => {
                  setMaxPrice(Number(e.target.value));
                  setPage(1);
                }}
                className="w-full accent-[#415A77]"
              />
            </div>
          </div>

          <div>
            <h3 className="text-xs font-semibold tracking-[0.12em] uppercase text-[#0D1B2A] mb-3">
              Genres (16)
            </h3>
            <div className="flex flex-wrap lg:flex-col gap-1.5 lg:gap-0.5">
              <button
                type="button"
                onClick={() => {
                  setGenre('all');
                  setPage(1);
                }}
                className={`text-left px-3 py-1.5 rounded-md text-sm transition-colors cursor-pointer ${
                  genre === 'all'
                    ? 'bg-[#0D1B2A] text-[#F4F1DE] font-medium'
                    : 'text-[#1B263B] hover:bg-[#EBE6CC]'
                }`}
              >
                All Genres
              </button>
              {genres.map((g) => (
                <button
                  key={g.id}
                  type="button"
                  onClick={() => {
                    setGenre(g.slug);
                    setPage(1);
                  }}
                  className={`flex items-center justify-between text-left px-3 py-1.5 rounded-md text-sm transition-colors cursor-pointer ${
                    genre === g.slug
                      ? 'bg-[#0D1B2A] text-[#F4F1DE] font-medium'
                      : 'text-[#1B263B] hover:bg-[#EBE6CC]'
                  }`}
                >
                  <span>{g.name}</span>
                  <span className="text-xs opacity-65 tabular-nums ml-2">{g.bookCount ?? 0}</span>
                </button>
              ))}
            </div>
          </div>
        </aside>

        {/* Results Grid */}
        <div className="lg:col-span-9">
          {error && (
            <p className="p-4 rounded-md bg-red-50 border border-red-200 text-sm text-red-800 mb-6">
              {error}
            </p>
          )}

          {loading ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-x-8 gap-y-12">
              {Array.from({ length: 6 }).map((_, idx) => (
                <div key={idx} className="space-y-3 animate-pulse">
                  <div className="aspect-[3/4] rounded-md bg-[#D4C4A8]/45" />
                  <div className="h-3 w-20 bg-[#D4C4A8]/45 rounded" />
                  <div className="h-5 w-4/5 bg-[#D4C4A8]/45 rounded" />
                </div>
              ))}
            </div>
          ) : books.length === 0 ? (
            <div className="py-20 text-center rounded-xl border border-[#D4C4A8] bg-[#EBE6CC]/40 space-y-3">
              <h3 className="font-serif text-2xl text-[#0D1B2A]">No titles matched your filters</h3>
              <p className="text-sm text-[#1B263B]/75">
                Try clearing your search or widening the price range.
              </p>
              <button
                type="button"
                onClick={() => {
                  setQuery('');
                  setGenre('all');
                  setMaxPrice(60);
                  setPage(1);
                }}
                className="px-5 py-2 rounded-md bg-[#415A77] text-[#F4F1DE] text-sm font-medium cursor-pointer"
              >
                Reset Filters
              </button>
            </div>
          ) : (
            <>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-x-8 gap-y-12">
                {books.map((book) => (
                  <BookCard
                    key={book.id}
                    book={book}
                    isWishlisted={wishlistIds.has(book.id)}
                    onSelect={onSelectBook}
                    onAddToCart={onAddToCart}
                    onToggleWishlist={onToggleWishlist}
                  />
                ))}
              </div>

              {totalPages > 1 && (
                <div className="mt-12 pt-6 border-t border-[#D4C4A8] flex items-center justify-between">
                  <button
                    type="button"
                    disabled={page <= 1}
                    onClick={() => setPage((p) => Math.max(1, p - 1))}
                    className="inline-flex items-center gap-1 px-4 py-2 rounded-md border border-[#D4C4A8] text-sm hover:bg-[#EBE6CC] disabled:opacity-40 cursor-pointer"
                  >
                    <ChevronLeft className="w-4 h-4" /> Previous
                  </button>
                  <span className="text-sm text-[#1B263B] tabular-nums">
                    Page {page} of {totalPages}
                  </span>
                  <button
                    type="button"
                    disabled={page >= totalPages}
                    onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                    className="inline-flex items-center gap-1 px-4 py-2 rounded-md border border-[#D4C4A8] text-sm hover:bg-[#EBE6CC] disabled:opacity-40 cursor-pointer"
                  >
                    Next <ChevronRight className="w-4 h-4" />
                  </button>
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
