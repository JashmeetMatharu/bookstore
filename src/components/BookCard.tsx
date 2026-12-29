import React from 'react';
import { Heart, ShoppingBag, Star } from 'lucide-react';
import type { Book } from '../lib/types';
import { formatMoney } from '../lib/types';
import { BookCover } from './BookCover';

interface BookCardProps {
  book: Book;
  isWishlisted: boolean;
  onSelect: (book: Book) => void;
  onAddToCart: (book: Book) => void;
  onToggleWishlist: (book: Book) => void;
}

export function BookCard({
  book,
  isWishlisted,
  onSelect,
  onAddToCart,
  onToggleWishlist,
}: BookCardProps) {
  const authorText = book.authors.map((a) => a.name).join(', ') || 'Literary Haven Press';
  const lowStock = book.stockQuantity > 0 && book.stockQuantity <= 6;
  const outOfStock = book.stockQuantity <= 0;

  return (
    <article className="group flex flex-col h-full">
      <div className="relative cursor-pointer" onClick={() => onSelect(book)}>
        <div className="transition-transform duration-300 ease-out group-hover:-translate-y-1">
          <BookCover book={book} />
        </div>
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onToggleWishlist(book);
          }}
          aria-label={isWishlisted ? `Remove ${book.title} from wishlist` : `Save ${book.title} to wishlist`}
          className="absolute top-3 right-3 h-9 w-9 rounded-full bg-[#F4F1DE]/95 text-[#0D1B2A] flex items-center justify-center shadow-sm transition-transform duration-200 hover:scale-105 cursor-pointer"
        >
          <Heart
            className="w-4 h-4"
            fill={isWishlisted ? '#415A77' : 'none'}
            stroke={isWishlisted ? '#415A77' : '#0D1B2A'}
          />
        </button>
      </div>

      <div className="pt-4 flex flex-col flex-1">
        <div className="flex items-center gap-1.5 text-xs text-[#415A77]">
          <span className="truncate">{book.genreName}</span>
          <span aria-hidden="true">·</span>
          <span className="inline-flex items-center gap-1 tabular-nums text-[#0D1B2A]">
            <Star className="w-3 h-3 fill-[#778D7A] stroke-[#778D7A]" />
            {book.ratingAvg.toFixed(1)}
          </span>
          {lowStock && (
            <>
              <span aria-hidden="true">·</span>
              <span className="text-[#778D7A] whitespace-nowrap">{book.stockQuantity} left</span>
            </>
          )}
          {outOfStock && (
            <>
              <span aria-hidden="true">·</span>
              <span className="text-[#0D1B2A]/60 whitespace-nowrap">Sold out</span>
            </>
          )}
        </div>

        <button
          type="button"
          onClick={() => onSelect(book)}
          className="mt-1.5 text-left font-serif text-[1.08rem] font-semibold leading-snug text-[#0D1B2A] hover:text-[#415A77] transition-colors line-clamp-2 cursor-pointer"
        >
          {book.title}
        </button>

        <p className="mt-1 text-sm text-[#1B263B]/75 truncate">{authorText}</p>

        <div className="mt-auto pt-3 flex items-center justify-between gap-2 border-t border-[#D4C4A8]/70">
          <div className="flex items-baseline gap-2 tabular-nums">
            <span className="text-[0.98rem] font-semibold text-[#0D1B2A]">
              {formatMoney(book.finalPriceCents)}
            </span>
            {book.discountPercent > 0 && (
              <span className="text-xs text-[#1B263B]/50 line-through">
                {formatMoney(book.priceCents)}
              </span>
            )}
          </div>

          <button
            type="button"
            disabled={outOfStock}
            onClick={() => onAddToCart(book)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium bg-[#415A77] text-[#F4F1DE] hover:bg-[#1B263B] disabled:opacity-45 disabled:cursor-not-allowed transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <ShoppingBag className="w-3.5 h-3.5" />
            {outOfStock ? 'Unavailable' : 'Add'}
          </button>
        </div>
      </div>
    </article>
  );
}
