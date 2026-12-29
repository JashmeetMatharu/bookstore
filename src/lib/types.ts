export interface Genre {
  id: number;
  name: string;
  slug: string;
  description: string | null;
  accentHex: string;
  bookCount?: number;
}

export interface Author {
  id: number;
  name: string;
  bio: string | null;
  nationality: string | null;
  featured: boolean;
  bookCount?: number;
}

export interface Book {
  id: number;
  title: string;
  slug: string;
  isbn: string;
  genreId: number;
  genreName: string;
  genreSlug: string;
  authors: Array<{ id: number; name: string }>;
  description: string;
  publisher: string;
  publishedYear: number;
  pages: number;
  language: string;
  format: string;
  priceCents: number;
  discountPercent: number;
  finalPriceCents: number;
  stockQuantity: number;
  coverImage: string | null;
  coverPalette: string;
  coverMotif: string;
  ratingAvg: number;
  ratingCount: number;
  salesCount: number;
  isFeatured: boolean;
  isBestseller: boolean;
  isNewArrival: boolean;
  isTrending: boolean;
  isStaffPick: boolean;
}

export interface Review {
  id: number;
  bookId: number;
  bookTitle?: string;
  userId: number;
  userName: string;
  rating: number;
  title: string;
  comment: string;
  isApproved: boolean;
  createdAt: string;
}

export interface CartItem {
  id: number;
  bookId: number;
  quantity: number;
  book: Book;
}

export interface OrderItem {
  id: number;
  bookId: number;
  bookTitle: string;
  unitPriceCents: number;
  quantity: number;
}

export interface Order {
  id: number;
  orderNumber: string;
  status: string;
  subtotalCents: number;
  discountCents: number;
  shippingCents: number;
  totalCents: number;
  couponCode: string | null;
  paymentMethod: string;
  shippingName: string;
  shippingPhone: string;
  shippingAddress: string;
  shippingCity: string;
  shippingPostal: string;
  createdAt: string;
  userEmail?: string;
  userName?: string;
  items: OrderItem[];
}

export interface ReadingList {
  id: number;
  name: string;
  description: string | null;
  items: Array<{
    id: number;
    bookId: number;
    status: string;
    book: Book;
  }>;
}

export interface UserProfile {
  id: number;
  uid: string;
  email: string;
  username: string;
  fullName: string;
  avatarUrl: string | null;
  bio: string | null;
  roleName: 'admin' | 'customer' | string;
  favoriteGenreIds: number[];
  recentlyViewedIds: number[];
  newsletterOptIn: boolean;
}

export interface Coupon {
  id: number;
  code: string;
  description: string | null;
  discountPercent: number;
  minOrderCents: number;
  maxUses: number;
  usedCount: number;
  isActive: boolean;
  expiresAt: string | null;
}

export interface ChatMessage {
  id: number | string;
  role: 'user' | 'assistant';
  content: string;
  recommendedBooks?: Book[];
  followUpPrompts?: string[];
  createdAt?: string;
}

export interface AdminOverview {
  totalUsers: number;
  totalBooks: number;
  totalGenres: number;
  totalOrders: number;
  totalRevenueCents: number;
  lowStockBooks: Book[];
  recentOrders: Order[];
  recentUsers: Array<{
    id: number;
    fullName: string;
    email: string;
    roleName: string;
    createdAt: string;
  }>;
  salesByGenre: Array<{ genre: string; sales: number; revenueCents: number }>;
  monthlyRevenue: Array<{ label: string; revenueCents: number; orders: number }>;
  chatbotStats: {
    totalConversations: number;
    totalMessages: number;
    assistantMessages: number;
  };
}

export function formatMoney(cents: number): string {
  return `$${(cents / 100).toFixed(2)}`;
}
