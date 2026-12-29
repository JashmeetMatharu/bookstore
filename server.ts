import 'dotenv/config';
import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { createServer as createViteServer } from 'vite';
import { and, asc, desc, eq, ilike, inArray, lt, sql } from 'drizzle-orm';
import { z } from 'zod';
import { db } from './src/db/index.ts';
import {
  authors,
  bookAuthors,
  books,
  cartItems,
  carts,
  chatbotConversations,
  chatbotMessages,
  coupons,
  genres,
  orderItems,
  orders,
  readingListItems,
  readingLists,
  reviews,
  roles,
  subscriptions,
  userPreferences,
  users,
  wishlist,
} from './src/db/schema.ts';
import { runSeedIfNeeded } from './src/db/seed.ts';
import { computeFinalPriceCents, fetchEnrichedBooks } from './src/lib/catalog.ts';
import { askLumiAssistant } from './src/lib/gemini.ts';
import { optionalAuth, requireAdmin, requireAuth, type AuthRequest } from './src/middleware/auth.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
app.use(express.json({ limit: '1mb' }));

// Lazy one-time seed promise (no eager startup pool probes!)
let seedPromise: Promise<void> | null = null;
async function ensureSeeded(): Promise<void> {
  if (!seedPromise) {
    seedPromise = runSeedIfNeeded().catch((err) => {
      seedPromise = null;
      throw err;
    });
  }
  return seedPromise;
}

// Lightweight in-memory rate limiter for Lumi AI endpoint
const chatRateMap = new Map<string, { count: number; resetAt: number }>();
function checkChatRateLimit(key: string): boolean {
  const now = Date.now();
  const windowMs = 60_000;
  const maxPerMin = 15;
  const entry = chatRateMap.get(key);
  if (!entry || now > entry.resetAt) {
    chatRateMap.set(key, { count: 1, resetAt: now + windowMs });
    return true;
  }
  if (entry.count >= maxPerMin) return false;
  entry.count += 1;
  return true;
}

function safeParseIntArray(raw: string | null | undefined): number[] {
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed)
      ? parsed.filter((n): n is number => typeof n === 'number' && Number.isInteger(n))
      : [];
  } catch {
    return [];
  }
}

function slugify(value: string): string {
  return value
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80);
}

async function ensureUserPreferences(userId: number) {
  const existing = await db
    .select()
    .from(userPreferences)
    .where(eq(userPreferences.userId, userId))
    .limit(1);
  if (existing[0]) return existing[0];
  const inserted = await db
    .insert(userPreferences)
    .values({ userId, favoriteGenreIds: '[]', recentlyViewedIds: '[]', newsletterOptIn: true })
    .onConflictDoNothing()
    .returning();
  if (inserted[0]) return inserted[0];
  const fallback = await db
    .select()
    .from(userPreferences)
    .where(eq(userPreferences.userId, userId))
    .limit(1);
  return fallback[0];
}

async function ensureUserCart(userId: number) {
  const existing = await db.select().from(carts).where(eq(carts.userId, userId)).limit(1);
  if (existing[0]) return existing[0];
  const inserted = await db.insert(carts).values({ userId }).onConflictDoNothing().returning();
  if (inserted[0]) return inserted[0];
  const fallback = await db.select().from(carts).where(eq(carts.userId, userId)).limit(1);
  return fallback[0];
}

// Middleware to ensure catalogue is seeded lazily before serving API requests
app.use('/api', async (_req, res, next) => {
  try {
    await ensureSeeded();
    next();
  } catch (err) {
    console.error('Database initialization failed:', err);
    res.status(503).json({ error: 'Database is currently unavailable. Please try again shortly.' });
  }
});

// ======================== PUBLIC CATALOGUE ========================

app.get('/api/home', async (_req, res) => {
  try {
    const [allBooks, allGenres, allAuthors] = await Promise.all([
      fetchEnrichedBooks(),
      db.select().from(genres).orderBy(asc(genres.name)),
      db.select().from(authors).orderBy(desc(authors.featured), asc(authors.name)),
    ]);

    const genreCounts = new Map<number, number>();
    const authorCounts = new Map<number, number>();
    for (const b of allBooks) {
      genreCounts.set(b.genreId, (genreCounts.get(b.genreId) ?? 0) + 1);
      for (const a of b.authors) {
        authorCounts.set(a.id, (authorCounts.get(a.id) ?? 0) + 1);
      }
    }

    res.json({
      featured: allBooks.filter((b) => b.isFeatured).slice(0, 6),
      bestsellers: allBooks.filter((b) => b.isBestseller).slice(0, 6),
      newArrivals: allBooks.filter((b) => b.isNewArrival).slice(0, 6),
      trending: allBooks.filter((b) => b.isTrending).slice(0, 6),
      staffPicks: allBooks.filter((b) => b.isStaffPick).slice(0, 6),
      genres: allGenres.map((g) => ({ ...g, bookCount: genreCounts.get(g.id) ?? 0 })),
      popularAuthors: allAuthors
        .map((a) => ({ ...a, bookCount: authorCounts.get(a.id) ?? 0 }))
        .slice(0, 6),
    });
  } catch (err) {
    console.error('GET /api/home failed:', err);
    res.status(500).json({ error: 'Failed to load homepage collections.' });
  }
});

app.get('/api/genres', async (_req, res) => {
  try {
    const [allGenres, allBooks] = await Promise.all([
      db.select().from(genres).orderBy(asc(genres.name)),
      db.select({ genreId: books.genreId }).from(books),
    ]);
    const counts = new Map<number, number>();
    for (const row of allBooks) counts.set(row.genreId, (counts.get(row.genreId) ?? 0) + 1);
    res.json({
      genres: allGenres.map((g) => ({ ...g, bookCount: counts.get(g.id) ?? 0 })),
    });
  } catch (err) {
    console.error('GET /api/genres failed:', err);
    res.status(500).json({ error: 'Failed to load genres.' });
  }
});

app.get('/api/books', async (req, res) => {
  try {
    const q = typeof req.query['q'] === 'string' ? req.query['q'].trim().toLowerCase() : '';
    const genreSlug = typeof req.query['genre'] === 'string' ? req.query['genre'].trim().toLowerCase() : '';
    const sort = typeof req.query['sort'] === 'string' ? req.query['sort'] : 'popular';
    const minPrice = Number(req.query['minPrice'] ?? 0);
    const maxPrice = Number(req.query['maxPrice'] ?? 999);
    const page = Math.max(1, Number(req.query['page'] ?? 1) || 1);
    const pageSize = Math.min(24, Math.max(4, Number(req.query['pageSize'] ?? 12) || 12));

    let list = await fetchEnrichedBooks();

    if (genreSlug && genreSlug !== 'all') {
      list = list.filter((b) => b.genreSlug === genreSlug);
    }
    if (q) {
      list = list.filter(
        (b) =>
          b.title.toLowerCase().includes(q) ||
          b.genreName.toLowerCase().includes(q) ||
          b.authors.some((a) => a.name.toLowerCase().includes(q)) ||
          b.description.toLowerCase().includes(q)
      );
    }
    if (Number.isFinite(minPrice) && minPrice > 0) {
      list = list.filter((b) => b.finalPriceCents >= Math.round(minPrice * 100));
    }
    if (Number.isFinite(maxPrice) && maxPrice > 0 && maxPrice < 999) {
      list = list.filter((b) => b.finalPriceCents <= Math.round(maxPrice * 100));
    }

    switch (sort) {
      case 'price_asc':
        list.sort((a, b) => a.finalPriceCents - b.finalPriceCents);
        break;
      case 'price_desc':
        list.sort((a, b) => b.finalPriceCents - a.finalPriceCents);
        break;
      case 'rating':
        list.sort((a, b) => b.ratingAvg - a.ratingAvg);
        break;
      case 'newest':
        list.sort((a, b) => b.publishedYear - a.publishedYear || b.id - a.id);
        break;
      case 'popular':
      default:
        list.sort((a, b) => b.salesCount - a.salesCount);
        break;
    }

    const total = list.length;
    const totalPages = Math.max(1, Math.ceil(total / pageSize));
    const safePage = Math.min(page, totalPages);
    const start = (safePage - 1) * pageSize;
    const items = list.slice(start, start + pageSize);

    res.json({ books: items, total, page: safePage, pageSize, totalPages });
  } catch (err) {
    console.error('GET /api/books failed:', err);
    res.status(500).json({ error: 'Failed to load catalogue.' });
  }
});

