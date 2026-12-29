import React, { useEffect, useState } from 'react';
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  BarElement,
  Title,
  Tooltip,
  Legend,
} from 'chart.js';
import { Bar } from 'react-chartjs-2';
import { ShieldCheck, Trash2 } from 'lucide-react';
import type { AdminOverview, Book, Coupon, Genre, Order, Review } from '../lib/types';
import { formatMoney } from '../lib/types';
import { authFetch } from '../lib/firebase';

ChartJS.register(CategoryScale, LinearScale, BarElement, Title, Tooltip, Legend);

interface AdminViewProps {
  isAdmin: boolean;
  genres: Genre[];
  onRefreshGlobal: () => void;
}

type AdminTab = 'overview' | 'books' | 'genres' | 'orders' | 'reviews' | 'users' | 'coupons';

export function AdminView({ isAdmin, genres, onRefreshGlobal }: AdminViewProps) {
  const [tab, setTab] = useState<AdminTab>('overview');
  const [overview, setOverview] = useState<AdminOverview | null>(null);
  const [allBooks, setAllBooks] = useState<Book[]>([]);
  const [allOrders, setAllOrders] = useState<Order[]>([]);
  const [allReviews, setAllReviews] = useState<Review[]>([]);
  const [allUsers, setAllUsers] = useState<Array<{ id: number; fullName: string; email: string; username: string; roleName: string; isActive: boolean; createdAt: string }>>([]);
  const [allCoupons, setAllCoupons] = useState<Coupon[]>([]);
  const [statusMsg, setStatusMsg] = useState('');

  // New Book Form
  const [bookTitle, setBookTitle] = useState('');
  const [bookAuthor, setBookAuthor] = useState('');
  const [bookIsbn, setBookIsbn] = useState('');
  const [bookGenreId, setBookGenreId] = useState<number>(genres[0]?.id ?? 1);
  const [bookPrice, setBookPrice] = useState('22.00');
  const [bookStock, setBookStock] = useState('20');
  const [bookYear, setBookYear] = useState('2026');
  const [bookDesc, setBookDesc] = useState('');
  const [bookPalette, setBookPalette] = useState<'navy' | 'slate' | 'dusty' | 'sage' | 'sand'>('navy');

  // New Genre & Coupon
  const [genreName, setGenreName] = useState('');
  const [couponCode, setCouponCode] = useState('');
  const [couponPct, setCouponPct] = useState('15');
  const [couponMin, setCouponMin] = useState('25');

  const loadAll = async () => {
    if (!isAdmin) return;
    try {
      const [ovRes, bkRes, ordRes, revRes, usrRes, cpnRes] = await Promise.all([
        authFetch('/api/admin/overview'),
        fetch('/api/books?pageSize=24'),
        authFetch('/api/admin/orders'),
        authFetch('/api/admin/reviews'),
        authFetch('/api/admin/users'),
        authFetch('/api/admin/coupons'),
      ]);
      if (ovRes.ok) setOverview(await ovRes.json());
      if (bkRes.ok) {
        const d = await bkRes.json();
        setAllBooks(d.books || []);
      }
      if (ordRes.ok) {
        const d = await ordRes.json();
        setAllOrders(d.orders || []);
      }
      if (revRes.ok) {
        const d = await revRes.json();
        setAllReviews(d.reviews || []);
      }
      if (usrRes.ok) {
        const d = await usrRes.json();
        setAllUsers(d.users || []);
      }
      if (cpnRes.ok) {
        const d = await cpnRes.json();
        setAllCoupons(d.coupons || []);
      }
    } catch {
      setStatusMsg('Could not load admin data.');
    }
  };

  useEffect(() => {
    void loadAll();
  }, [isAdmin]);

  if (!isAdmin) {
    return (
      <div className="max-w-2xl mx-auto px-6 py-24 text-center space-y-4">
        <ShieldCheck className="w-12 h-12 mx-auto text-[#415A77]" />
        <h1 className="font-serif text-3xl font-semibold">Administrator Access Only</h1>
        <p className="text-sm text-[#1B263B]/75">
          This console is restricted to authorized bookstore administrators. The first authenticated account in this workspace receives administrator access automatically.
        </p>
      </div>
    );
  }

  const handleAddBook = async (e: React.FormEvent) => {
    e.preventDefault();
    setStatusMsg('');
    const res = await authFetch('/api/admin/books', {
      method: 'POST',
      body: JSON.stringify({
        title: bookTitle,
        authorName: bookAuthor,
        isbn: bookIsbn,
        genreId: Number(bookGenreId),
        priceDollars: Number(bookPrice),
        stockQuantity: Number(bookStock),
        publishedYear: Number(bookYear),
        description: bookDesc,
        coverPalette: bookPalette,
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      setStatusMsg(data.error || 'Could not add book.');
      return;
    }
    setBookTitle('');
    setBookAuthor('');
    setBookIsbn('');
    setBookDesc('');
    setStatusMsg(`Added "${data.book.title}" to catalogue.`);
    void loadAll();
    onRefreshGlobal();
  };

  const handleQuickStock = async (book: Book, delta: number) => {
    const next = Math.max(0, book.stockQuantity + delta);
    const res = await authFetch(`/api/admin/books/${book.id}`, {
      method: 'PUT',
      body: JSON.stringify({ stockQuantity: next }),
    });
    if (res.ok) {
      void loadAll();
      onRefreshGlobal();
    }
  };

  const handleDeleteBook = async (bookId: number) => {
    const res = await authFetch(`/api/admin/books/${bookId}`, { method: 'DELETE' });
    const data = await res.json();
    if (!res.ok) {
      setStatusMsg(data.error || 'Could not delete book.');
      return;
    }
    void loadAll();
    onRefreshGlobal();
  };

  const handleAddGenre = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await authFetch('/api/admin/genres', {
      method: 'POST',
      body: JSON.stringify({ name: genreName }),
    });
    const data = await res.json();
    if (!res.ok) {
      setStatusMsg(data.error || 'Could not create genre.');
      return;
    }
    setGenreName('');
    setStatusMsg(`Created genre "${data.genre.name}".`);
    void loadAll();
    onRefreshGlobal();
  };

  const handleOrderStatus = async (orderId: number, status: string) => {
    const res = await authFetch(`/api/admin/orders/${orderId}`, {
      method: 'PATCH',
      body: JSON.stringify({ status }),
    });
    if (res.ok) void loadAll();
  };

  const handleToggleReview = async (rev: Review) => {
    const res = await authFetch(`/api/admin/reviews/${rev.id}`, {
      method: 'PATCH',
      body: JSON.stringify({ isApproved: !rev.isApproved }),
    });
    if (res.ok) void loadAll();
  };

  const handleDeleteReview = async (reviewId: number) => {
    const res = await authFetch(`/api/admin/reviews/${reviewId}`, { method: 'DELETE' });
    if (res.ok) void loadAll();
  };

  const handleToggleUser = async (id: number, current: boolean) => {
    const res = await authFetch(`/api/admin/users/${id}`, {
      method: 'PATCH',
      body: JSON.stringify({ isActive: !current }),
    });
    if (res.ok) void loadAll();
  };

  const handleAddCoupon = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await authFetch('/api/admin/coupons', {
      method: 'POST',
      body: JSON.stringify({
        code: couponCode,
        discountPercent: Number(couponPct),
        minOrderDollars: Number(couponMin),
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      setStatusMsg(data.error || 'Could not create coupon.');
      return;
    }
    setCouponCode('');
    setStatusMsg(`Coupon ${data.coupon.code} created.`);
    void loadAll();
  };

  const genreChartData = {
    labels: overview?.salesByGenre.map((g) => g.genre) ?? [],
    datasets: [
      {
        label: 'Catalogue Revenue ($)',
        data: overview?.salesByGenre.map((g) => Number((g.revenueCents / 100).toFixed(2))) ?? [],
        backgroundColor: '#415A77',
        borderRadius: 4,
      },
    ],
  };

  const monthlyChartData = {
    labels: overview?.monthlyRevenue.map((m) => m.label) ?? [],
    datasets: [
      {
        label: 'Order Revenue ($)',
        data: overview?.monthlyRevenue.map((m) => Number((m.revenueCents / 100).toFixed(2))) ?? [],
        backgroundColor: '#778D7A',
        borderRadius: 4,
      },
    ],
  };

  return (
    <div className="max-w-7xl mx-auto px-6 lg:px-10 py-12 lg:py-16">
      <div className="pb-6 border-b border-[#D4C4A8] flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div>
          <p className="text-xs tracking-[0.14em] uppercase text-[#415A77]">Administration</p>
          <h1 className="font-serif text-3xl sm:text-4xl font-semibold text-[#0D1B2A] mt-1">
            Store Management &amp; Analytics
          </h1>
        </div>
        <div className="flex gap-1 p-1 rounded-lg bg-[#EBE6CC] overflow-x-auto">
          {(
            [
              ['overview', 'Overview'],
              ['books', 'Books & Stock'],
              ['genres', 'Genres'],
              ['orders', 'Orders'],
              ['reviews', 'Reviews'],
              ['users', 'Users'],
              ['coupons', 'Coupons'],
            ] as Array<[AdminTab, string]>
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => setTab(key)}
              className={`px-3 py-1.5 rounded-md text-xs font-medium whitespace-nowrap cursor-pointer ${
                tab === key ? 'bg-[#0D1B2A] text-[#F4F1DE]' : 'text-[#1B263B] hover:bg-[#D4C4A8]/50'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {statusMsg && (
        <p className="mt-4 px-4 py-2.5 rounded-md bg-[#EBE6CC] border border-[#D4C4A8] text-xs text-[#0D1B2A]">
          {statusMsg}
        </p>
      )}

      <div className="mt-8">
        {tab === 'overview' && overview && (
          <div className="space-y-10">
            <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-6 pb-8 border-b border-[#D4C4A8]">
              {[
                { label: 'Users', value: overview.totalUsers },
                { label: 'Books', value: overview.totalBooks },
                { label: 'Genres', value: overview.totalGenres },
                { label: 'Orders', value: overview.totalOrders },
                { label: 'Revenue', value: formatMoney(overview.totalRevenueCents) },
                { label: 'Lumi Chats', value: overview.chatbotStats.totalConversations },
              ].map((k) => (
                <div key={k.label}>
                  <p className="text-xs text-[#415A77]">{k.label}</p>
                  <p className="font-serif text-2xl font-semibold text-[#0D1B2A] tabular-nums mt-1">
                    {k.value}
                  </p>
                </div>
              ))}
            </div>

            <div className="grid lg:grid-cols-2 gap-8">
              <div className="rounded-xl border border-[#D4C4A8] bg-white/70 p-6">
                <h3 className="font-serif text-lg font-semibold mb-4">Revenue by Genre</h3>
                <div className="h-64">
                  <Bar
                    data={genreChartData}
                    options={{
                      responsive: true,
                      maintainAspectRatio: false,
                      plugins: { legend: { display: false } },
                    }}
                  />
                </div>
              </div>
              <div className="rounded-xl border border-[#D4C4A8] bg-white/70 p-6">
                <h3 className="font-serif text-lg font-semibold mb-4">Monthly Order Revenue</h3>
                <div className="h-64">
                  <Bar
                    data={monthlyChartData}
                    options={{
                      responsive: true,
                      maintainAspectRatio: false,
                      plugins: { legend: { display: false } },
                    }}
                  />
                </div>
              </div>
            </div>

            <div className="grid lg:grid-cols-2 gap-8">
              <div className="rounded-xl border border-[#D4C4A8] bg-[#EBE6CC]/55 p-6">
                <h3 className="font-serif text-lg font-semibold mb-4">Low-Stock Alerts (≤ 6)</h3>
                {overview.lowStockBooks.length === 0 ? (
                  <p className="text-xs text-[#5C7260]">All titles are well stocked.</p>
                ) : (
                  <div className="space-y-2.5 text-sm">
                    {overview.lowStockBooks.map((b) => (
                      <div key={b.id} className="flex justify-between items-center border-b border-[#D4C4A8]/70 pb-2">
                        <span className="truncate pr-3">{b.title}</span>
                        <span className="text-xs font-medium text-[#778D7A] tabular-nums shrink-0">
                          {b.stockQuantity} left
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="rounded-xl border border-[#D4C4A8] bg-[#EBE6CC]/55 p-6">
                <h3 className="font-serif text-lg font-semibold mb-4">Lumi AI Usage</h3>
                <dl className="grid grid-cols-3 gap-4 text-sm">
                  <div>
                    <dt className="text-xs text-[#415A77]">Conversations</dt>
                    <dd className="font-serif text-2xl font-semibold tabular-nums mt-1">
                      {overview.chatbotStats.totalConversations}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-xs text-[#415A77]">Total Messages</dt>
                    <dd className="font-serif text-2xl font-semibold tabular-nums mt-1">
                      {overview.chatbotStats.totalMessages}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-xs text-[#415A77]">AI Replies</dt>
                    <dd className="font-serif text-2xl font-semibold tabular-nums mt-1">
                      {overview.chatbotStats.assistantMessages}
                    </dd>
                  </div>
                </dl>
              </div>
            </div>
          </div>
        )}

        {tab === 'books' && (
          <div className="space-y-10">
            <form onSubmit={handleAddBook} className="rounded-xl border border-[#D4C4A8] bg-[#EBE6CC]/60 p-6 space-y-4">
              <h3 className="font-serif text-xl font-semibold">Add New Book</h3>
              <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
                <input required value={bookTitle} onChange={(e) => setBookTitle(e.target.value)} placeholder="Book title" className="px-3 py-2 rounded-md border border-[#D4C4A8] bg-white/85 text-sm" />
                <input required value={bookAuthor} onChange={(e) => setBookAuthor(e.target.value)} placeholder="Author name" className="px-3 py-2 rounded-md border border-[#D4C4A8] bg-white/85 text-sm" />
                <input required value={bookIsbn} onChange={(e) => setBookIsbn(e.target.value)} placeholder="ISBN (unique)" className="px-3 py-2 rounded-md border border-[#D4C4A8] bg-white/85 text-sm" />
                <select value={bookGenreId} onChange={(e) => setBookGenreId(Number(e.target.value))} className="px-3 py-2 rounded-md border border-[#D4C4A8] bg-white/85 text-sm">
                  {genres.map((g) => (
                    <option key={g.id} value={g.id}>{g.name}</option>
                  ))}
                </select>
                <input required type="number" step="0.01" value={bookPrice} onChange={(e) => setBookPrice(e.target.value)} placeholder="Price ($)" className="px-3 py-2 rounded-md border border-[#D4C4A8] bg-white/85 text-sm" />
                <div className="grid grid-cols-2 gap-2">
                  <input required type="number" value={bookStock} onChange={(e) => setBookStock(e.target.value)} placeholder="Stock" className="px-3 py-2 rounded-md border border-[#D4C4A8] bg-white/85 text-sm" />
                  <input required type="number" value={bookYear} onChange={(e) => setBookYear(e.target.value)} placeholder="Year" className="px-3 py-2 rounded-md border border-[#D4C4A8] bg-white/85 text-sm" />
                </div>
              </div>
              <div className="flex flex-col sm:flex-row gap-3">
                <textarea required rows={2} value={bookDesc} onChange={(e) => setBookDesc(e.target.value)} placeholder="Book synopsis..." className="flex-1 px-3 py-2 rounded-md border border-[#D4C4A8] bg-white/85 text-sm" />
                <div className="flex flex-col gap-2 sm:w-44">
                  <select value={bookPalette} onChange={(e) => setBookPalette(e.target.value as 'navy')} className="px-3 py-2 rounded-md border border-[#D4C4A8] bg-white/85 text-sm">
                    <option value="navy">Midnight Navy</option>
                    <option value="slate">Deep Slate</option>
                    <option value="dusty">Dusty Blue</option>
                    <option value="sage">Sage Green</option>
                    <option value="sand">Warm Sand</option>
                  </select>
                  <button type="submit" className="py-2 rounded-md bg-[#0D1B2A] text-[#F4F1DE] text-sm font-medium cursor-pointer">
                    Add to Catalogue
                  </button>
                </div>
              </div>
            </form>

            <div className="overflow-x-auto rounded-xl border border-[#D4C4A8] bg-white/70">
              <table className="w-full text-sm text-left">
                <thead className="border-b border-[#D4C4A8] bg-[#EBE6CC]/70 text-xs text-[#415A77]">
                  <tr>
                    <th className="py-3 px-4">Title</th>
                    <th className="py-3 px-4">Genre</th>
                    <th className="py-3 px-4 text-right">Price</th>
                    <th className="py-3 px-4 text-right">Stock</th>
                    <th className="py-3 px-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#D4C4A8]/60">
                  {allBooks.map((b) => (
                    <tr key={b.id}>
                      <td className="py-3 px-4 font-medium">{b.title}</td>
                      <td className="py-3 px-4 text-[#415A77]">{b.genreName}</td>
                      <td className="py-3 px-4 text-right tabular-nums">{formatMoney(b.finalPriceCents)}</td>
                      <td className="py-3 px-4 text-right tabular-nums">
                        <div className="inline-flex items-center gap-2">
                          <button type="button" onClick={() => handleQuickStock(b, -1)} className="px-1.5 border border-[#D4C4A8] rounded cursor-pointer">-</button>
                          <span className={b.stockQuantity <= 6 ? 'text-[#778D7A] font-semibold' : ''}>{b.stockQuantity}</span>
                          <button type="button" onClick={() => handleQuickStock(b, 5)} className="px-1.5 border border-[#D4C4A8] rounded cursor-pointer">+5</button>
                        </div>
                      </td>
                      <td className="py-3 px-4 text-right">
                        <button type="button" onClick={() => handleDeleteBook(b.id)} aria-label="Delete book" className="text-[#1B263B]/50 hover:text-red-700 cursor-pointer">
                          <Trash2 className="w-4 h-4 inline" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {tab === 'genres' && (
          <div className="space-y-6">
            <form onSubmit={handleAddGenre} className="flex gap-2 max-w-md">
              <input required value={genreName} onChange={(e) => setGenreName(e.target.value)} placeholder="New genre name" className="flex-1 px-3 py-2 rounded-md border border-[#D4C4A8] bg-white/85 text-sm" />
              <button type="submit" className="px-5 py-2 rounded-md bg-[#0D1B2A] text-[#F4F1DE] text-sm font-medium cursor-pointer">Add Genre</button>
            </form>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
              {genres.map((g) => (
                <div key={g.id} className="p-4 rounded-lg border border-[#D4C4A8] bg-white/70">
                  <p className="font-serif font-semibold">{g.name}</p>
                  <p className="text-xs text-[#415A77] tabular-nums">{g.bookCount ?? 0} titles</p>
                </div>
              ))}
            </div>
          </div>
        )}

        {tab === 'orders' && (
          <div className="overflow-x-auto rounded-xl border border-[#D4C4A8] bg-white/70">
            <table className="w-full text-sm text-left">
              <thead className="border-b border-[#D4C4A8] bg-[#EBE6CC]/70 text-xs text-[#415A77]">
                <tr>
                  <th className="py-3 px-4">Order</th>
                  <th className="py-3 px-4">Customer</th>
                  <th className="py-3 px-4 text-right">Total</th>
                  <th className="py-3 px-4">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#D4C4A8]/60">
                {allOrders.length === 0 ? (
                  <tr><td colSpan={4} className="py-8 text-center text-[#1B263B]/60">No orders yet.</td></tr>
                ) : (
                  allOrders.map((o) => (
                    <tr key={o.id}>
                      <td className="py-3 px-4 font-mono text-xs">{o.orderNumber}</td>
                      <td className="py-3 px-4">{o.userName || o.shippingName}</td>
                      <td className="py-3 px-4 text-right tabular-nums">{formatMoney(o.totalCents)}</td>
                      <td className="py-3 px-4">
                        <select
                          value={o.status}
                          onChange={(e) => handleOrderStatus(o.id, e.target.value)}
                          className="px-2 py-1 rounded border border-[#D4C4A8] bg-white text-xs"
                        >
                          {['Confirmed', 'Processing', 'Shipped', 'Delivered', 'Cancelled'].map((s) => (
                            <option key={s} value={s}>{s}</option>
                          ))}
                        </select>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        )}

        {tab === 'reviews' && (
          <div className="space-y-3">
            {allReviews.map((rev) => (
              <div key={rev.id} className="p-4 rounded-lg border border-[#D4C4A8] bg-white/70 flex items-start justify-between gap-4">
                <div>
                  <p className="text-sm font-semibold">{rev.bookTitle} <span className="font-normal text-[#415A77]">by {rev.userName} ({rev.rating}/5)</span></p>
                  <p className="text-sm text-[#1B263B]/80 mt-1">{rev.comment}</p>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => handleToggleReview(rev)}
                    className="px-3 py-1 rounded border border-[#D4C4A8] text-xs cursor-pointer"
                  >
                    {rev.isApproved ? 'Hide' : 'Approve'}
                  </button>
                  <button type="button" onClick={() => handleDeleteReview(rev.id)} className="text-[#1B263B]/50 hover:text-red-700 cursor-pointer">
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}

        {tab === 'users' && (
          <div className="overflow-x-auto rounded-xl border border-[#D4C4A8] bg-white/70">
            <table className="w-full text-sm text-left">
              <thead className="border-b border-[#D4C4A8] bg-[#EBE6CC]/70 text-xs text-[#415A77]">
                <tr>
                  <th className="py-3 px-4">Name</th>
                  <th className="py-3 px-4">Email</th>
                  <th className="py-3 px-4">Role</th>
                  <th className="py-3 px-4">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#D4C4A8]/60">
                {allUsers.map((u) => (
                  <tr key={u.id}>
                    <td className="py-3 px-4 font-medium">{u.fullName}</td>
                    <td className="py-3 px-4 text-[#415A77]">{u.email}</td>
                    <td className="py-3 px-4 capitalize">{u.roleName}</td>
                    <td className="py-3 px-4">
                      <button
                        type="button"
                        onClick={() => handleToggleUser(u.id, u.isActive)}
                        className="px-2.5 py-1 rounded border border-[#D4C4A8] text-xs cursor-pointer"
                      >
                        {u.isActive ? 'Active' : 'Suspended'}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {tab === 'coupons' && (
          <div className="space-y-6">
            <form onSubmit={handleAddCoupon} className="grid sm:grid-cols-4 gap-3 max-w-2xl">
              <input required value={couponCode} onChange={(e) => setCouponCode(e.target.value)} placeholder="CODE" className="px-3 py-2 rounded-md border border-[#D4C4A8] bg-white/85 text-sm uppercase" />
              <input required type="number" value={couponPct} onChange={(e) => setCouponPct(e.target.value)} placeholder="% Off" className="px-3 py-2 rounded-md border border-[#D4C4A8] bg-white/85 text-sm" />
              <input required type="number" value={couponMin} onChange={(e) => setCouponMin(e.target.value)} placeholder="Min ($)" className="px-3 py-2 rounded-md border border-[#D4C4A8] bg-white/85 text-sm" />
              <button type="submit" className="rounded-md bg-[#0D1B2A] text-[#F4F1DE] text-sm font-medium cursor-pointer">Create Coupon</button>
            </form>
            <div className="grid sm:grid-cols-3 gap-4">
              {allCoupons.map((c) => (
                <div key={c.id} className="p-4 rounded-lg border border-[#D4C4A8] bg-white/70 space-y-1">
                  <p className="font-mono font-semibold text-[#0D1B2A]">{c.code}</p>
                  <p className="text-xs text-[#5C7260]">{c.discountPercent}% off · Min {formatMoney(c.minOrderCents)}</p>
                  <p className="text-xs text-[#415A77] tabular-nums">Used {c.usedCount} / {c.maxUses}</p>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
