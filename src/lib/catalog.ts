import { asc, desc, eq, inArray } from 'drizzle-orm';
import { db } from '../db/index.ts';
import { authors, bookAuthors, books, genres } from '../db/schema.ts';
import type { Book } from './types.ts';

export function computeFinalPriceCents(priceCents: number, discountPercent: number): number {
  const pct = Math.max(0, Math.min(90, discountPercent || 0));
  return Math.round(priceCents * (1 - pct / 100));
}

export async function fetchEnrichedBooks(bookIds?: number[]): Promise<Book[]> {
  const baseQuery = db
    .select({
      id: books.id,
      title: books.title,
      slug: books.slug,
      isbn: books.isbn,
      genreId: books.genreId,
      genreName: genres.name,
      genreSlug: genres.slug,
      description: books.description,
      publisher: books.publisher,
      publishedYear: books.publishedYear,
      pages: books.pages,
      language: books.language,
      format: books.format,
      priceCents: books.priceCents,
      discountPercent: books.discountPercent,
      stockQuantity: books.stockQuantity,
      coverImage: books.coverImage,
      coverPalette: books.coverPalette,
      coverMotif: books.coverMotif,
      ratingAvg: books.ratingAvg,
      ratingCount: books.ratingCount,
      salesCount: books.salesCount,
      isFeatured: books.isFeatured,
      isBestseller: books.isBestseller,
      isNewArrival: books.isNewArrival,
      isTrending: books.isTrending,
      isStaffPick: books.isStaffPick,
    })
    .from(books)
    .innerJoin(genres, eq(books.genreId, genres.id));

  const rows =
    bookIds && bookIds.length > 0
      ? await baseQuery.where(inArray(books.id, bookIds))
      : await baseQuery.orderBy(desc(books.isFeatured), asc(books.id));

  if (rows.length === 0) return [];

  const targetIds = rows.map((r) => r.id);
  const authorLinks = await db
    .select({
      bookId: bookAuthors.bookId,
      authorId: authors.id,
      authorName: authors.name,
    })
    .from(bookAuthors)
    .innerJoin(authors, eq(bookAuthors.authorId, authors.id))
    .where(inArray(bookAuthors.bookId, targetIds));

  const authorsByBook = new Map<number, Array<{ id: number; name: string }>>();
  for (const link of authorLinks) {
    const list = authorsByBook.get(link.bookId) ?? [];
    list.push({ id: link.authorId, name: link.authorName });
    authorsByBook.set(link.bookId, list);
  }

  return rows.map((r) => ({
    ...r,
    authors: authorsByBook.get(r.id) ?? [],
    finalPriceCents: computeFinalPriceCents(r.priceCents, r.discountPercent),
    ratingAvg: Number(r.ratingAvg) || 0,
  }));
}