app.get('/api/books/:id', async (req, res) => {
  try {
    const bookId = Number(req.params.id);
    if (!Number.isInteger(bookId) || bookId <= 0) {
      res.status(400).json({ error: 'Invalid book ID.' });
      return;
    }
    const found = await fetchEnrichedBooks([bookId]);
    const book = found[0];
    if (!book) {
      res.status(404).json({ error: 'Book not found.' });
      return;
    }

    const bookReviews = await db
      .select({
        id: reviews.id,
        bookId: reviews.bookId,
        userId: reviews.userId,
        userName: users.fullName,
        rating: reviews.rating,
        title: reviews.title,
        comment: reviews.comment,
        isApproved: reviews.isApproved,
        createdAt: reviews.createdAt,
      })
      .from(reviews)
      .innerJoin(users, eq(reviews.userId, users.id))
      .where(and(eq(reviews.bookId, bookId), eq(reviews.isApproved, true)))
      .orderBy(desc(reviews.createdAt));

    const allBooks = await fetchEnrichedBooks();
    const similarBooks = allBooks
      .filter((b) => b.id !== book.id && (b.genreId === book.genreId || b.authors.some((a) => book.authors.some((ba) => ba.id === a.id))))
      .slice(0, 4);

    res.json({ book, reviews: bookReviews, similarBooks });
  } catch (err) {
    console.error('GET /api/books/:id failed:', err);
    res.status(500).json({ error: 'Failed to load book details.' });
  }
});

const newsletterSchema = z.object({ email: z.string().email().max(180) });
app.post('/api/newsletter', async (req, res) => {
  const parsed = newsletterSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Please enter a valid email address.' });
    return;
  }
  try {
    await db
      .insert(subscriptions)
      .values({ email: parsed.data.email.trim().toLowerCase() })
      .onConflictDoNothing();
    res.json({ ok: true, message: 'Welcome to The Literary Haven dispatch.' });
  } catch (err) {
    console.error('POST /api/newsletter failed:', err);
    res.status(500).json({ error: 'Could not subscribe at the moment.' });
  }
});

// ======================== AUTH & USER PROFILE ========================

app.get('/api/auth/me', requireAuth, async (req: AuthRequest, res) => {
  try {
    const dbUser = req.dbUser!;
    const prefs = await ensureUserPreferences(dbUser.id);
    res.json({
      user: {
        id: dbUser.id,
        uid: dbUser.uid,
        email: dbUser.email,
        username: dbUser.username,
        fullName: dbUser.fullName,
        avatarUrl: dbUser.avatarUrl,
        bio: dbUser.bio,
        roleName: dbUser.roleName,
        favoriteGenreIds: safeParseIntArray(prefs.favoriteGenreIds),
        recentlyViewedIds: safeParseIntArray(prefs.recentlyViewedIds),
        newsletterOptIn: prefs.newsletterOptIn,
      },
    });
  } catch (err) {
    console.error('GET /api/auth/me failed:', err);
    res.status(500).json({ error: 'Failed to load profile.' });
  }
});

const profileUpdateSchema = z.object({
  fullName: z.string().min(2).max(120),
  username: z.string().min(3).max(40).regex(/^[a-zA-Z0-9_]+$/),
  bio: z.string().max(400).optional(),
  favoriteGenreIds: z.array(z.number().int().positive()).max(16).optional(),
  newsletterOptIn: z.boolean().optional(),
});

app.put('/api/user/profile', requireAuth, async (req: AuthRequest, res) => {
  const parsed = profileUpdateSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Please check your profile fields (username: letters, numbers, underscore).' });
    return;
  }
  try {
    const dbUser = req.dbUser!;
    await db
      .update(users)
      .set({
        fullName: parsed.data.fullName.trim(),
        username: parsed.data.username.trim().toLowerCase(),
        bio: (parsed.data.bio ?? '').trim(),
        updatedAt: new Date(),
      })
      .where(eq(users.id, dbUser.id));

    await ensureUserPreferences(dbUser.id);
    if (parsed.data.favoriteGenreIds !== undefined || parsed.data.newsletterOptIn !== undefined) {
      await db
        .update(userPreferences)
        .set({
          ...(parsed.data.favoriteGenreIds !== undefined
            ? { favoriteGenreIds: JSON.stringify(parsed.data.favoriteGenreIds) }
            : {}),
          ...(parsed.data.newsletterOptIn !== undefined
            ? { newsletterOptIn: parsed.data.newsletterOptIn }
            : {}),
          updatedAt: new Date(),
        })
        .where(eq(userPreferences.userId, dbUser.id));
    }

    res.json({ ok: true });
  } catch (err) {
    console.error('PUT /api/user/profile failed:', err);
    res.status(400).json({ error: 'Could not update profile. That username may already be in use.' });
  }
});

app.post('/api/user/recently-viewed', requireAuth, async (req: AuthRequest, res) => {
  const bookId = Number(req.body?.bookId);
  if (!Number.isInteger(bookId) || bookId <= 0) {
    res.status(400).json({ error: 'Invalid bookId' });
    return;
  }
  try {
    const prefs = await ensureUserPreferences(req.dbUser!.id);
    const current = safeParseIntArray(prefs.recentlyViewedIds).filter((id) => id !== bookId);
    const next = [bookId, ...current].slice(0, 8);
    await db
      .update(userPreferences)
      .set({ recentlyViewedIds: JSON.stringify(next), updatedAt: new Date() })
      .where(eq(userPreferences.userId, req.dbUser!.id));
    res.json({ ok: true });
  } catch (err) {
    console.error('POST /api/user/recently-viewed failed:', err);
    res.status(500).json({ error: 'Failed to track recently viewed book.' });
  }
});

