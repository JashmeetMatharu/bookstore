import React, { useEffect, useState } from 'react';
import { ArrowLeft, BookmarkPlus, Heart, Minus, Plus, ShoppingBag, Star } from 'lucide-react';
import type { Book, ReadingList, Review } from '../lib/types';
import { formatMoney } from '../lib/types';
import { authFetch } from '../lib/firebase';
import { BookCover } from './BookCover';
import { BookCard } from './BookCard';

interface BookDetailsViewProps {
  bookId: number;
  isSignedIn: boolean;
  wishlistIds: Set<number>;
  readingLists: ReadingList[];
  onBack: () => void;
  onSelectBook: (book: Book) => void;
  onAddToCart: (book: Book, qty: number) => void;
  onToggleWishlist: (book: Book) => void;
  onRefreshDashboard: () => void;
  onSignInRequest: () => void;
}

export function BookDetailsView({
  bookId,
  isSignedIn,
  wishlistIds,
  readingLists,
  onBack,
  onSelectBook,
  onAddToCart,
  onToggleWishlist,
  onRefreshDashboard,
  onSignInRequest,
}: BookDetailsViewProps) {
  const [book, setBook] = useState<Book | null>(null);
  const [reviews, setReviews] = useState<Review[]>([]);
  const [similarBooks, setSimilarBooks] = useState<Book[]>([]);
  const [loading, setLoading] = useState(true);
  const [qty, setQty] = useState(1);

  const [reviewRating, setReviewRating] = useState(5);
  const [reviewTitle, setReviewTitle] = useState('');
  const [reviewComment, setReviewComment] = useState('');
  const [reviewSubmitting, setReviewSubmitting] = useState(false);
  const [reviewMsg, setReviewMsg] = useState('');

  const [selectedListId, setSelectedListId] = useState('');
  const [listMsg, setListMsg] = useState('');

  useEffect(() => {
    let active = true;
    setLoading(true);
    setQty(1);
    setReviewMsg('');
    setListMsg('');
    (async () => {
      try {
        const res = await fetch(`/api/books/${bookId}`);
        const data = await res.json();
        if (active && res.ok) {
          setBook(data.book);
          setReviews(data.reviews || []);
          setSimilarBooks(data.similarBooks || []);
        }
      } finally {
        if (active) setLoading(false);
      }
    })();

    if (isSignedIn) {
      void authFetch('/api/user/recently-viewed', {
        method: 'POST',
        body: JSON.stringify({ bookId }),
      }).catch(() => {});
    }

    return () => {
      active = false;
    };
  }, [bookId, isSignedIn]);

  const handleReviewSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isSignedIn) {
      onSignInRequest();
      return;
    }
    setReviewSubmitting(true);
    setReviewMsg('');
    try {
      const res = await authFetch(`/api/books/${bookId}/reviews`, {
        method: 'POST',
        body: JSON.stringify({ rating: reviewRating, title: reviewTitle, comment: reviewComment }),
      });
      const data = await res.json();
      if (!res.ok) {
        setReviewMsg(data.error || 'Could not save review.');
        return;
      }
      setReviews((prev) => [data.review, ...prev]);
      setReviewTitle('');
      setReviewComment('');
      setReviewMsg('Thank you — your review is now live.');
      onRefreshDashboard();
    } catch {
      setReviewMsg('Failed to submit review.');
    } finally {
      setReviewSubmitting(false);
    }
  };

  const handleAddToList = async () => {
    if (!selectedListId || !book) return;
    setListMsg('');
    try {
      const res = await authFetch(`/api/reading-lists/${selectedListId}/items`, {
        method: 'POST',
        body: JSON.stringify({ bookId: book.id, status: 'Want to Read' }),
      });
      if (res.ok) {
        setListMsg('Saved to reading list.');
        onRefreshDashboard();
      }
    } catch {
      setListMsg('Could not save to list.');
    }
  };

  if (loading) {
    return (
      <div className="max-w-7xl mx-auto px-6 lg:px-10 py-16">
        <div className="grid lg:grid-cols-12 gap-12 animate-pulse">
          <div className="lg:col-span-5 aspect-[3/4] bg-[#D4C4A8]/45 rounded-lg" />
          <div className="lg:col-span-7 space-y-4 pt-4">
            <div className="h-4 w-32 bg-[#D4C4A8]/45 rounded" />
            <div className="h-10 w-3/4 bg-[#D4C4A8]/45 rounded" />
            <div className="h-6 w-1/3 bg-[#D4C4A8]/45 rounded" />
          </div>
        </div>
      </div>
    );
  }

  if (!book) {
    return (
      <div className="max-w-7xl mx-auto px-6 lg:px-10 py-20 text-center space-y-4">
        <h2 className="font-serif text-3xl">Book not found</h2>
        <button
          type="button"
          onClick={onBack}
          className="px-5 py-2.5 rounded-md bg-[#0D1B2A] text-[#F4F1DE] text-sm cursor-pointer"
        >
          Return to Catalogue
        </button>
      </div>
    );
  }

  const isWishlisted = wishlistIds.has(book.id);
  const outOfStock = book.stockQuantity <= 0;

  return (
    <div className="max-w-7xl mx-auto px-6 lg:px-10 py-10 lg:py-16">
      <button
        type="button"
        onClick={onBack}
        className="inline-flex items-center gap-2 text-sm text-[#415A77] hover:text-[#0D1B2A] mb-8 cursor-pointer"
      >
        <ArrowLeft className="w-4 h-4" />
        Back to browsing
      </button>

      {/* Contiguous Purchase Module */}
      <div className="grid lg:grid-cols-12 gap-10 lg:gap-14 items-start">
        <div className="lg:col-span-5 lg:sticky lg:top-24">
          <div className="max-w-md mx-auto">
            <BookCover book={book} />
          </div>
        </div>

        <div className="lg:col-span-7 space-y-6">
          <div>
            <div className="flex items-center gap-2 text-xs text-[#415A77]">
              <span>{book.genreName}</span>
              <span aria-hidden="true">·</span>
              <span>{book.format}</span>
              <span aria-hidden="true">·</span>
              <span>{book.publishedYear}</span>
            </div>
            <h1 className="font-serif text-3xl sm:text-4xl lg:text-5xl font-semibold text-[#0D1B2A] mt-2 leading-tight">
              {book.title}
            </h1>
            <p className="text-lg text-[#1B263B]/80 mt-2">
              by {book.authors.map((a) => a.name).join(', ')}
            </p>
            <div className="flex items-center gap-2 mt-3 text-sm tabular-nums">
              <span className="inline-flex items-center gap-1 font-medium text-[#0D1B2A]">
                <Star className="w-4 h-4 fill-[#778D7A] stroke-[#778D7A]" />
                {book.ratingAvg.toFixed(2)}
              </span>
              <span className="text-[#1B263B]/60">({reviews.length || book.ratingCount} ratings)</span>
            </div>
          </div>

          <div className="pt-4 pb-6 border-y border-[#D4C4A8] flex flex-wrap items-baseline gap-4">
            <span className="text-3xl font-semibold text-[#0D1B2A] tabular-nums">
              {formatMoney(book.finalPriceCents)}
            </span>
            {book.discountPercent > 0 && (
              <>
                <span className="text-lg text-[#1B263B]/50 line-through tabular-nums">
                  {formatMoney(book.priceCents)}
                </span>
                <span className="text-xs font-medium text-[#5C7260]">
                  Save {book.discountPercent}%
                </span>
              </>
            )}
            <span className={`ml-auto text-sm font-medium ${outOfStock ? 'text-red-700' : 'text-[#5C7260]'}`}>
              {outOfStock ? 'Out of stock' : `${book.stockQuantity} copies available`}
            </span>
          </div>

          <p className="text-base text-[#1B263B]/85 leading-relaxed">{book.description}</p>

          {/* Controls */}
          <div className="flex flex-wrap items-center gap-3 pt-2">
            <div className="inline-flex items-center border border-[#D4C4A8] rounded-md bg-white/70">
              <button
                type="button"
                onClick={() => setQty((q) => Math.max(1, q - 1))}
                aria-label="Decrease quantity"
                className="p-3 hover:bg-[#D4C4A8]/35 cursor-pointer"
              >
                <Minus className="w-4 h-4" />
              </button>
              <span className="px-4 text-sm font-semibold tabular-nums">{qty}</span>
              <button
                type="button"
                onClick={() => setQty((q) => Math.min(Math.max(1, book.stockQuantity), q + 1))}
                aria-label="Increase quantity"
                className="p-3 hover:bg-[#D4C4A8]/35 cursor-pointer"
              >
                <Plus className="w-4 h-4" />
              </button>
            </div>

            <button
              type="button"
              disabled={outOfStock}
              onClick={() => onAddToCart(book, qty)}
              className="flex-1 sm:flex-none inline-flex items-center justify-center gap-2 px-8 py-3 rounded-md bg-[#415A77] text-[#F4F1DE] font-medium hover:bg-[#1B263B] disabled:opacity-45 cursor-pointer"
            >
              <ShoppingBag className="w-4 h-4" />
              {outOfStock ? 'Currently Unavailable' : 'Add to Shopping Bag'}
            </button>

            <button
              type="button"
              onClick={() => onToggleWishlist(book)}
              className="inline-flex items-center gap-2 px-5 py-3 rounded-md border border-[#D4C4A8] bg-white/60 text-sm font-medium hover:bg-[#EBE6CC] cursor-pointer"
            >
              <Heart className="w-4 h-4" fill={isWishlisted ? '#415A77' : 'none'} stroke={isWishlisted ? '#415A77' : '#0D1B2A'} />
              {isWishlisted ? 'Saved' : 'Wishlist'}
            </button>
          </div>

          {/* Reading List Add */}
          {isSignedIn && readingLists.length > 0 && (
            <div className="flex flex-wrap items-center gap-2 pt-2">
              <BookmarkPlus className="w-4 h-4 text-[#415A77]" />
              <select
                value={selectedListId}
                onChange={(e) => setSelectedListId(e.target.value)}
                className="px-3 py-2 rounded-md border border-[#D4C4A8] bg-white/75 text-sm"
              >
                <option value="">Save to a reading list...</option>
                {readingLists.map((l) => (
                  <option key={l.id} value={l.id}>
                    {l.name}
                  </option>
                ))}
              </select>
              <button
                type="button"
                disabled={!selectedListId}
                onClick={handleAddToList}
                className="px-4 py-2 rounded-md bg-[#1B263B] text-[#F4F1DE] text-xs font-medium disabled:opacity-40 cursor-pointer"
              >
                Save
              </button>
              {listMsg && <span className="text-xs text-[#5C7260]">{listMsg}</span>}
            </div>
          )}

          {/* Bibliographic details */}
          <dl className="grid grid-cols-2 sm:grid-cols-4 gap-4 pt-6 border-t border-[#D4C4A8] text-sm">
            <div>
              <dt className="text-xs text-[#415A77]">Publisher</dt>
              <dd className="mt-1 font-medium text-[#0D1B2A]">{book.publisher}</dd>
            </div>
            <div>
              <dt className="text-xs text-[#415A77]">Pages</dt>
              <dd className="mt-1 font-medium text-[#0D1B2A] tabular-nums">{book.pages}</dd>
            </div>
            <div>
              <dt className="text-xs text-[#415A77]">Language</dt>
              <dd className="mt-1 font-medium text-[#0D1B2A]">{book.language}</dd>
            </div>
            <div>
              <dt className="text-xs text-[#415A77]">ISBN</dt>
              <dd className="mt-1 font-mono text-xs text-[#0D1B2A]">{book.isbn}</dd>
            </div>
          </dl>
        </div>
      </div>

      {/* Reviews Section */}
      <section className="mt-20 pt-12 border-t border-[#D4C4A8] grid lg:grid-cols-12 gap-12">
        <div className="lg:col-span-5">
          <h2 className="font-serif text-2xl sm:text-3xl font-semibold text-[#0D1B2A]">
            Reader Reviews
          </h2>
          <p className="text-sm text-[#1B263B]/75 mt-2">
            Share your thoughts on this edition with fellow readers.
          </p>

          <form onSubmit={handleReviewSubmit} className="mt-6 space-y-4 p-6 rounded-xl bg-[#EBE6CC]/65 border border-[#D4C4A8]">
            <div>
              <label className="block text-xs font-medium text-[#1B263B] mb-1.5">Your Rating</label>
              <div className="flex gap-1.5">
                {[1, 2, 3, 4, 5].map((star) => (
                  <button
                    key={star}
                    type="button"
                    onClick={() => setReviewRating(star)}
                    className="p-1 cursor-pointer"
                    aria-label={`Rate ${star} stars`}
                  >
                    <Star
                      className="w-5 h-5"
                      fill={star <= reviewRating ? '#778D7A' : 'none'}
                      stroke={star <= reviewRating ? '#778D7A' : '#415A77'}
                    />
                  </button>
                ))}
              </div>
            </div>
            <div>
              <label className="block text-xs font-medium text-[#1B263B] mb-1">Headline</label>
              <input
                value={reviewTitle}
                onChange={(e) => setReviewTitle(e.target.value)}
                placeholder="A quiet masterpiece"
                className="w-full px-3 py-2 rounded-md border border-[#D4C4A8] bg-white/85 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#1B263B] mb-1">Review</label>
              <textarea
                required
                rows={4}
                value={reviewComment}
                onChange={(e) => setReviewComment(e.target.value)}
                placeholder="What stayed with you after finishing this book?"
                className="w-full px-3 py-2 rounded-md border border-[#D4C4A8] bg-white/85 text-sm"
              />
            </div>
            <button
              type="submit"
              disabled={reviewSubmitting}
              className="px-5 py-2.5 rounded-md bg-[#0D1B2A] text-[#F4F1DE] text-sm font-medium hover:bg-[#1B263B] cursor-pointer"
            >
              {isSignedIn ? (reviewSubmitting ? 'Publishing...' : 'Publish Review') : 'Sign in to Review'}
            </button>
            {reviewMsg && <p className="text-xs text-[#5C7260]">{reviewMsg}</p>}
          </form>
        </div>

        <div className="lg:col-span-7 space-y-6">
          {reviews.length === 0 ? (
            <p className="text-sm text-[#1B263B]/70 py-8">
              No reviews yet — be the first reader to share a reflection.
            </p>
          ) : (
            reviews.map((rev) => (
              <div key={rev.id} className="pb-6 border-b border-[#D4C4A8]/80 space-y-2">
                <div className="flex items-center justify-between gap-2 text-xs text-[#415A77]">
                  <span className="font-semibold text-[#0D1B2A] text-sm">{rev.userName}</span>
                  <span>{new Date(rev.createdAt).toLocaleDateString()}</span>
                </div>
                <div className="flex items-center gap-0.5">
                  {Array.from({ length: 5 }).map((_, i) => (
                    <Star
                      key={i}
                      className="w-3.5 h-3.5"
                      fill={i < rev.rating ? '#778D7A' : 'none'}
                      stroke="#778D7A"
                    />
                  ))}
                </div>
                {rev.title && <h4 className="font-serif font-semibold text-base text-[#0D1B2A]">{rev.title}</h4>}
                <p className="text-sm text-[#1B263B]/85 leading-relaxed">{rev.comment}</p>
              </div>
            ))
          )}
        </div>
      </section>

      {/* Similar Books */}
      {similarBooks.length > 0 && (
        <section className="mt-20 pt-12 border-t border-[#D4C4A8]">
          <h2 className="font-serif text-2xl sm:text-3xl font-semibold text-[#0D1B2A] mb-8">
            Readers Also Enjoyed
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-8">
            {similarBooks.map((bk) => (
              <BookCard
                key={bk.id}
                book={bk}
                isWishlisted={wishlistIds.has(bk.id)}
                onSelect={onSelectBook}
                onAddToCart={(selected) => onAddToCart(selected, 1)}
                onToggleWishlist={onToggleWishlist}
              />
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
