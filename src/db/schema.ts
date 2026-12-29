import { relations } from 'drizzle-orm';
import {
  boolean,
  index,
  integer,
  numeric,
  pgTable,
  serial,
  text,
  timestamp,
  uniqueIndex,
} from 'drizzle-orm/pg-core';

export const roles = pgTable('roles', {
  id: serial('id').primaryKey(),
  name: text('name').notNull().unique(), // 'admin' | 'customer'
  description: text('description'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const users = pgTable(
  'users',
  {
    id: serial('id').primaryKey(),
    uid: text('uid').notNull().unique(), // Firebase Auth UID
    email: text('email').notNull().unique(),
    username: text('username').notNull().unique(),
    fullName: text('full_name').notNull(),
    avatarUrl: text('avatar_url'),
    bio: text('bio').default(''),
    roleId: integer('role_id')
      .references(() => roles.id)
      .notNull(),
    isActive: boolean('is_active').default(true).notNull(),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (table) => [index('users_email_idx').on(table.email), index('users_uid_idx').on(table.uid)]
);

export const genres = pgTable('genres', {
  id: serial('id').primaryKey(),
  name: text('name').notNull().unique(),
  slug: text('slug').notNull().unique(),
  description: text('description').default(''),
  accentHex: text('accent_hex').default('#415A77').notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const authors = pgTable('authors', {
  id: serial('id').primaryKey(),
  name: text('name').notNull().unique(),
  bio: text('bio').default(''),
  nationality: text('nationality').default(''),
  featured: boolean('featured').default(false).notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const books = pgTable(
  'books',
  {
    id: serial('id').primaryKey(),
    title: text('title').notNull(),
    slug: text('slug').notNull().unique(),
    isbn: text('isbn').notNull().unique(),
    genreId: integer('genre_id')
      .references(() => genres.id)
      .notNull(),
    description: text('description').notNull(),
    publisher: text('publisher').default('The Literary Haven Press').notNull(),
    publishedYear: integer('published_year').notNull(),
    pages: integer('pages').default(320).notNull(),
    language: text('language').default('English').notNull(),
    format: text('format').default('Hardcover').notNull(),
    priceCents: integer('price_cents').notNull(),
    discountPercent: integer('discount_percent').default(0).notNull(),
    stockQuantity: integer('stock_quantity').default(10).notNull(),
    coverImage: text('cover_image'), // optional generated image path
    coverPalette: text('cover_palette').default('navy').notNull(), // navy | slate | dusty | sage | sand
    coverMotif: text('cover_motif').default('compass').notNull(),
    ratingAvg: numeric('rating_avg', { precision: 3, scale: 2 }).default('0.00').notNull(),
    ratingCount: integer('rating_count').default(0).notNull(),
    salesCount: integer('sales_count').default(0).notNull(),
    isFeatured: boolean('is_featured').default(false).notNull(),
    isBestseller: boolean('is_bestseller').default(false).notNull(),
    isNewArrival: boolean('is_new_arrival').default(false).notNull(),
    isTrending: boolean('is_trending').default(false).notNull(),
    isStaffPick: boolean('is_staff_pick').default(false).notNull(),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (table) => [
    index('books_genre_idx').on(table.genreId),
    index('books_title_idx').on(table.title),
  ]
);

export const bookAuthors = pgTable(
  'book_authors',
  {
    id: serial('id').primaryKey(),
    bookId: integer('book_id')
      .references(() => books.id, { onDelete: 'cascade' })
      .notNull(),
    authorId: integer('author_id')
      .references(() => authors.id, { onDelete: 'cascade' })
      .notNull(),
  },
  (table) => [uniqueIndex('book_authors_unique_idx').on(table.bookId, table.authorId)]
);

export const wishlist = pgTable(
  'wishlist',
  {
    id: serial('id').primaryKey(),
    userId: integer('user_id')
      .references(() => users.id, { onDelete: 'cascade' })
      .notNull(),
    bookId: integer('book_id')
      .references(() => books.id, { onDelete: 'cascade' })
      .notNull(),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (table) => [uniqueIndex('wishlist_user_book_idx').on(table.userId, table.bookId)]
);

export const carts = pgTable('cart', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull()
    .unique(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const cartItems = pgTable(
  'cart_items',
  {
    id: serial('id').primaryKey(),
    cartId: integer('cart_id')
      .references(() => carts.id, { onDelete: 'cascade' })
      .notNull(),
    bookId: integer('book_id')
      .references(() => books.id, { onDelete: 'cascade' })
      .notNull(),
    quantity: integer('quantity').default(1).notNull(),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (table) => [uniqueIndex('cart_items_unique_idx').on(table.cartId, table.bookId)]
);

export const coupons = pgTable('coupons', {
  id: serial('id').primaryKey(),
  code: text('code').notNull().unique(),
  description: text('description').default(''),
  discountPercent: integer('discount_percent').notNull(),
  minOrderCents: integer('min_order_cents').default(0).notNull(),
  maxUses: integer('max_uses').default(1000).notNull(),
  usedCount: integer('used_count').default(0).notNull(),
  isActive: boolean('is_active').default(true).notNull(),
  expiresAt: timestamp('expires_at'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const orders = pgTable(
  'orders',
  {
    id: serial('id').primaryKey(),
    orderNumber: text('order_number').notNull().unique(),
    userId: integer('user_id')
      .references(() => users.id)
      .notNull(),
    status: text('status').default('Confirmed').notNull(), // Confirmed | Processing | Shipped | Delivered | Cancelled
    subtotalCents: integer('subtotal_cents').notNull(),
    discountCents: integer('discount_cents').default(0).notNull(),
    shippingCents: integer('shipping_cents').default(0).notNull(),
    totalCents: integer('total_cents').notNull(),
    couponCode: text('coupon_code'),
    paymentMethod: text('payment_method').default('Demo Card Sandbox').notNull(),
    shippingName: text('shipping_name').notNull(),
    shippingPhone: text('shipping_phone').notNull(),
    shippingAddress: text('shipping_address').notNull(),
    shippingCity: text('shipping_city').notNull(),
    shippingPostal: text('shipping_postal').notNull(),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (table) => [index('orders_user_idx').on(table.userId)]
);

export const orderItems = pgTable('order_items', {
  id: serial('id').primaryKey(),
  orderId: integer('order_id')
    .references(() => orders.id, { onDelete: 'cascade' })
    .notNull(),
  bookId: integer('book_id')
    .references(() => books.id)
    .notNull(),
  bookTitle: text('book_title').notNull(),
  unitPriceCents: integer('unit_price_cents').notNull(),
  quantity: integer('quantity').notNull(),
});

export const reviews = pgTable(
  'reviews',
  {
    id: serial('id').primaryKey(),
    userId: integer('user_id')
      .references(() => users.id, { onDelete: 'cascade' })
      .notNull(),
    bookId: integer('book_id')
      .references(() => books.id, { onDelete: 'cascade' })
      .notNull(),
    rating: integer('rating').notNull(),
    title: text('title').default('').notNull(),
    comment: text('comment').notNull(),
    isApproved: boolean('is_approved').default(true).notNull(),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (table) => [index('reviews_book_idx').on(table.bookId), index('reviews_user_idx').on(table.userId)]
);

export const readingLists = pgTable('reading_lists', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  name: text('name').notNull(),
  description: text('description').default(''),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const readingListItems = pgTable(
  'reading_list_items',
  {
    id: serial('id').primaryKey(),
    listId: integer('list_id')
      .references(() => readingLists.id, { onDelete: 'cascade' })
      .notNull(),
    bookId: integer('book_id')
      .references(() => books.id, { onDelete: 'cascade' })
      .notNull(),
    status: text('status').default('Want to Read').notNull(), // Want to Read | Reading | Completed
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (table) => [uniqueIndex('reading_list_items_unique_idx').on(table.listId, table.bookId)]
);

export const userPreferences = pgTable('user_preferences', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull()
    .unique(),
  favoriteGenreIds: text('favorite_genre_ids').default('[]').notNull(), // JSON array of IDs
  recentlyViewedIds: text('recently_viewed_ids').default('[]').notNull(), // JSON array of book IDs
  newsletterOptIn: boolean('newsletter_opt_in').default(true).notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const chatbotConversations = pgTable('chatbot_conversations', {
  id: serial('id').primaryKey(),
  userId: integer('user_id').references(() => users.id, { onDelete: 'cascade' }),
  sessionKey: text('session_key').notNull(),
  title: text('title').default('Reading Companion Session').notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const chatbotMessages = pgTable(
  'chatbot_messages',
  {
    id: serial('id').primaryKey(),
    conversationId: integer('conversation_id')
      .references(() => chatbotConversations.id, { onDelete: 'cascade' })
      .notNull(),
    role: text('role').notNull(), // 'user' | 'assistant'
    content: text('content').notNull(),
    recommendedBookIds: text('recommended_book_ids').default('[]').notNull(), // JSON array
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (table) => [index('chatbot_messages_conv_idx').on(table.conversationId)]
);

export const subscriptions = pgTable('subscriptions', {
  id: serial('id').primaryKey(),
  email: text('email').notNull().unique(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

// Relations
export const usersRelations = relations(users, ({ one, many }) => ({
  role: one(roles, { fields: [users.roleId], references: [roles.id] }),
  wishlistItems: many(wishlist),
  orders: many(orders),
  reviews: many(reviews),
  readingLists: many(readingLists),
}));

export const booksRelations = relations(books, ({ one, many }) => ({
  genre: one(genres, { fields: [books.genreId], references: [genres.id] }),
  authors: many(bookAuthors),
  reviews: many(reviews),
}));

export const bookAuthorsRelations = relations(bookAuthors, ({ one }) => ({
  book: one(books, { fields: [bookAuthors.bookId], references: [books.id] }),
  author: one(authors, { fields: [bookAuthors.authorId], references: [authors.id] }),
}));

export const ordersRelations = relations(orders, ({ one, many }) => ({
  user: one(users, { fields: [orders.userId], references: [users.id] }),
  items: many(orderItems),
}));

export const orderItemsRelations = relations(orderItems, ({ one }) => ({
  order: one(orders, { fields: [orderItems.orderId], references: [orders.id] }),
  book: one(books, { fields: [orderItems.bookId], references: [books.id] }),
}));