app.get('/api/user/dashboard', requireAuth, async (req: AuthRequest, res) => {
  try {
    const userId = req.dbUser!.id;
    const prefs = await ensureUserPreferences(userId);
    const favIds = safeParseIntArray(prefs.favoriteGenreIds);
    const recentIds = safeParseIntArray(prefs.recentlyViewedIds);

    const [wishRows, userOrders, userReviews, listsRows, allBooks] = await Promise.all([
      db.select({ bookId: wishlist.bookId }).from(wishlist).where(eq(wishlist.userId, userId)).orderBy(desc(wishlist.createdAt)),
      db.select().from(orders).where(eq(orders.userId, userId)).orderBy(desc(orders.createdAt)),
      db
        .select({
          id: reviews.id,
          bookId: reviews.bookId,
          bookTitle: books.title,
          userId: reviews.userId,
          rating: reviews.rating,
          title: reviews.title,
          comment: reviews.comment,
          isApproved: reviews.isApproved,
          createdAt: reviews.createdAt,
        })
        .from(reviews)
        .innerJoin(books, eq(reviews.bookId, books.id))
        .where(eq(reviews.userId, userId))
        .orderBy(desc(reviews.createdAt)),
      db.select().from(readingLists).where(eq(readingLists.userId, userId)).orderBy(desc(readingLists.createdAt)),
      fetchEnrichedBooks(),
    ]);

    const bookMap = new Map(allBooks.map((b) => [b.id, b]));
    const wishlistBooks = wishRows.map((w) => bookMap.get(w.bookId)).filter(Boolean);
    const recentlyViewed = recentIds.map((id) => bookMap.get(id)).filter(Boolean);
    const recommended =
      favIds.length > 0
        ? allBooks.filter((b) => favIds.includes(b.genreId)).slice(0, 6)
        : allBooks.filter((b) => b.isStaffPick).slice(0, 6);

    const orderIds = userOrders.map((o) => o.id);
    const oItems = orderIds.length
      ? await db.select().from(orderItems).where(inArray(orderItems.orderId, orderIds))
      : [];
    const itemsByOrder = new Map<number, typeof oItems>();
    for (const item of oItems) {
      const arr = itemsByOrder.get(item.orderId) ?? [];
      arr.push(item);
      itemsByOrder.set(item.orderId, arr);
    }

    const listIds = listsRows.map((l) => l.id);
    const rlItems = listIds.length
      ? await db.select().from(readingListItems).where(inArray(readingListItems.listId, listIds))
      : [];
    const itemsByList = new Map<number, Array<{ id: number; bookId: number; status: string; book: (typeof allBooks)[number] }>>();
    for (const row of rlItems) {
      const bk = bookMap.get(row.bookId);
      if (!bk) continue;
      const arr = itemsByList.get(row.listId) ?? [];
      arr.push({ id: row.id, bookId: row.bookId, status: row.status, book: bk });
      itemsByList.set(row.listId, arr);
    }

    res.json({
      wishlist: wishlistBooks,
      recentlyViewed,
      recommended,
      orders: userOrders.map((o) => ({ ...o, items: itemsByOrder.get(o.id) ?? [] })),
      reviews: userReviews.map((r) => ({ ...r, userName: req.dbUser!.fullName })),
      readingLists: listsRows.map((l) => ({ ...l, items: itemsByList.get(l.id) ?? [] })),
      favoriteGenreIds: favIds,
    });
  } catch (err) {
    console.error('GET /api/user/dashboard failed:', err);
    res.status(500).json({ error: 'Failed to load reading dashboard.' });
  }
});

// ======================== WISHLIST ========================

app.get('/api/wishlist', requireAuth, async (req: AuthRequest, res) => {
  try {
    const rows = await db
      .select({ bookId: wishlist.bookId })
      .from(wishlist)
      .where(eq(wishlist.userId, req.dbUser!.id))
      .orderBy(desc(wishlist.createdAt));
    const bookIds = rows.map((r) => r.bookId);
    const booksList = bookIds.length ? await fetchEnrichedBooks(bookIds) : [];
    res.json({ bookIds, books: booksList });
  } catch (err) {
    console.error('GET /api/wishlist failed:', err);
    res.status(500).json({ error: 'Failed to load wishlist.' });
  }
});

app.post('/api/wishlist', requireAuth, async (req: AuthRequest, res) => {
  const bookId = Number(req.body?.bookId);
  if (!Number.isInteger(bookId) || bookId <= 0) {
    res.status(400).json({ error: 'Invalid book ID.' });
    return;
  }
  try {
    await db
      .insert(wishlist)
      .values({ userId: req.dbUser!.id, bookId })
      .onConflictDoNothing();
    res.json({ ok: true });
  } catch (err) {
    console.error('POST /api/wishlist failed:', err);
    res.status(500).json({ error: 'Failed to update wishlist.' });
  }
});

app.delete('/api/wishlist/:bookId', requireAuth, async (req: AuthRequest, res) => {
  const bookId = Number(req.params.bookId);
  if (!Number.isInteger(bookId) || bookId <= 0) {
    res.status(400).json({ error: 'Invalid book ID.' });
    return;
  }
  try {
    await db
      .delete(wishlist)
      .where(and(eq(wishlist.userId, req.dbUser!.id), eq(wishlist.bookId, bookId)));
    res.json({ ok: true });
  } catch (err) {
    console.error('DELETE /api/wishlist/:bookId failed:', err);
    res.status(500).json({ error: 'Failed to remove from wishlist.' });
  }
});

// ======================== READING LISTS ========================

