import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { onAuthStateChanged } from 'firebase/auth';
import { Menu, X } from 'lucide-react';
import { auth, authFetch, logOut, signInWithGoogle } from './lib/firebase';
import type {
  Author,
  Book,
  CartItem,
  Genre,
  Order,
  ReadingList,
  Review,
  UserProfile,
} from './lib/types';
import { HomeView } from './components/HomeView';
import { ExploreView } from './components/ExploreView';
import { BookDetailsView } from './components/BookDetailsView';
import { DashboardView } from './components/DashboardView';
import { AdminView } from './components/AdminView';
import { CartDrawer } from './components/CartDrawer';
import { LumiChatWidget } from './components/LumiChatWidget';

type ActiveRoute = 'home' | 'explore' | 'details' | 'dashboard' | 'admin';

export default function App() {
  const [route, setRoute] = useState<ActiveRoute>('home');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  // Home & catalogue state
  const [featured, setFeatured] = useState<Book[]>([]);
  const [bestsellers, setBestsellers] = useState<Book[]>([]);
  const [newArrivals, setNewArrivals] = useState<Book[]>([]);
  const [trending, setTrending] = useState<Book[]>([]);
  const [staffPicks, setStaffPicks] = useState<Book[]>([]);
  const [genres, setGenres] = useState<Genre[]>([]);
  const [popularAuthors, setPopularAuthors] = useState<Author[]>([]);
  const [homeLoading, setHomeLoading] = useState(true);

  // Navigation context
  const [exploreQuery, setExploreQuery] = useState('');
  const [exploreGenre, setExploreGenre] = useState('all');
  const [selectedBookId, setSelectedBookId] = useState<number | null>(null);

  // Auth & user library state
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [cartItems, setCartItems] = useState<CartItem[]>([]);
  const [wishlistBooks, setWishlistBooks] = useState<Book[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);
  const [readingLists, setReadingLists] = useState<ReadingList[]>([]);
  const [recentlyViewed, setRecentlyViewed] = useState<Book[]>([]);
  const [recommended, setRecommended] = useState<Book[]>([]);
  const [myReviews, setMyReviews] = useState<Review[]>([]);

  // Drawers & UI notifications
  const [cartOpen, setCartOpen] = useState(false);
  const [lumiOpen, setLumiOpen] = useState(false);
  const [lumiInitialPrompt, setLumiInitialPrompt] = useState<string | undefined>(undefined);
  const [toast, setToast] = useState<string | null>(null);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    setTimeout(() => {
      setToast((curr) => (curr === msg ? null : curr));
    }, 2800);
  }, []);

  const loadHome = useCallback(async () => {
    try {
      const res = await fetch('/api/home');
      const data = await res.json();
      if (res.ok) {
        setFeatured(data.featured || []);
        setBestsellers(data.bestsellers || []);
        setNewArrivals(data.newArrivals || []);
        setTrending(data.trending || []);
        setStaffPicks(data.staffPicks || []);
        setGenres(data.genres || []);
        setPopularAuthors(data.popularAuthors || []);
      }
    } catch {
      showToast('Could not load bookstore shelves.');
    } finally {
      setHomeLoading(false);
    }
  }, [showToast]);

  const loadCart = useCallback(async () => {
    try {
      const res = await authFetch('/api/cart');
      if (res.ok) {
        const data = await res.json();
        setCartItems(data.items || []);
      }
    } catch {
      // ignore if signed out
    }
  }, []);

  const loadDashboard = useCallback(async () => {
    try {
      const res = await authFetch('/api/user/dashboard');
      if (res.ok) {
        const data = await res.json();
        setWishlistBooks(data.wishlist || []);
        setOrders(data.orders || []);
        setReadingLists(data.readingLists || []);
        setRecentlyViewed(data.recentlyViewed || []);
        setRecommended(data.recommended || []);
        setMyReviews(data.reviews || []);
      }
    } catch {
      // ignore if signed out
    }
  }, []);

  const syncUserSession = useCallback(async () => {
    try {
      const res = await authFetch('/api/auth/me');
      if (res.ok) {
        const data = await res.json();
        setProfile(data.user);
        await Promise.all([loadCart(), loadDashboard()]);
      }
    } catch {
      setProfile(null);
    }
  }, [loadCart, loadDashboard]);

  useEffect(() => {
    void loadHome();
  }, [loadHome]);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (fbUser) => {
      if (fbUser) {
        await syncUserSession();
      } else {
        setProfile(null);
        setCartItems([]);
        setWishlistBooks([]);
        setOrders([]);
        setReadingLists([]);
        setRecentlyViewed([]);
        setRecommended([]);
        setMyReviews([]);
      }
      setAuthReady(true);
    });
    return () => unsub();
  }, [syncUserSession]);

  const wishlistIds = useMemo(
    () => new Set(wishlistBooks.map((b) => b.id)),
    [wishlistBooks]
  );

  const bagCount = useMemo(
    () => cartItems.reduce((sum, i) => sum + i.quantity, 0),
    [cartItems]
  );

  const navigate = (nextRoute: ActiveRoute) => {
    setRoute(nextRoute);
    setMobileMenuOpen(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleSignIn = async () => {
    try {
      await signInWithGoogle();
      showToast('Welcome to The Literary Haven.');
    } catch (err) {
      const msg = err instanceof Error ? err.message : '';
      if (!msg.includes('popup-closed-by-user')) {
        showToast('Sign-in was cancelled or blocked.');
      }
    }
  };

  const handleSignOut = async () => {
    await logOut();
    navigate('home');
    showToast('Signed out.');
  };

  const handleAddToCart = async (book: Book, qty = 1) => {
    if (!profile) {
      showToast('Please sign in to add books to your bag.');
      void handleSignIn();
      return;
    }
    try {
      const res = await authFetch('/api/cart/items', {
        method: 'POST',
        body: JSON.stringify({ bookId: book.id, quantity: qty }),
      });
      const data = await res.json();
      if (!res.ok) {
        showToast(data.error || 'Could not add book.');
        return;
      }
      await loadCart();
      setCartOpen(true);
      showToast(`Added "${book.title}" to your bag.`);
    } catch {
      showToast('Could not update shopping bag.');
    }
  };

  const handleUpdateCartQty = async (bookId: number, qty: number) => {
    const res = await authFetch(`/api/cart/items/${bookId}`, {
      method: 'PATCH',
      body: JSON.stringify({ quantity: qty }),
    });
    if (res.ok) await loadCart();
  };

  const handleRemoveCartItem = async (bookId: number) => {
    const res = await authFetch(`/api/cart/items/${bookId}`, { method: 'DELETE' });
    if (res.ok) await loadCart();
  };

  const handleToggleWishlist = async (book: Book) => {
    if (!profile) {
      showToast('Please sign in to save books to your wishlist.');
      void handleSignIn();
      return;
    }
    const exists = wishlistIds.has(book.id);
    if (exists) {
      const res = await authFetch(`/api/wishlist/${book.id}`, { method: 'DELETE' });
      if (res.ok) {
        setWishlistBooks((prev) => prev.filter((b) => b.id !== book.id));
        showToast(`Removed "${book.title}" from wishlist.`);
      }
    } else {
      const res = await authFetch('/api/wishlist', {
        method: 'POST',
        body: JSON.stringify({ bookId: book.id }),
      });
      if (res.ok) {
        setWishlistBooks((prev) => [book, ...prev]);
        showToast(`Saved "${book.title}" to wishlist.`);
      }
    }
  };

  const handleSelectBook = (book: Book) => {
    setSelectedBookId(book.id);
    navigate('details');
  };

  const handleSearchSubmit = (q: string) => {
    setExploreQuery(q);
    setExploreGenre('all');
    navigate('explore');
  };

  const handleExploreGenre = (slug: string) => {
    setExploreGenre(slug);
    setExploreQuery('');
    navigate('explore');
  };

  const handleAskLumi = (prompt?: string) => {
    setLumiInitialPrompt(prompt);
    setLumiOpen(true);
  };

  const isAdmin = profile?.roleName === 'admin';

  return (
    <div className="min-h-screen flex flex-col bg-[#F4F1DE] text-[#0D1B2A]">
      {/* Top Navigation Bar — Clean 3-zone contract */}
      <header className="sticky top-0 z-30 bg-[#0D1B2A] text-[#F4F1DE] border-b border-[#D4C4A8]/20">
        <div className="max-w-7xl mx-auto px-6 lg:px-10 h-16 flex items-center justify-between gap-8">
          {/* Zone 1: Single wordmark */}
          <button
            type="button"
            onClick={() => navigate('home')}
            className="font-serif text-xl sm:text-2xl font-semibold tracking-tight text-[#F4F1DE] whitespace-nowrap shrink-0 cursor-pointer"
          >
            The Literary Haven
          </button>

          {/* Zone 2: 4–5 concise single-line text nav links */}
          <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-[#F4F1DE]/80">
            <button
              type="button"
              onClick={() => navigate('home')}
              className={`hover:text-[#F4F1DE] transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                route === 'home' ? 'text-[#D4C4A8] underline underline-offset-8' : ''
              }`}
            >
              Home
            </button>
            <button
              type="button"
              onClick={() => handleExploreGenre('all')}
              className={`hover:text-[#F4F1DE] transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                route === 'explore' ? 'text-[#D4C4A8] underline underline-offset-8' : ''
              }`}
            >
              Explore
            </button>
            <button
              type="button"
              onClick={() => navigate('dashboard')}
              className={`hover:text-[#F4F1DE] transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                route === 'dashboard' ? 'text-[#D4C4A8] underline underline-offset-8' : ''
              }`}
            >
              My Space
            </button>
            <button
              type="button"
              onClick={() => setCartOpen(true)}
              className="hover:text-[#F4F1DE] transition-colors whitespace-nowrap shrink-0 tabular-nums cursor-pointer"
            >
              Bag{bagCount > 0 ? ` (${bagCount})` : ''}
            </button>
            {isAdmin && (
              <button
                type="button"
                onClick={() => navigate('admin')}
                className={`hover:text-[#F4F1DE] transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  route === 'admin' ? 'text-[#D4C4A8] underline underline-offset-8' : ''
                }`}
              >
                Admin
              </button>
            )}
          </nav>

          {/* Zone 3: 1 primary action */}
          <div className="hidden md:flex items-center shrink-0">
            {profile ? (
              <button
                type="button"
                onClick={handleSignOut}
                className="px-4 py-2 rounded-md text-xs font-medium bg-[#415A77] text-[#F4F1DE] hover:bg-[#778D7A] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                Sign Out
              </button>
            ) : (
              <button
                type="button"
                disabled={!authReady}
                onClick={handleSignIn}
                className="px-4 py-2 rounded-md text-xs font-medium bg-[#D4C4A8] text-[#0D1B2A] hover:bg-[#F4F1DE] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                Sign In
              </button>
            )}
          </div>

          {/* Mobile menu trigger */}
          <button
            type="button"
            onClick={() => setMobileMenuOpen((v) => !v)}
            aria-label="Toggle menu"
            className="md:hidden p-2 rounded-md text-[#F4F1DE] hover:bg-[#1B263B] cursor-pointer"
          >
            {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>

        {/* Mobile Menu */}
        {mobileMenuOpen && (
          <div className="md:hidden bg-[#1B263B] border-t border-[#D4C4A8]/20 px-6 py-4 space-y-2 text-sm">
            <button type="button" onClick={() => navigate('home')} className="block w-full text-left py-2">Home</button>
            <button type="button" onClick={() => handleExploreGenre('all')} className="block w-full text-left py-2">Explore Books</button>
            <button type="button" onClick={() => navigate('dashboard')} className="block w-full text-left py-2">My Reading Space</button>
            <button type="button" onClick={() => { setMobileMenuOpen(false); setCartOpen(true); }} className="block w-full text-left py-2">
              Shopping Bag ({bagCount})
            </button>
            {isAdmin && (
              <button type="button" onClick={() => navigate('admin')} className="block w-full text-left py-2 text-[#D4C4A8]">
                Admin Dashboard
              </button>
            )}
            <div className="pt-2 border-t border-[#D4C4A8]/20">
              {profile ? (
                <button type="button" onClick={handleSignOut} className="w-full py-2.5 rounded-md bg-[#415A77] text-[#F4F1DE] font-medium">
                  Sign Out ({profile.fullName})
                </button>
              ) : (
                <button type="button" onClick={handleSignIn} className="w-full py-2.5 rounded-md bg-[#D4C4A8] text-[#0D1B2A] font-medium">
                  Sign In with Google
                </button>
              )}
            </div>
          </div>
        )}
      </header>

      {/* Main Content */}
      <main className="flex-1">
        {route === 'home' && (
          homeLoading ? (
            <div className="max-w-7xl mx-auto px-6 lg:px-10 py-24 text-center">
              <p className="font-serif text-2xl text-[#1B263B]/70">Opening the shelves...</p>
            </div>
          ) : (
            <HomeView
              featured={featured}
              bestsellers={bestsellers}
              newArrivals={newArrivals}
              trending={trending}
              staffPicks={staffPicks}
              genres={genres}
              popularAuthors={popularAuthors}
              wishlistIds={wishlistIds}
              onSearchSubmit={handleSearchSubmit}
              onExploreGenre={handleExploreGenre}
              onSelectBook={handleSelectBook}
              onAddToCart={(b) => void handleAddToCart(b, 1)}
              onToggleWishlist={(b) => void handleToggleWishlist(b)}
              onAskLumi={handleAskLumi}
            />
          )
        )}

        {route === 'explore' && (
          <ExploreView
            genres={genres}
            initialQuery={exploreQuery}
            initialGenre={exploreGenre}
            wishlistIds={wishlistIds}
            onSelectBook={handleSelectBook}
            onAddToCart={(b) => void handleAddToCart(b, 1)}
            onToggleWishlist={(b) => void handleToggleWishlist(b)}
          />
        )}

        {route === 'details' && selectedBookId !== null && (
          <BookDetailsView
            bookId={selectedBookId}
            isSignedIn={Boolean(profile)}
            wishlistIds={wishlistIds}
            readingLists={readingLists}
            onBack={() => navigate('explore')}
            onSelectBook={handleSelectBook}
            onAddToCart={(b, qty) => void handleAddToCart(b, qty)}
            onToggleWishlist={(b) => void handleToggleWishlist(b)}
            onRefreshDashboard={() => void loadDashboard()}
            onSignInRequest={() => void handleSignIn()}
          />
        )}

        {route === 'dashboard' && (
          <DashboardView
            profile={profile}
            genres={genres}
            wishlist={wishlistBooks}
            orders={orders}
            readingLists={readingLists}
            recentlyViewed={recentlyViewed}
            recommended={recommended}
            reviews={myReviews}
            wishlistIds={wishlistIds}
            onSignInRequest={() => void handleSignIn()}
            onSelectBook={handleSelectBook}
            onAddToCart={(b) => void handleAddToCart(b, 1)}
            onToggleWishlist={(b) => void handleToggleWishlist(b)}
            onRefresh={() => void syncUserSession()}
          />
        )}

        {route === 'admin' && (
          <AdminView
            isAdmin={isAdmin}
            genres={genres}
            onRefreshGlobal={() => void loadHome()}
          />
        )}
      </main>

      {/* Editorial Footer */}
      <footer className="bg-[#0D1B2A] text-[#F4F1DE] border-t border-[#D4C4A8]/20 mt-16">
        <div className="max-w-7xl mx-auto px-6 lg:px-10 py-14 grid sm:grid-cols-2 lg:grid-cols-4 gap-10">
          <div className="lg:col-span-2 space-y-3">
            <h2 className="font-serif text-2xl font-semibold text-[#F4F1DE]">
              The Literary Haven
            </h2>
            <p className="text-sm text-[#D4C4A8]">Every Book Opens a New World.</p>
            <p className="text-sm text-[#F4F1DE]/70 max-w-md leading-relaxed">
              An editorial online bookshop offering curated titles across sixteen genres, personal reading spaces, and Lumi, an AI reading companion grounded in our live shelves.
            </p>
          </div>
          <div className="space-y-2.5 text-sm">
            <p className="text-xs tracking-[0.14em] uppercase text-[#D4C4A8] mb-3">Shelves</p>
            <button type="button" onClick={() => handleExploreGenre('fiction')} className="block text-[#F4F1DE]/80 hover:text-[#D4C4A8] cursor-pointer">Fiction</button>
            <button type="button" onClick={() => handleExploreGenre('mystery')} className="block text-[#F4F1DE]/80 hover:text-[#D4C4A8] cursor-pointer">Mystery &amp; Thriller</button>
            <button type="button" onClick={() => handleExploreGenre('fantasy')} className="block text-[#F4F1DE]/80 hover:text-[#D4C4A8] cursor-pointer">Fantasy &amp; Sci-Fi</button>
            <button type="button" onClick={() => handleExploreGenre('philosophy')} className="block text-[#F4F1DE]/80 hover:text-[#D4C4A8] cursor-pointer">Philosophy &amp; Classics</button>
          </div>
          <div className="space-y-2.5 text-sm">
            <p className="text-xs tracking-[0.14em] uppercase text-[#D4C4A8] mb-3">Account</p>
            <button type="button" onClick={() => navigate('dashboard')} className="block text-[#F4F1DE]/80 hover:text-[#D4C4A8] cursor-pointer">My Reading Space</button>
            <button type="button" onClick={() => setCartOpen(true)} className="block text-[#F4F1DE]/80 hover:text-[#D4C4A8] cursor-pointer">Shopping Bag</button>
            <button type="button" onClick={() => handleAskLumi()} className="block text-[#F4F1DE]/80 hover:text-[#D4C4A8] cursor-pointer">Ask Lumi</button>
            {isAdmin && (
              <button type="button" onClick={() => navigate('admin')} className="block text-[#F4F1DE]/80 hover:text-[#D4C4A8] cursor-pointer">Admin Dashboard</button>
            )}
          </div>
        </div>
        <div className="border-t border-[#D4C4A8]/15">
          <div className="max-w-7xl mx-auto px-6 lg:px-10 py-5 flex flex-col sm:flex-row justify-between items-center gap-2 text-xs text-[#F4F1DE]/60">
            <span>&copy; {new Date().getFullYear()} The Literary Haven. All rights reserved.</span>
            <span>Demo Checkout Sandbox · Free shipping on orders over $40</span>
          </div>
        </div>
      </footer>

      {/* Toast Feedback */}
      {toast && (
        <div className="fixed top-20 right-5 z-50 px-4 py-3 rounded-lg bg-[#0D1B2A] text-[#F4F1DE] text-xs font-medium shadow-lg border border-[#D4C4A8]/40">
          {toast}
        </div>
      )}

      {/* Shopping Bag Drawer */}
      <CartDrawer
        open={cartOpen}
        items={cartItems}
        isSignedIn={Boolean(profile)}
        onClose={() => setCartOpen(false)}
        onSignInRequest={() => void handleSignIn()}
        onUpdateQty={handleUpdateCartQty}
        onRemoveItem={handleRemoveCartItem}
        onOrderComplete={() => {
          void loadCart();
          void loadDashboard();
          void loadHome();
        }}
      />

      {/* Lumi AI Reading Companion */}
      <LumiChatWidget
        open={lumiOpen}
        isSignedIn={Boolean(profile)}
        initialPrompt={lumiInitialPrompt}
        onToggleOpen={setLumiOpen}
        onClearInitialPrompt={() => setLumiInitialPrompt(undefined)}
        onSelectBook={handleSelectBook}
        onAddToCart={(b) => void handleAddToCart(b, 1)}
      />
    </div>
  );
}
