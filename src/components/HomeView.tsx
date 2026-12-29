import React, { useState } from 'react';
import { ArrowRight, MessageCircle, Search } from 'lucide-react';
import type { Author, Book, Genre } from '../lib/types';
import { BookCard } from './BookCard';

const HERO_IMAGE = '/src/assets/images/hero_bookstore_haven_1798559025819.jpg';

type CollectionKey = 'featured' | 'bestsellers' | 'newArrivals' | 'trending' | 'staffPicks';

interface HomeViewProps {
  featured: Book[];
  bestsellers: Book[];
  newArrivals: Book[];
  trending: Book[];
  staffPicks: Book[];
  genres: Genre[];
  popularAuthors: Author[];
  wishlistIds: Set<number>;
  onSearchSubmit: (query: string) => void;
  onExploreGenre: (slug: string) => void;
  onSelectBook: (book: Book) => void;
  onAddToCart: (book: Book) => void;
  onToggleWishlist: (book: Book) => void;
  onAskLumi: (prompt?: string) => void;
}

const COLLECTION_TABS: Array<{ key: CollectionKey; label: string }> = [
  { key: 'featured', label: 'Featured' },
  { key: 'bestsellers', label: 'Bestsellers' },
  { key: 'newArrivals', label: 'New Arrivals' },
  { key: 'trending', label: 'Trending' },
  { key: 'staffPicks', label: 'Staff Picks' },
];