app.post('/api/reading-lists', requireAuth, async (req: AuthRequest, res) => {
  const schema = z.object({
    name: z.string().min(2).max(80),
    description: z.string().max(240).optional(),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Please provide a reading list name.' });
    return;
  }
  try {
    const inserted = await db
      .insert(readingLists)
      .values({
        userId: req.dbUser!.id,
        name: parsed.data.name.trim(),
        description: (parsed.data.description ?? '').trim(),
      })
      .returning();
    res.status(201).json({ list: { ...inserted[0], items: [] } });
  } catch (err) {
    console.error('POST /api/reading-lists failed:', err);
    res.status(500).json({ error: 'Failed to create reading list.' });
  }
});

app.delete('/api/reading-lists/:listId', requireAuth, async (req: AuthRequest, res) => {
  const listId = Number(req.params.listId);
  if (!Number.isInteger(listId) || listId <= 0) {
    res.status(400).json({ error: 'Invalid list ID.' });
    return;
  }
  try {
    await db
      .delete(readingLists)
      .where(and(eq(readingLists.id, listId), eq(readingLists.userId, req.dbUser!.id)));
    res.json({ ok: true });
  } catch (err) {
    console.error('DELETE /api/reading-lists/:listId failed:', err);
    res.status(500).json({ error: 'Failed to delete reading list.' });
  }
});

app.post('/api/reading-lists/:listId/items', requireAuth, async (req: AuthRequest, res) => {
  const listId = Number(req.params.listId);
  const bookId = Number(req.body?.bookId);
  const status = typeof req.body?.status === 'string' ? req.body.status : 'Want to Read';
  if (!Number.isInteger(listId) || !Number.isInteger(bookId) || listId <= 0 || bookId <= 0) {
    res.status(400).json({ error: 'Invalid list or book ID.' });
    return;
  }
  try {
    const owner = await db
      .select()
      .from(readingLists)
      .where(and(eq(readingLists.id, listId), eq(readingLists.userId, req.dbUser!.id)))
      .limit(1);
    if (!owner[0]) {
      res.status(404).json({ error: 'Reading list not found.' });
      return;
    }
    await db
      .insert(readingListItems)
      .values({ listId, bookId, status })
      .onConflictDoUpdate({
        target: [readingListItems.listId, readingListItems.bookId],
        set: { status },
      });
    res.json({ ok: true });
  } catch (err) {
    console.error('POST /api/reading-lists/:listId/items failed:', err);
    res.status(500).json({ error: 'Failed to update reading list.' });
  }
});

app.delete('/api/reading-lists/:listId/items/:bookId', requireAuth, async (req: AuthRequest, res) => {
  const listId = Number(req.params.listId);
  const bookId = Number(req.params.bookId);
  try {
    const owner = await db
      .select()
      .from(readingLists)
      .where(and(eq(readingLists.id, listId), eq(readingLists.userId, req.dbUser!.id)))
      .limit(1);
    if (!owner[0]) {
      res.status(404).json({ error: 'Reading list not found.' });
      return;
    }
    await db
      .delete(readingListItems)
      .where(and(eq(readingListItems.listId, listId), eq(readingListItems.bookId, bookId)));
    res.json({ ok: true });
  } catch (err) {
    console.error('DELETE reading list item failed:', err);
    res.status(500).json({ error: 'Failed to remove book from list.' });
  }
});

// ======================== REVIEWS ========================

const reviewSchema = z.object({
  rating: z.number().int().min(1).max(5),
  title: z.string().max(120).optional(),
  comment: z.string().min(5).max(1200),
});

app.post('/api/books/:id/reviews', requireAuth, async (req: AuthRequest, res) => {
  const bookId = Number(req.params.id);
  const parsed = reviewSchema.safeParse(req.body);
  if (!Number.isInteger(bookId) || bookId <= 0 || !parsed.success) {
    res.status(400).json({ error: 'Please provide a rating (1–5) and a short review.' });
    return;
  }
  try {
    const inserted = await db
      .insert(reviews)
      .values({
        userId: req.dbUser!.id,
        bookId,
        rating: parsed.data.rating,
        title: (parsed.data.title ?? '').trim(),
        comment: parsed.data.comment.trim(),
        isApproved: true,
      })
      .returning();

    // Recalculate book rating aggregate
    const stats = await db
      .select({
        avg: sql<string>`round(avg(${reviews.rating})::numeric, 2)::text`,
        count: sql<number>`count(*)::int`,
      })
      .from(reviews)
      .where(and(eq(reviews.bookId, bookId), eq(reviews.isApproved, true)));

    if (stats[0]) {
      await db
        .update(books)
        .set({
          ratingAvg: stats[0].avg ?? '0.00',
          ratingCount: stats[0].count ?? 0,
        })
        .where(eq(books.id, bookId));
    }

    res.status(201).json({
      review: { ...inserted[0], userName: req.dbUser!.fullName },
    });
  } catch (err) {
    console.error('POST /api/books/:id/reviews failed:', err);
    res.status(500).json({ error: 'Failed to submit review.' });
  }
});

// ======================== CART, COUPONS & ORDERS ========================

app.get('/api/cart', requireAuth, async (req: AuthRequest, res) => {
  try {
    const cart = await ensureUserCart(req.dbUser!.id);
    const items = await db
      .select()
      .from(cartItems)
      .where(eq(cartItems.cartId, cart.id))
      .orderBy(asc(cartItems.createdAt));

    const bookIds = items.map((i) => i.bookId);
    const enriched = bookIds.length ? await fetchEnrichedBooks(bookIds) : [];
    const bookMap = new Map(enriched.map((b) => [b.id, b]));

    const payload = items
      .map((i) => {
        const book = bookMap.get(i.bookId);
        return book ? { id: i.id, bookId: i.bookId, quantity: i.quantity, book } : null;
      })
      .filter(Boolean);

    res.json({ items: payload });
  } catch (err) {
    console.error('GET /api/cart failed:', err);
    res.status(500).json({ error: 'Failed to load shopping bag.' });
  }
});

app.post('/api/cart/items', requireAuth, async (req: AuthRequest, res) => {
  const bookId = Number(req.body?.bookId);
  const quantity = Math.min(20, Math.max(1, Number(req.body?.quantity ?? 1) || 1));
  if (!Number.isInteger(bookId) || bookId <= 0) {
    res.status(400).json({ error: 'Invalid book ID.' });
    return;
  }
  try {
    const bookRows = await db.select().from(books).where(eq(books.id, bookId)).limit(1);
    const book = bookRows[0];
    if (!book || book.stockQuantity < 1) {
      res.status(400).json({ error: 'This book is currently out of stock.' });
      return;
    }

    const cart = await ensureUserCart(req.dbUser!.id);
    const existing = await db
      .select()
      .from(cartItems)
      .where(and(eq(cartItems.cartId, cart.id), eq(cartItems.bookId, bookId)))
      .limit(1);

    if (existing[0]) {
      const nextQty = Math.min(book.stockQuantity, existing[0].quantity + quantity);
      await db.update(cartItems).set({ quantity: nextQty }).where(eq(cartItems.id, existing[0].id));
    } else {
      await db.insert(cartItems).values({
        cartId: cart.id,
        bookId,
        quantity: Math.min(book.stockQuantity, quantity),
      });
    }

    res.json({ ok: true });
  } catch (err) {
    console.error('POST /api/cart/items failed:', err);
    res.status(500).json({ error: 'Failed to add book to bag.' });
  }
});

app.patch('/api/cart/items/:bookId', requireAuth, async (req: AuthRequest, res) => {
  const bookId = Number(req.params.bookId);
  const quantity = Number(req.body?.quantity);
  if (!Number.isInteger(bookId) || !Number.isInteger(quantity)) {
    res.status(400).json({ error: 'Invalid quantity.' });
    return;
  }
  try {
    const cart = await ensureUserCart(req.dbUser!.id);
    if (quantity <= 0) {
      await db
        .delete(cartItems)
        .where(and(eq(cartItems.cartId, cart.id), eq(cartItems.bookId, bookId)));
      res.json({ ok: true });
      return;
    }
    const bookRows = await db.select().from(books).where(eq(books.id, bookId)).limit(1);
    const maxStock = bookRows[0]?.stockQuantity ?? 1;
    const clamped = Math.max(1, Math.min(maxStock, quantity));
    await db
      .update(cartItems)
      .set({ quantity: clamped })
      .where(and(eq(cartItems.cartId, cart.id), eq(cartItems.bookId, bookId)));
    res.json({ ok: true, quantity: clamped });
  } catch (err) {
    console.error('PATCH /api/cart/items/:bookId failed:', err);
    res.status(500).json({ error: 'Failed to update quantity.' });
  }
});

app.delete('/api/cart/items/:bookId', requireAuth, async (req: AuthRequest, res) => {
  const bookId = Number(req.params.bookId);
  try {
    const cart = await ensureUserCart(req.dbUser!.id);
    await db
      .delete(cartItems)
      .where(and(eq(cartItems.cartId, cart.id), eq(cartItems.bookId, bookId)));
    res.json({ ok: true });
  } catch (err) {
    console.error('DELETE /api/cart/items/:bookId failed:', err);
    res.status(500).json({ error: 'Failed to remove item.' });
  }
});

app.post('/api/coupons/validate', requireAuth, async (req: AuthRequest, res) => {
  const code = typeof req.body?.code === 'string' ? req.body.code.trim().toUpperCase() : '';
  const subtotalCents = Number(req.body?.subtotalCents ?? 0);
  if (!code) {
    res.status(400).json({ error: 'Please enter a coupon code.' });
    return;
  }
  try {
    const rows = await db.select().from(coupons).where(eq(coupons.code, code)).limit(1);
    const coupon = rows[0];
    if (!coupon || !coupon.isActive) {
      res.status(404).json({ error: 'Coupon code is invalid or inactive.' });
      return;
    }
    if (coupon.usedCount >= coupon.maxUses) {
      res.status(400).json({ error: 'This coupon has reached its usage limit.' });
      return;
    }
    if (coupon.expiresAt && new Date(coupon.expiresAt) < new Date()) {
      res.status(400).json({ error: 'This coupon has expired.' });
      return;
    }
    if (subtotalCents < coupon.minOrderCents) {
      res.status(400).json({
        error: `Minimum order of $${(coupon.minOrderCents / 100).toFixed(2)} required for ${coupon.code}.`,
      });
      return;
    }
    res.json({
      coupon: {
        code: coupon.code,
        discountPercent: coupon.discountPercent,
        description: coupon.description,
      },
    });
  } catch (err) {
    console.error('POST /api/coupons/validate failed:', err);
    res.status(500).json({ error: 'Could not validate coupon.' });
  }
});

const orderSchema = z.object({
  shippingName: z.string().min(2).max(120),
  shippingPhone: z.string().min(5).max(30),
  shippingAddress: z.string().min(5).max(240),
  shippingCity: z.string().min(2).max(80),
  shippingPostal: z.string().min(3).max(20),
  paymentMethod: z.enum(['Demo Card Sandbox', 'Cash on Delivery']).default('Demo Card Sandbox'),
  couponCode: z.string().max(40).optional(),
});

app.post('/api/orders', requireAuth, async (req: AuthRequest, res) => {
  const parsed = orderSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Please complete all shipping fields carefully.' });
    return;
  }
  try {
    const userId = req.dbUser!.id;
    const cart = await ensureUserCart(userId);
    const items = await db.select().from(cartItems).where(eq(cartItems.cartId, cart.id));
    if (items.length === 0) {
      res.status(400).json({ error: 'Your shopping bag is empty.' });
      return;
    }

    const bookIds = items.map((i) => i.bookId);
    const dbBooks = await db.select().from(books).where(inArray(books.id, bookIds));
    const bookMap = new Map(dbBooks.map((b) => [b.id, b]));

    let subtotalCents = 0;
    const verifiedLines: Array<{
      bookId: number;
      bookTitle: string;
      unitPriceCents: number;
      quantity: number;
    }> = [];

    for (const item of items) {
      const book = bookMap.get(item.bookId);
      if (!book) continue;
      if (book.stockQuantity < item.quantity) {
        res.status(400).json({ error: `Only ${book.stockQuantity} copy/copies left of "${book.title}".` });
        return;
      }
      const unitPriceCents = computeFinalPriceCents(book.priceCents, book.discountPercent);
      subtotalCents += unitPriceCents * item.quantity;
      verifiedLines.push({
        bookId: book.id,
        bookTitle: book.title,
        unitPriceCents,
        quantity: item.quantity,
      });
    }

    if (verifiedLines.length === 0) {
      res.status(400).json({ error: 'No valid books found in your bag.' });
      return;
    }

    let discountCents = 0;
    let appliedCode: string | null = null;
    const rawCode = parsed.data.couponCode?.trim().toUpperCase();
    if (rawCode) {
      const cRows = await db.select().from(coupons).where(eq(coupons.code, rawCode)).limit(1);
      const coupon = cRows[0];
      if (
        coupon &&
        coupon.isActive &&
        coupon.usedCount < coupon.maxUses &&
        subtotalCents >= coupon.minOrderCents &&
        (!coupon.expiresAt || new Date(coupon.expiresAt) >= new Date())
      ) {
        discountCents = Math.round(subtotalCents * (coupon.discountPercent / 100));
        appliedCode = coupon.code;
        await db
          .update(coupons)
          .set({ usedCount: sql`${coupons.usedCount} + 1` })
          .where(eq(coupons.id, coupon.id));
      }
    }

    const shippingCents = subtotalCents - discountCents >= 4000 ? 0 : 495;
    const totalCents = Math.max(0, subtotalCents - discountCents + shippingCents);
    const orderNumber = `TLH-${new Date().getFullYear()}-${Math.floor(100000 + Math.random() * 900000)}`;

    const insertedOrder = await db
      .insert(orders)
      .values({
        orderNumber,
        userId,
        status: 'Confirmed',
        subtotalCents,
        discountCents,
        shippingCents,
        totalCents,
        couponCode: appliedCode,
        paymentMethod: parsed.data.paymentMethod,
        shippingName: parsed.data.shippingName.trim(),
        shippingPhone: parsed.data.shippingPhone.trim(),
        shippingAddress: parsed.data.shippingAddress.trim(),
        shippingCity: parsed.data.shippingCity.trim(),
        shippingPostal: parsed.data.shippingPostal.trim(),
      })
      .returning();

    const order = insertedOrder[0];

    await db.insert(orderItems).values(
      verifiedLines.map((line) => ({
        orderId: order.id,
        bookId: line.bookId,
        bookTitle: line.bookTitle,
        unitPriceCents: line.unitPriceCents,
        quantity: line.quantity,
      }))
    );

    // Deduct stock and increment sales counts
    for (const line of verifiedLines) {
      await db
        .update(books)
        .set({
          stockQuantity: sql`GREATEST(0, ${books.stockQuantity} - ${line.quantity})`,
          salesCount: sql`${books.salesCount} + ${line.quantity}`,
        })
        .where(eq(books.id, line.bookId));
    }

    // Clear cart
    await db.delete(cartItems).where(eq(cartItems.cartId, cart.id));

    res.status(201).json({ order: { ...order, items: verifiedLines } });
  } catch (err) {
    console.error('POST /api/orders failed:', err);
    res.status(500).json({ error: 'Failed to place order. Please try again.' });
  }
});

