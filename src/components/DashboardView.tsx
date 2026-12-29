import React, { useState } from 'react';
import { BookMarked, Heart, Package, Plus, Star, Trash2, User } from 'lucide-react';
import type { Book, Genre, Order, ReadingList, Review, UserProfile } from '../lib/types';
import { formatMoney } from '../lib/types';
import { authFetch } from '../lib/firebase';
import { BookCard } from './BookCard';
import { BookCover } from './BookCover';

interface DashboardViewProps {
  profile: UserProfile | null;
  genres: Genre[];
  wishlist: Book[];
  orders: Order[];
  readingLists: ReadingList[];
  recentlyViewed: Book[];
  recommended: Book[];
  reviews: Review[];
  wishlistIds: Set<number>;
  onSignInRequest: () => void;
  onSelectBook: (book: Book) => void;
  onAddToCart: (book: Book) => void;
  onToggleWishlist: (book: Book) => void;
  onRefresh: () => void;
}

type DashTab = 'overview' | 'wishlist' | 'orders' | 'lists' | 'reviews' | 'profile';

export function DashboardView({
  profile,
  genres,
  wishlist,
  orders,
  readingLists,
  recentlyViewed,
  recommended,
  reviews,
  wishlistIds,
  onSignInRequest,
  onSelectBook,
  onAddToCart,
  onToggleWishlist,
  onRefresh,
}: DashboardViewProps) {
  const [tab, setTab] = useState<DashTab>('overview');
  const [fullName, setFullName] = useState(profile?.fullName ?? '');
  const [username, setUsername] = useState(profile?.username ?? '');
  const [bio, setBio] = useState(profile?.bio ?? '');
  const [favGenres, setFavGenres] = useState<number[]>(profile?.favoriteGenreIds ?? []);
  const [saveMsg, setSaveMsg] = useState('');

  const [newListName, setNewListName] = useState('');
  const [newListDesc, setNewListDesc] = useState('');

  if (!profile) {
    return (
      <div className="max-w-3xl mx-auto px-6 py-24 text-center space-y-5">
        <BookMarked className="w-12 h-12 mx-auto text-[#415A77]" />
        <h1 className="font-serif text-4xl font-semibold text-[#0D1B2A]">
          My Reading Space
        </h1>
        <p className="text-base text-[#1B263B]/80 max-w-md mx-auto">
          Sign in with your Google account to save your wishlist, build personal reading lists, track orders, and receive tailored picks.
        </p>
        <button
          type="button"
          onClick={onSignInRequest}
          className="px-7 py-3 rounded-md bg-[#0D1B2A] text-[#F4F1DE] text-sm font-medium hover:bg-[#1B263B] cursor-pointer"
        >
          Sign In to Your Library
        </button>
      </div>
    );
  }

  const toggleFavGenre = (genreId: number) => {
    setFavGenres((prev) =>
      prev.includes(genreId) ? prev.filter((id) => id !== genreId) : [...prev, genreId]
    );
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaveMsg('');
    const res = await authFetch('/api/user/profile', {
      method: 'PUT',
      body: JSON.stringify({
        fullName,
        username,
        bio,
        favoriteGenreIds: favGenres,
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      setSaveMsg(data.error || 'Could not save profile.');
      return;
    }
    setSaveMsg('Profile and favourite genres saved.');
    onRefresh();
  };

  const handleCreateList = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newListName.trim()) return;
    const res = await authFetch('/api/reading-lists', {
      method: 'POST',
      body: JSON.stringify({ name: newListName.trim(), description: newListDesc.trim() }),
    });
    if (res.ok) {
      setNewListName('');
      setNewListDesc('');
      onRefresh();
    }
  };

  const handleDeleteList = async (listId: number) => {
    const res = await authFetch(`/api/reading-lists/${listId}`, { method: 'DELETE' });
    if (res.ok) onRefresh();
  };

  const handleRemoveFromList = async (listId: number, bookId: number) => {
    const res = await authFetch(`/api/reading-lists/${listId}/items/${bookId}`, { method: 'DELETE' });
    if (res.ok) onRefresh();
  };

  return (
    <div className="max-w-7xl mx-auto px-6 lg:px-10 py-12 lg:py-16">
      <div className="pb-8 border-b border-[#D4C4A8] flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-xs tracking-[0.14em] uppercase text-[#415A77]">My Reading Space</p>
          <h1 className="font-serif text-3xl sm:text-4xl font-semibold text-[#0D1B2A] mt-1">
            Welcome, {profile.fullName}
          </h1>
          <p className="text-sm text-[#1B263B]/75 mt-1">
            {profile.email} · {profile.roleName === 'admin' ? 'Store Administrator' : 'Reader Member'}
          </p>
        </div>

        <div className="flex gap-1 p-1 rounded-lg bg-[#EBE6CC] overflow-x-auto">
          {(
            [
              ['overview', 'Overview'],
              ['wishlist', `Wishlist (${wishlist.length})`],
              ['orders', `Orders (${orders.length})`],
              ['lists', `Lists (${readingLists.length})`],
              ['reviews', `Reviews (${reviews.length})`],
              ['profile', 'Profile'],
            ] as Array<[DashTab, string]>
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

      <div className="mt-10">
        {tab === 'overview' && (
          <div className="space-y-14">
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-6 pb-8 border-b border-[#D4C4A8]">
              {[
                { label: 'Saved Wishlist', value: wishlist.length, icon: Heart },
                { label: 'Orders Placed', value: orders.length, icon: Package },
                { label: 'Reading Lists', value: readingLists.length, icon: BookMarked },
                { label: 'Reviews Written', value: reviews.length, icon: Star },
              ].map((stat) => (
                <div key={stat.label} className="space-y-1">
                  <div className="flex items-center gap-1.5 text-xs text-[#415A77]">
                    <stat.icon className="w-3.5 h-3.5" />
                    <span>{stat.label}</span>
                  </div>
                  <p className="font-serif text-3xl font-semibold text-[#0D1B2A] tabular-nums">
                    {stat.value}
                  </p>
                </div>
              ))}
            </div>

            {recentlyViewed.length > 0 && (
              <div>
                <h2 className="font-serif text-2xl font-semibold mb-6">Recently Viewed</h2>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-6">
                  {recentlyViewed.slice(0, 4).map((bk) => (
                    <BookCard
                      key={bk.id}
                      book={bk}
                      isWishlisted={wishlistIds.has(bk.id)}
                      onSelect={onSelectBook}
                      onAddToCart={onAddToCart}
                      onToggleWishlist={onToggleWishlist}
                    />
                  ))}
                </div>
              </div>
            )}

            <div>
              <h2 className="font-serif text-2xl font-semibold mb-6">Recommended for You</h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-8">
                {recommended.slice(0, 3).map((bk) => (
                  <BookCard
                    key={bk.id}
                    book={bk}
                    isWishlisted={wishlistIds.has(bk.id)}
                    onSelect={onSelectBook}
                    onAddToCart={onAddToCart}
                    onToggleWishlist={onToggleWishlist}
                  />
                ))}
              </div>
            </div>
          </div>
        )}

        {tab === 'wishlist' && (
          wishlist.length === 0 ? (
            <p className="py-16 text-center text-sm text-[#1B263B]/75">
              Your wishlist is empty. Tap the heart icon on any book to save it here.
            </p>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-8">
              {wishlist.map((bk) => (
                <BookCard
                  key={bk.id}
                  book={bk}
                  isWishlisted={true}
                  onSelect={onSelectBook}
                  onAddToCart={onAddToCart}
                  onToggleWishlist={onToggleWishlist}
                />
              ))}
            </div>
          )
        )}

        {tab === 'orders' && (
          orders.length === 0 ? (
            <p className="py-16 text-center text-sm text-[#1B263B]/75">
              You have not placed an order yet.
            </p>
          ) : (
            <div className="space-y-6">
              {orders.map((order) => (
                <div key={order.id} className="rounded-xl border border-[#D4C4A8] bg-[#EBE6CC]/55 p-6 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-4 pb-3 border-b border-[#D4C4A8]">
                    <div>
                      <p className="font-mono text-sm font-medium text-[#0D1B2A]">{order.orderNumber}</p>
                      <p className="text-xs text-[#415A77]">
                        {new Date(order.createdAt).toLocaleDateString()} · {order.paymentMethod}
                      </p>
                    </div>
                    <div className="text-right">
                      <p className="text-xs font-semibold text-[#5C7260]">{order.status}</p>
                      <p className="text-base font-semibold tabular-nums">{formatMoney(order.totalCents)}</p>
                    </div>
                  </div>
                  <div className="space-y-2 text-sm">
                    {order.items.map((item) => (
                      <div key={item.id} className="flex justify-between">
                        <span>
                          {item.bookTitle} <span className="text-[#415A77]">× {item.quantity}</span>
                        </span>
                        <span className="tabular-nums">{formatMoney(item.unitPriceCents * item.quantity)}</span>
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          )
        )}

        {tab === 'lists' && (
          <div className="space-y-10">
            <form onSubmit={handleCreateList} className="p-6 rounded-xl border border-[#D4C4A8] bg-[#EBE6CC]/60 flex flex-col md:flex-row gap-3">
              <input
                required
                value={newListName}
                onChange={(e) => setNewListName(e.target.value)}
                placeholder="New reading list name (e.g., Winter Classics)"
                className="flex-1 px-3 py-2 rounded-md border border-[#D4C4A8] bg-white/85 text-sm"
              />
              <input
                value={newListDesc}
                onChange={(e) => setNewListDesc(e.target.value)}
                placeholder="Short note (optional)"
                className="flex-1 px-3 py-2 rounded-md border border-[#D4C4A8] bg-white/85 text-sm"
              />
              <button
                type="submit"
                className="inline-flex items-center justify-center gap-1.5 px-5 py-2 rounded-md bg-[#0D1B2A] text-[#F4F1DE] text-sm font-medium cursor-pointer"
              >
                <Plus className="w-4 h-4" /> Create List
              </button>
            </form>

            {readingLists.length === 0 ? (
              <p className="text-sm text-[#1B263B]/75">Create your first list above, then save books directly from any book details page.</p>
            ) : (
              <div className="space-y-6">
                {readingLists.map((list) => (
                  <div key={list.id} className="rounded-xl border border-[#D4C4A8] bg-white/60 p-6 space-y-4">
                    <div className="flex items-start justify-between">
                      <div>
                        <h3 className="font-serif text-xl font-semibold text-[#0D1B2A]">{list.name}</h3>
                        {list.description && <p className="text-xs text-[#415A77] mt-0.5">{list.description}</p>}
                      </div>
                      <button
                        type="button"
                        onClick={() => handleDeleteList(list.id)}
                        className="p-1.5 text-[#1B263B]/50 hover:text-red-700 cursor-pointer"
                        aria-label="Delete list"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>

                    {list.items.length === 0 ? (
                      <p className="text-xs text-[#1B263B]/60">No books in this list yet.</p>
                    ) : (
                      <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
                        {list.items.map((item) => (
                          <div key={item.id} className="flex gap-3 p-3 rounded-lg border border-[#D4C4A8] bg-[#F4F1DE]">
                            <button type="button" onClick={() => onSelectBook(item.book)} className="w-12 shrink-0 cursor-pointer">
                              <BookCover book={item.book} compact />
                            </button>
                            <div className="flex-1 min-w-0">
                              <button type="button" onClick={() => onSelectBook(item.book)} className="text-left font-serif text-sm font-semibold line-clamp-1 hover:text-[#415A77] cursor-pointer">
                                {item.book.title}
                              </button>
                              <p className="text-xs text-[#5C7260] mt-0.5">{item.status}</p>
                              <button
                                type="button"
                                onClick={() => handleRemoveFromList(list.id, item.bookId)}
                                className="text-[11px] text-[#1B263B]/60 hover:text-red-700 mt-1 cursor-pointer"
                              >
                                Remove
                              </button>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {tab === 'reviews' && (
          reviews.length === 0 ? (
            <p className="py-16 text-center text-sm text-[#1B263B]/75">You have not written any reviews yet.</p>
          ) : (
            <div className="space-y-4">
              {reviews.map((rev) => (
                <div key={rev.id} className="pb-5 border-b border-[#D4C4A8] space-y-1.5">
                  <div className="flex justify-between text-xs text-[#415A77]">
                    <span className="font-serif text-base font-semibold text-[#0D1B2A]">{rev.bookTitle}</span>
                    <span>{new Date(rev.createdAt).toLocaleDateString()}</span>
                  </div>
                  <p className="text-sm text-[#1B263B]/85">{rev.comment}</p>
                </div>
              ))}
            </div>
          )
        )}

        {tab === 'profile' && (
          <form onSubmit={handleSaveProfile} className="max-w-2xl space-y-6">
            <div className="flex items-center gap-3 pb-4 border-b border-[#D4C4A8]">
              <User className="w-5 h-5 text-[#415A77]" />
              <h2 className="font-serif text-2xl font-semibold">Profile &amp; Preferences</h2>
            </div>
            <div className="grid sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-[#1B263B] mb-1">Full name</label>
                <input
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  className="w-full px-3 py-2 rounded-md border border-[#D4C4A8] bg-white/85 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#1B263B] mb-1">Username</label>
                <input
                  required
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  className="w-full px-3 py-2 rounded-md border border-[#D4C4A8] bg-white/85 text-sm"
                />
              </div>
            </div>
            <div>
              <label className="block text-xs font-medium text-[#1B263B] mb-1">Short reader bio</label>
              <textarea
                rows={3}
                value={bio}
                onChange={(e) => setBio(e.target.value)}
                className="w-full px-3 py-2 rounded-md border border-[#D4C4A8] bg-white/85 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#1B263B] mb-2">Favourite Genres</label>
              <div className="flex flex-wrap gap-2">
                {genres.map((g) => (
                  <button
                    key={g.id}
                    type="button"
                    onClick={() => toggleFavGenre(g.id)}
                    className={`px-3 py-1.5 rounded-md text-xs font-medium border cursor-pointer ${
                      favGenres.includes(g.id)
                        ? 'bg-[#0D1B2A] text-[#F4F1DE] border-[#0D1B2A]'
                        : 'bg-white/70 text-[#1B263B] border-[#D4C4A8]'
                    }`}
                  >
                    {g.name}
                  </button>
                ))}
              </div>
            </div>
            <div className="flex items-center gap-4">
              <button
                type="submit"
                className="px-6 py-2.5 rounded-md bg-[#415A77] text-[#F4F1DE] text-sm font-medium hover:bg-[#1B263B] cursor-pointer"
              >
                Save Changes
              </button>
              {saveMsg && <span className="text-xs text-[#5C7260]">{saveMsg}</span>}
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