export function HomeView({
  featured,
  bestsellers,
  newArrivals,
  trending,
  staffPicks,
  genres,
  popularAuthors,
  wishlistIds,
  onSearchSubmit,
  onExploreGenre,
  onSelectBook,
  onAddToCart,
  onToggleWishlist,
  onAskLumi,
}: HomeViewProps) {
  const [searchText, setSearchText] = useState('');
  const [activeTab, setActiveTab] = useState<CollectionKey>('featured');
  const [newsletterEmail, setNewsletterEmail] = useState('');
  const [newsletterStatus, setNewsletterStatus] = useState<{ ok: boolean; msg: string } | null>(null);

  const collections: Record<CollectionKey, Book[]> = {
    featured,
    bestsellers,
    newArrivals,
    trending,
    staffPicks,
  };

  const displayedBooks = (collections[activeTab] || featured).slice(0, 6);

  const handleNewsletter = async (e: React.FormEvent) => {
    e.preventDefault();
    setNewsletterStatus(null);
    try {
      const res = await fetch('/api/newsletter', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: newsletterEmail }),
      });
      const data = await res.json();
      if (!res.ok) {
        setNewsletterStatus({ ok: false, msg: data.error || 'Could not subscribe.' });
        return;
      }
      setNewsletterStatus({ ok: true, msg: data.message || 'Subscribed.' });
      setNewsletterEmail('');
    } catch {
      setNewsletterStatus({ ok: false, msg: 'Network error. Please try again.' });
    }
  };

  return (
    <div className="paper-grain">
      {/* Editorial Split Hero */}
      <section className="relative bg-[#0D1B2A] text-[#F4F1DE] overflow-hidden">
        <div className="max-w-7xl mx-auto px-6 lg:px-10 py-14 lg:py-20 grid lg:grid-cols-12 gap-10 lg:gap-12 items-stretch">
          <div className="lg:col-span-6 flex flex-col justify-center space-y-6">
            <p className="text-xs tracking-[0.18em] uppercase text-[#D4C4A8]">
              Independent Editorial Bookstore
            </p>
            <h1 className="font-serif text-4xl sm:text-5xl lg:text-[3.5rem] font-semibold leading-[1.1] tracking-tight text-[#F4F1DE]">
              Every Book Opens a New World.
            </h1>
            <p className="text-base sm:text-lg text-[#F4F1DE]/80 leading-relaxed max-w-xl">
              Discover clothbound editions, debut fiction, quiet philosophy, and atmospheric mysteries across sixteen thoughtfully curated genres.
            </p>

            {/* Hero Search Bar */}
            <form
              onSubmit={(e) => {
                e.preventDefault();
                onSearchSubmit(searchText);
              }}
              className="flex flex-col sm:flex-row gap-2.5 max-w-xl pt-2"
            >
              <div className="relative flex-1">
                <Search className="w-4 h-4 text-[#415A77] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  value={searchText}
                  onChange={(e) => setSearchText(e.target.value)}
                  placeholder="Search titles, authors, or genres..."
                  className="w-full pl-10 pr-4 py-3 rounded-md bg-[#F4F1DE] text-[#0D1B2A] placeholder:text-[#415A77]/70 text-sm focus:outline-none focus:ring-2 focus:ring-[#D4C4A8]"
                />
              </div>
              <button
                type="submit"
                className="px-6 py-3 rounded-md bg-[#415A77] text-[#F4F1DE] text-sm font-medium hover:bg-[#778D7A] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                Explore Books
              </button>
            </form>
          </div>

          <div className="lg:col-span-6 relative min-h-[280px] sm:min-h-[360px] lg:min-h-[420px] rounded-xl overflow-hidden border border-[#D4C4A8]/25">
            <img
              src={HERO_IMAGE}
              alt="The Literary Haven reading room and curated shelves"
              referrerPolicy="no-referrer"
              className="h-full w-full object-cover"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-[#0D1B2A]/65 via-transparent to-transparent" />
            <div className="absolute bottom-5 left-5 right-5 flex items-end justify-between gap-4 text-[#F4F1DE]">
              <div>
                <p className="text-xs text-[#D4C4A8]">Seasonal Reading Table</p>
                <p className="font-serif text-lg sm:text-xl font-medium">
                  Autumn &amp; Winter Clothbound Editions
                </p>
              </div>
              <button
                type="button"
                onClick={() => onExploreGenre('all')}
                className="text-xs font-medium text-[#F4F1DE] underline underline-offset-4 hover:text-[#D4C4A8] whitespace-nowrap shrink-0 cursor-pointer"
              >
                View all
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* Curated Collections Switcher */}
      <section className="max-w-7xl mx-auto px-6 lg:px-10 py-16 lg:py-20">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 pb-8 border-b border-[#D4C4A8]">
          <div>
            <p className="text-xs tracking-[0.14em] uppercase text-[#415A77]">Curated Shelves</p>
            <h2 className="font-serif text-3xl sm:text-4xl font-semibold text-[#0D1B2A] mt-1">
              Selections from the House
            </h2>
          </div>

          <div className="flex items-center gap-1 p-1 rounded-lg bg-[#EBE6CC] overflow-x-auto">
            {COLLECTION_TABS.map((tab) => (
              <button
                key={tab.key}
                type="button"
                onClick={() => setActiveTab(tab.key)}
                className={`px-3.5 py-2 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  activeTab === tab.key
                    ? 'bg-[#0D1B2A] text-[#F4F1DE]'
                    : 'text-[#1B263B] hover:bg-[#D4C4A8]/50'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        <div className="mt-10 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-x-8 gap-y-12">
          {displayedBooks.map((book) => (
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

        <div className="mt-12 text-center">
          <button
            type="button"
            onClick={() => onExploreGenre('all')}
            className="inline-flex items-center gap-2 px-6 py-3 rounded-md border border-[#0D1B2A] text-[#0D1B2A] text-sm font-medium hover:bg-[#0D1B2A] hover:text-[#F4F1DE] transition-colors cursor-pointer"
          >
            Browse the Complete Catalogue
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      </section>

      {/* Lumi AI Companion Spotlight */}
      <section className="bg-[#1B263B] text-[#F4F1DE] py-16 lg:py-20">
        <div className="max-w-7xl mx-auto px-6 lg:px-10 grid lg:grid-cols-12 gap-10 items-center">
          <div className="lg:col-span-6 space-y-5">
            <p className="text-xs tracking-[0.16em] uppercase text-[#D4C4A8]">
              Lumi · AI Reading Companion
            </p>
            <h2 className="font-serif text-3xl sm:text-4xl font-semibold leading-tight">
              Not sure what to read next? Ask Lumi.
            </h2>
            <p className="text-[#F4F1DE]/80 leading-relaxed max-w-lg">
              Share your current mood, preferred genre, or budget. Lumi browses our live shelves in real time and recommends books with honest stock availability, pricing, and why each story fits you.
            </p>
            <button
              type="button"
              onClick={() => onAskLumi()}
              className="inline-flex items-center gap-2 px-6 py-3 rounded-md bg-[#D4C4A8] text-[#0D1B2A] text-sm font-semibold hover:bg-[#F4F1DE] transition-colors cursor-pointer"
            >
              <MessageCircle className="w-4 h-4" />
              Open Conversation with Lumi
            </button>
          </div>

          <div className="lg:col-span-6 grid sm:grid-cols-2 gap-4">
            {[
              'Suggest a romantic book with a happy ending.',
              'I am feeling stressed. Recommend a comforting book.',
              'Recommend fantasy books for beginners.',
              'Suggest a slow-burn coastal mystery under $25.',
            ].map((prompt) => (
              <button
                key={prompt}
                type="button"
                onClick={() => onAskLumi(prompt)}
                className="text-left p-5 rounded-lg bg-[#0D1B2A]/60 border border-[#D4C4A8]/25 hover:border-[#D4C4A8] transition-colors flex flex-col justify-between gap-4 cursor-pointer"
              >
                <p className="font-serif text-base leading-snug text-[#F4F1DE]">
                  &ldquo;{prompt}&rdquo;
                </p>
                <span className="text-xs text-[#D4C4A8] inline-flex items-center gap-1">
                  Ask Lumi <ArrowRight className="w-3.5 h-3.5" />
                </span>
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* Explore All 16 Genres + Popular Authors */}
      <section className="max-w-7xl mx-auto px-6 lg:px-10 py-16 lg:py-20 space-y-16">
        <div>
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-6 border-b border-[#D4C4A8]">
            <div>
              <p className="text-xs tracking-[0.14em] uppercase text-[#415A77]">Sixteen Shelves</p>
              <h2 className="font-serif text-3xl font-semibold text-[#0D1B2A] mt-1">
                Explore by Genre
              </h2>
            </div>
            <button
              type="button"
              onClick={() => onExploreGenre('all')}
              className="text-sm font-medium text-[#415A77] hover:text-[#0D1B2A] underline underline-offset-4 cursor-pointer"
            >
              See all genres
            </button>
          </div>

          <div className="mt-8 grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-x-6 gap-y-2">
            {genres.map((genre) => (
              <button
                key={genre.id}
                type="button"
                onClick={() => onExploreGenre(genre.slug)}
                className="group flex items-baseline justify-between py-3.5 border-b border-[#D4C4A8]/70 text-left hover:border-[#0D1B2A] transition-colors cursor-pointer"
              >
                <span className="font-serif text-lg text-[#0D1B2A] group-hover:text-[#415A77] transition-colors">
                  {genre.name}
                </span>
                <span className="text-xs text-[#415A77] tabular-nums">
                  {genre.bookCount ?? 0}
                </span>
              </button>
            ))}
          </div>
        </div>

        {/* Popular Authors */}
        <div>
          <div className="pb-6 border-b border-[#D4C4A8]">
            <p className="text-xs tracking-[0.14em] uppercase text-[#415A77]">Voices on Our Tables</p>
            <h2 className="font-serif text-3xl font-semibold text-[#0D1B2A] mt-1">
              Featured Authors
            </h2>
          </div>
          <div className="mt-8 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-8">
            {popularAuthors.map((author) => (
              <div
                key={author.id}
                className="pb-6 border-b border-[#D4C4A8]/70 flex flex-col justify-between gap-3"
              >
                <div>
                  <p className="text-xs text-[#778D7A]">
                    {author.nationality || 'Author'} · {author.bookCount ?? 0} title{(author.bookCount ?? 0) === 1 ? '' : 's'}
                  </p>
                  <h3 className="font-serif text-xl font-semibold text-[#0D1B2A] mt-1">
                    {author.name}
                  </h3>
                  <p className="text-sm text-[#1B263B]/75 mt-2 leading-relaxed line-clamp-3">
                    {author.bio}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => onSearchSubmit(author.name)}
                  className="text-xs font-medium text-[#415A77] hover:text-[#0D1B2A] inline-flex items-center gap-1 w-fit cursor-pointer"
                >
                  View titles <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            ))}
          </div>
        </div>

        {/* Newsletter Dispatch */}
        <div className="rounded-xl bg-[#EBE6CC] border border-[#D4C4A8] p-8 lg:p-12 flex flex-col lg:flex-row lg:items-center justify-between gap-8">
          <div className="max-w-lg">
            <h2 className="font-serif text-2xl sm:text-3xl font-semibold text-[#0D1B2A]">
              The Weekly Reading Letter
            </h2>
            <p className="text-sm text-[#1B263B]/80 mt-2 leading-relaxed">
              Receive staff notes on new arrivals, clothbound editions, and seasonal book club lists directly in your inbox.
            </p>
          </div>
          <form onSubmit={handleNewsletter} className="w-full lg:max-w-md space-y-2">
            <div className="flex flex-col sm:flex-row gap-2.5">
              <input
                type="email"
                required
                value={newsletterEmail}
                onChange={(e) => setNewsletterEmail(e.target.value)}
                placeholder="you@example.com"
                className="flex-1 px-4 py-3 rounded-md border border-[#D4C4A8] bg-[#F4F1DE] text-sm focus:outline-none focus:ring-2 focus:ring-[#415A77]"
              />
              <button
                type="submit"
                className="px-6 py-3 rounded-md bg-[#0D1B2A] text-[#F4F1DE] text-sm font-medium hover:bg-[#1B263B] whitespace-nowrap cursor-pointer"
              >
                Subscribe
              </button>
            </div>
            {newsletterStatus && (
              <p className={`text-xs ${newsletterStatus.ok ? 'text-[#5C7260]' : 'text-red-700'}`}>
                {newsletterStatus.msg}
              </p>
            )}
          </form>
        </div>
      </section>
    </div>
  );
}