// ======================== LUMI AI READING COMPANION ========================

app.get('/api/chatbot/history', requireAuth, async (req: AuthRequest, res) => {
  try {
    const userId = req.dbUser!.id;
    const convs = await db
      .select()
      .from(chatbotConversations)
      .where(eq(chatbotConversations.userId, userId))
      .orderBy(desc(chatbotConversations.updatedAt))
      .limit(1);

    const conv = convs[0];
    if (!conv) {
      res.json({ conversationId: null, messages: [] });
      return;
    }

    const msgs = await db
      .select()
      .from(chatbotMessages)
      .where(eq(chatbotMessages.conversationId, conv.id))
      .orderBy(asc(chatbotMessages.createdAt));

    const allBooks = await fetchEnrichedBooks();
    const bookMap = new Map(allBooks.map((b) => [b.id, b]));

    res.json({
      conversationId: conv.id,
      messages: msgs.map((m) => ({
        id: m.id,
        role: m.role,
        content: m.content,
        recommendedBooks: safeParseIntArray(m.recommendedBookIds)
          .map((id) => bookMap.get(id))
          .filter(Boolean),
        createdAt: m.createdAt,
      })),
    });
  } catch (err) {
    console.error('GET /api/chatbot/history failed:', err);
    res.status(500).json({ error: 'Failed to load chat history.' });
  }
});

app.delete('/api/chatbot/history', requireAuth, async (req: AuthRequest, res) => {
  try {
    await db
      .delete(chatbotConversations)
      .where(eq(chatbotConversations.userId, req.dbUser!.id));
    res.json({ ok: true });
  } catch (err) {
    console.error('DELETE /api/chatbot/history failed:', err);
    res.status(500).json({ error: 'Failed to clear conversation.' });
  }
});

const chatMsgSchema = z.object({
  message: z.string().min(1).max(800),
  sessionKey: z.string().max(100).optional(),
  history: z
    .array(
      z.object({
        role: z.enum(['user', 'assistant']),
        content: z.string().max(1600),
      })
    )
    .max(12)
    .optional(),
});

app.post('/api/chatbot/message', optionalAuth, async (req: AuthRequest, res) => {
  const parsed = chatMsgSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Please type a question or mood for Lumi (up to 800 characters).' });
    return;
  }

  const rateKey = req.dbUser ? `u:${req.dbUser.id}` : `ip:${req.ip || 'anon'}`;
  if (!checkChatRateLimit(rateKey)) {
    res.status(429).json({ error: 'Lumi is catching her breath — please wait a moment before sending another message.' });
    return;
  }

  try {
    const allBooks = await fetchEnrichedBooks();
    const bookMap = new Map(allBooks.map((b) => [b.id, b]));
    const catalogSummary = allBooks.map((b) => ({
      id: b.id,
      title: b.title,
      authors: b.authors.map((a) => a.name),
      genre: b.genreName,
      priceDollars: (b.priceCents / 100).toFixed(2),
      discountPercent: b.discountPercent,
      finalPriceDollars: (b.finalPriceCents / 100).toFixed(2),
      stockQuantity: b.stockQuantity,
      ratingAvg: b.ratingAvg.toFixed(2),
      description: b.description,
    }));

    // Persist conversation in PostgreSQL for usage stats & logged-in history
    let convId: number | null = null;
    let dbHistory: Array<{ role: 'user' | 'assistant'; content: string }> = parsed.data.history ?? [];

    if (req.dbUser) {
      const existing = await db
        .select()
        .from(chatbotConversations)
        .where(eq(chatbotConversations.userId, req.dbUser.id))
        .orderBy(desc(chatbotConversations.updatedAt))
        .limit(1);
      if (existing[0]) {
        convId = existing[0].id;
        const priorMsgs = await db
          .select()
          .from(chatbotMessages)
          .where(eq(chatbotMessages.conversationId, convId))
          .orderBy(desc(chatbotMessages.createdAt))
          .limit(8);
        dbHistory = priorMsgs
          .reverse()
          .map((m) => ({
            role: m.role === 'assistant' ? 'assistant' : 'user',
            content: m.content,
          }));
      } else {
        const created = await db
          .insert(chatbotConversations)
          .values({
            userId: req.dbUser.id,
            sessionKey: `user-${req.dbUser.id}-${Date.now()}`,
            title: parsed.data.message.slice(0, 60),
          })
          .returning();
        convId = created[0].id;
      }
    } else {
      const sKey = parsed.data.sessionKey || `guest-${Date.now()}`;
      const existing = await db
        .select()
        .from(chatbotConversations)
        .where(eq(chatbotConversations.sessionKey, sKey))
        .limit(1);
      if (existing[0]) {
        convId = existing[0].id;
      } else {
        const created = await db
          .insert(chatbotConversations)
          .values({ userId: null, sessionKey: sKey, title: parsed.data.message.slice(0, 60) })
          .returning();
        convId = created[0].id;
      }
    }

    const lumiResult = await askLumiAssistant({
      userMessage: parsed.data.message,
      history: dbHistory,
      catalog: catalogSummary,
    });

    if (convId) {
      await db.insert(chatbotMessages).values([
        {
          conversationId: convId,
          role: 'user',
          content: parsed.data.message,
          recommendedBookIds: '[]',
        },
        {
          conversationId: convId,
          role: 'assistant',
          content: lumiResult.reply,
          recommendedBookIds: JSON.stringify(lumiResult.recommendedBookIds),
        },
      ]);
      await db
        .update(chatbotConversations)
        .set({ updatedAt: new Date() })
        .where(eq(chatbotConversations.id, convId));
    }

    res.json({
      reply: lumiResult.reply,
      recommendedBooks: lumiResult.recommendedBookIds
        .map((id) => bookMap.get(id))
        .filter(Boolean),
      followUpPrompts: lumiResult.followUpPrompts,
    });
  } catch (err) {
    console.error('POST /api/chatbot/message failed:', err);
    const msg =
      err instanceof Error ? err.message : 'Lumi is temporarily unavailable. Please try again.';
    res.status(502).json({ error: msg });
  }
});

// ======================== ADMIN DASHBOARD & CRUD ========================

app.get('/api/admin/overview', requireAuth, requireAdmin, async (_req, res) => {
  try {
    const [
      allUsers,
      allBooks,
      allGenres,
      allOrders,
      allOrderItems,
      chatConvCount,
      chatMsgCount,
      assistantMsgCount,
    ] = await Promise.all([
      db
        .select({
          id: users.id,
          fullName: users.fullName,
          email: users.email,
          roleName: roles.name,
          createdAt: users.createdAt,
        })
        .from(users)
        .innerJoin(roles, eq(users.roleId, roles.id))
        .orderBy(desc(users.createdAt)),
      fetchEnrichedBooks(),
      db.select().from(genres),
      db
        .select({
          id: orders.id,
          orderNumber: orders.orderNumber,
          userId: orders.userId,
          userEmail: users.email,
          userName: users.fullName,
          status: orders.status,
          subtotalCents: orders.subtotalCents,
          discountCents: orders.discountCents,
          shippingCents: orders.shippingCents,
          totalCents: orders.totalCents,
          couponCode: orders.couponCode,
          paymentMethod: orders.paymentMethod,
          shippingName: orders.shippingName,
          shippingPhone: orders.shippingPhone,
          shippingAddress: orders.shippingAddress,
          shippingCity: orders.shippingCity,
          shippingPostal: orders.shippingPostal,
          createdAt: orders.createdAt,
        })
        .from(orders)
        .innerJoin(users, eq(orders.userId, users.id))
        .orderBy(desc(orders.createdAt)),
      db.select().from(orderItems),
      db.select({ count: sql<number>`count(*)::int` }).from(chatbotConversations),
      db.select({ count: sql<number>`count(*)::int` }).from(chatbotMessages),
      db
        .select({ count: sql<number>`count(*)::int` })
        .from(chatbotMessages)
        .where(eq(chatbotMessages.role, 'assistant')),
    ]);

    const itemsByOrder = new Map<number, typeof allOrderItems>();
    for (const item of allOrderItems) {
      const arr = itemsByOrder.get(item.orderId) ?? [];
      arr.push(item);
      itemsByOrder.set(item.orderId, arr);
    }

    const totalRevenueCents = allOrders
      .filter((o) => o.status !== 'Cancelled')
      .reduce((acc, o) => acc + o.totalCents, 0);

    // Aggregate sales by genre from catalogue baseline + real orders
    const genreSalesMap = new Map<string, { sales: number; revenueCents: number }>();
    for (const b of allBooks) {
      const curr = genreSalesMap.get(b.genreName) ?? { sales: 0, revenueCents: 0 };
      curr.sales += b.salesCount;
      curr.revenueCents += b.salesCount * b.finalPriceCents;
      genreSalesMap.set(b.genreName, curr);
    }
    const salesByGenre = [...genreSalesMap.entries()]
      .map(([genre, vals]) => ({ genre, ...vals }))
      .sort((a, b) => b.revenueCents - a.revenueCents)
      .slice(0, 8);

    // Group real orders by month (plus current month zero state if empty)
    const monthNames = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    const monthTotals = new Map<string, { revenueCents: number; orders: number }>();
    for (const o of allOrders) {
      if (o.status === 'Cancelled') continue;
      const d = new Date(o.createdAt);
      const label = `${monthNames[d.getMonth()]} ${d.getFullYear()}`;
      const curr = monthTotals.get(label) ?? { revenueCents: 0, orders: 0 };
      curr.revenueCents += o.totalCents;
      curr.orders += 1;
      monthTotals.set(label, curr);
    }
    const now = new Date();
    const curLabel = `${monthNames[now.getMonth()]} ${now.getFullYear()}`;
    if (!monthTotals.has(curLabel)) {
      monthTotals.set(curLabel, { revenueCents: 0, orders: 0 });
    }
    const monthlyRevenue = [...monthTotals.entries()].map(([label, vals]) => ({ label, ...vals }));

    res.json({
      totalUsers: allUsers.length,
      totalBooks: allBooks.length,
      totalGenres: allGenres.length,
      totalOrders: allOrders.length,
      totalRevenueCents,
      lowStockBooks: allBooks.filter((b) => b.stockQuantity <= 6),
      recentOrders: allOrders.slice(0, 8).map((o) => ({
        ...o,
        items: itemsByOrder.get(o.id) ?? [],
      })),
      recentUsers: allUsers.slice(0, 6),
      salesByGenre,
      monthlyRevenue,
      chatbotStats: {
        totalConversations: chatConvCount[0]?.count ?? 0,
        totalMessages: chatMsgCount[0]?.count ?? 0,
        assistantMessages: assistantMsgCount[0]?.count ?? 0,
      },
    });
  } catch (err) {
    console.error('GET /api/admin/overview failed:', err);
    res.status(500).json({ error: 'Failed to load admin overview.' });
  }
});

const adminBookSchema = z.object({
  title: z.string().min(2).max(160),
  isbn: z.string().min(6).max(32),
  genreId: z.number().int().positive(),
  authorName: z.string().min(2).max(120),
  description: z.string().min(10).max(2000),
  publishedYear: z.number().int().min(1400).max(2100),
  pages: z.number().int().min(10).max(5000).default(320),
  format: z.string().min(2).max(60).default('Hardcover'),
  priceDollars: z.number().min(1).max(500),
  discountPercent: z.number().int().min(0).max(80).default(0),
  stockQuantity: z.number().int().min(0).max(10000),
  coverPalette: z.enum(['navy', 'slate', 'dusty', 'sage', 'sand']).default('navy'),
  isFeatured: z.boolean().optional(),
  isBestseller: z.boolean().optional(),
  isNewArrival: z.boolean().optional(),
  isStaffPick: z.boolean().optional(),
});

app.post('/api/admin/books', requireAuth, requireAdmin, async (req, res) => {
  const parsed = adminBookSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Please fill out all required book fields properly.' });
    return;
  }
  try {
    const d = parsed.data;
    const slug = `${slugify(d.title)}-${Date.now().toString(36).slice(-4)}`;
    const inserted = await db
      .insert(books)
      .values({
        title: d.title.trim(),
        slug,
        isbn: d.isbn.trim(),
        genreId: d.genreId,
        description: d.description.trim(),
        publishedYear: d.publishedYear,
        pages: d.pages,
        format: d.format,
        priceCents: Math.round(d.priceDollars * 100),
        discountPercent: d.discountPercent,
        stockQuantity: d.stockQuantity,
        coverPalette: d.coverPalette,
        coverMotif: 'compass',
        isFeatured: Boolean(d.isFeatured),
        isBestseller: Boolean(d.isBestseller),
        isNewArrival: Boolean(d.isNewArrival ?? true),
        isStaffPick: Boolean(d.isStaffPick),
      })
      .returning();
    const book = inserted[0];

    // Upsert author & link
    const authorName = d.authorName.trim();
    const existingAuthor = await db
      .select()
      .from(authors)
      .where(ilike(authors.name, authorName))
      .limit(1);
    let authorId = existingAuthor[0]?.id;
    if (!authorId) {
      const createdAuthor = await db.insert(authors).values({ name: authorName }).returning();
      authorId = createdAuthor[0].id;
    }
    await db.insert(bookAuthors).values({ bookId: book.id, authorId }).onConflictDoNothing();

    const [enriched] = await fetchEnrichedBooks([book.id]);
    res.status(201).json({ book: enriched });
  } catch (err) {
    console.error('POST /api/admin/books failed:', err);
    res.status(400).json({ error: 'Could not create book. Ensure ISBN is unique.' });
  }
});

app.put('/api/admin/books/:id', requireAuth, requireAdmin, async (req, res) => {
  const bookId = Number(req.params.id);
  const schema = z.object({
    title: z.string().min(2).max(160).optional(),
    genreId: z.number().int().positive().optional(),
    priceDollars: z.number().min(1).max(500).optional(),
    discountPercent: z.number().int().min(0).max(80).optional(),
    stockQuantity: z.number().int().min(0).max(10000).optional(),
    description: z.string().min(10).max(2000).optional(),
    isFeatured: z.boolean().optional(),
    isBestseller: z.boolean().optional(),
    isStaffPick: z.boolean().optional(),
  });
  const parsed = schema.safeParse(req.body);
  if (!Number.isInteger(bookId) || !parsed.success) {
    res.status(400).json({ error: 'Invalid book update payload.' });
    return;
  }
  try {
    const d = parsed.data;
    await db
      .update(books)
      .set({
        ...(d.title !== undefined ? { title: d.title.trim() } : {}),
        ...(d.genreId !== undefined ? { genreId: d.genreId } : {}),
        ...(d.priceDollars !== undefined ? { priceCents: Math.round(d.priceDollars * 100) } : {}),
        ...(d.discountPercent !== undefined ? { discountPercent: d.discountPercent } : {}),
        ...(d.stockQuantity !== undefined ? { stockQuantity: d.stockQuantity } : {}),
        ...(d.description !== undefined ? { description: d.description.trim() } : {}),
        ...(d.isFeatured !== undefined ? { isFeatured: d.isFeatured } : {}),
        ...(d.isBestseller !== undefined ? { isBestseller: d.isBestseller } : {}),
        ...(d.isStaffPick !== undefined ? { isStaffPick: d.isStaffPick } : {}),
        updatedAt: new Date(),
      })
      .where(eq(books.id, bookId));
    const [enriched] = await fetchEnrichedBooks([bookId]);
    res.json({ book: enriched });
  } catch (err) {
    console.error('PUT /api/admin/books/:id failed:', err);
    res.status(500).json({ error: 'Failed to update book.' });
  }
});

app.delete('/api/admin/books/:id', requireAuth, requireAdmin, async (req, res) => {
  const bookId = Number(req.params.id);
  try {
    await db.delete(books).where(eq(books.id, bookId));
    res.json({ ok: true });
  } catch (err) {
    console.error('DELETE /api/admin/books/:id failed:', err);
    res.status(400).json({ error: 'Cannot delete a book referenced by existing orders.' });
  }
});

app.post('/api/admin/genres', requireAuth, requireAdmin, async (req, res) => {
  const schema = z.object({
    name: z.string().min(2).max(50),
    description: z.string().max(240).optional(),
    accentHex: z.string().regex(/^#[0-9A-Fa-f]{6}$/).default('#415A77'),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Please provide a valid genre name.' });
    return;
  }
  try {
    const inserted = await db
      .insert(genres)
      .values({
        name: parsed.data.name.trim(),
        slug: slugify(parsed.data.name),
        description: (parsed.data.description ?? '').trim(),
        accentHex: parsed.data.accentHex,
      })
      .returning();
    res.status(201).json({ genre: inserted[0] });
  } catch (err) {
    console.error('POST /api/admin/genres failed:', err);
    res.status(400).json({ error: 'Genre already exists.' });
  }
});

app.get('/api/admin/users', requireAuth, requireAdmin, async (_req, res) => {
  try {
    const rows = await db
      .select({
        id: users.id,
        fullName: users.fullName,
        email: users.email,
        username: users.username,
        roleName: roles.name,
        isActive: users.isActive,
        createdAt: users.createdAt,
      })
      .from(users)
      .innerJoin(roles, eq(users.roleId, roles.id))
      .orderBy(desc(users.createdAt));
    res.json({ users: rows });
  } catch (err) {
    console.error('GET /api/admin/users failed:', err);
    res.status(500).json({ error: 'Failed to load users.' });
  }
});

app.patch('/api/admin/users/:id', requireAuth, requireAdmin, async (req, res) => {
  const targetId = Number(req.params.id);
  const isActive = req.body?.isActive;
  if (!Number.isInteger(targetId) || typeof isActive !== 'boolean') {
    res.status(400).json({ error: 'Invalid user update.' });
    return;
  }
  try {
    await db.update(users).set({ isActive, updatedAt: new Date() }).where(eq(users.id, targetId));
    res.json({ ok: true });
  } catch (err) {
    console.error('PATCH /api/admin/users/:id failed:', err);
    res.status(500).json({ error: 'Failed to update user.' });
  }
});

app.get('/api/admin/orders', requireAuth, requireAdmin, async (_req, res) => {
  try {
    const allOrders = await db
      .select({
        id: orders.id,
        orderNumber: orders.orderNumber,
        userId: orders.userId,
        userEmail: users.email,
        userName: users.fullName,
        status: orders.status,
        subtotalCents: orders.subtotalCents,
        discountCents: orders.discountCents,
        shippingCents: orders.shippingCents,
        totalCents: orders.totalCents,
        couponCode: orders.couponCode,
        paymentMethod: orders.paymentMethod,
        shippingName: orders.shippingName,
        shippingPhone: orders.shippingPhone,
        shippingAddress: orders.shippingAddress,
        shippingCity: orders.shippingCity,
        shippingPostal: orders.shippingPostal,
        createdAt: orders.createdAt,
      })
      .from(orders)
      .innerJoin(users, eq(orders.userId, users.id))
      .orderBy(desc(orders.createdAt));

    const items = await db.select().from(orderItems);
    const itemsByOrder = new Map<number, typeof items>();
    for (const item of items) {
      const arr = itemsByOrder.get(item.orderId) ?? [];
      arr.push(item);
      itemsByOrder.set(item.orderId, arr);
    }

    res.json({
      orders: allOrders.map((o) => ({ ...o, items: itemsByOrder.get(o.id) ?? [] })),
    });
  } catch (err) {
    console.error('GET /api/admin/orders failed:', err);
    res.status(500).json({ error: 'Failed to load orders.' });
  }
});

app.patch('/api/admin/orders/:id', requireAuth, requireAdmin, async (req, res) => {
  const orderId = Number(req.params.id);
  const schema = z.object({
    status: z.enum(['Confirmed', 'Processing', 'Shipped', 'Delivered', 'Cancelled']),
  });
  const parsed = schema.safeParse(req.body);
  if (!Number.isInteger(orderId) || !parsed.success) {
    res.status(400).json({ error: 'Invalid order status.' });
    return;
  }
  try {
    await db
      .update(orders)
      .set({ status: parsed.data.status, updatedAt: new Date() })
      .where(eq(orders.id, orderId));
    res.json({ ok: true });
  } catch (err) {
    console.error('PATCH /api/admin/orders/:id failed:', err);
    res.status(500).json({ error: 'Failed to update order status.' });
  }
});

app.get('/api/admin/reviews', requireAuth, requireAdmin, async (_req, res) => {
  try {
    const rows = await db
      .select({
        id: reviews.id,
        bookId: reviews.bookId,
        bookTitle: books.title,
        userId: reviews.userId,
        userName: users.fullName,
        rating: reviews.rating,
        title: reviews.title,
        comment: reviews.comment,
        isApproved: reviews.isApproved,
        createdAt: reviews.createdAt,
      })
      .from(reviews)
      .innerJoin(books, eq(reviews.bookId, books.id))
      .innerJoin(users, eq(reviews.userId, users.id))
      .orderBy(desc(reviews.createdAt));
    res.json({ reviews: rows });
  } catch (err) {
    console.error('GET /api/admin/reviews failed:', err);
    res.status(500).json({ error: 'Failed to load reviews.' });
  }
});

app.patch('/api/admin/reviews/:id', requireAuth, requireAdmin, async (req, res) => {
  const reviewId = Number(req.params.id);
  const isApproved = req.body?.isApproved;
  if (!Number.isInteger(reviewId) || typeof isApproved !== 'boolean') {
    res.status(400).json({ error: 'Invalid review update.' });
    return;
  }
  try {
    await db.update(reviews).set({ isApproved }).where(eq(reviews.id, reviewId));
    res.json({ ok: true });
  } catch (err) {
    console.error('PATCH /api/admin/reviews/:id failed:', err);
    res.status(500).json({ error: 'Failed to update review.' });
  }
});

app.delete('/api/admin/reviews/:id', requireAuth, requireAdmin, async (req, res) => {
  const reviewId = Number(req.params.id);
  try {
    await db.delete(reviews).where(eq(reviews.id, reviewId));
    res.json({ ok: true });
  } catch (err) {
    console.error('DELETE /api/admin/reviews/:id failed:', err);
    res.status(500).json({ error: 'Failed to delete review.' });
  }
});

app.get('/api/admin/coupons', requireAuth, requireAdmin, async (_req, res) => {
  try {
    const rows = await db.select().from(coupons).orderBy(desc(coupons.createdAt));
    res.json({ coupons: rows });
  } catch (err) {
    console.error('GET /api/admin/coupons failed:', err);
    res.status(500).json({ error: 'Failed to load coupons.' });
  }
});

app.post('/api/admin/coupons', requireAuth, requireAdmin, async (req, res) => {
  const schema = z.object({
    code: z.string().min(3).max(24).regex(/^[A-Za-z0-9]+$/),
    description: z.string().max(180).optional(),
    discountPercent: z.number().int().min(1).max(75),
    minOrderDollars: z.number().min(0).max(500).default(0),
    maxUses: z.number().int().min(1).max(100000).default(500),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid coupon details.' });
    return;
  }
  try {
    const inserted = await db
      .insert(coupons)
      .values({
        code: parsed.data.code.toUpperCase(),
        description: (parsed.data.description ?? '').trim(),
        discountPercent: parsed.data.discountPercent,
        minOrderCents: Math.round(parsed.data.minOrderDollars * 100),
        maxUses: parsed.data.maxUses,
        isActive: true,
      })
      .returning();
    res.status(201).json({ coupon: inserted[0] });
  } catch (err) {
    console.error('POST /api/admin/coupons failed:', err);
    res.status(400).json({ error: 'Coupon code already exists.' });
  }
});

app.patch('/api/admin/coupons/:id', requireAuth, requireAdmin, async (req, res) => {
  const couponId = Number(req.params.id);
  const isActive = req.body?.isActive;
  if (!Number.isInteger(couponId) || typeof isActive !== 'boolean') {
    res.status(400).json({ error: 'Invalid coupon update.' });
    return;
  }
  try {
    await db.update(coupons).set({ isActive }).where(eq(coupons.id, couponId));
    res.json({ ok: true });
  } catch (err) {
    console.error('PATCH /api/admin/coupons/:id failed:', err);
    res.status(500).json({ error: 'Failed to update coupon.' });
  }
});

app.delete('/api/admin/coupons/:id', requireAuth, requireAdmin, async (req, res) => {
  const couponId = Number(req.params.id);
  try {
    await db.delete(coupons).where(eq(coupons.id, couponId));
    res.json({ ok: true });
  } catch (err) {
    console.error('DELETE /api/admin/coupons/:id failed:', err);
    res.status(500).json({ error: 'Failed to delete coupon.' });
  }
});

app.get('/api/health', (_req, res) => {
  res.json({ status: 'ok' });
});

// Prevent unused import lint warnings
void lt;

// ======================== VITE / STATIC FRONTEND ========================

async function startServer() {
  const isProd = process.env['NODE_ENV'] === 'production';

  if (!isProd) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  const port = Number(process.env['PORT'] ?? 3000);
  app.listen(port, '0.0.0.0', () => {
    console.log(`The Literary Haven server listening on http://0.0.0.0:${port}`);
  });
}

startServer().catch((err) => {
  console.error('Fatal server startup error:', err);
  process.exit(1);
});
