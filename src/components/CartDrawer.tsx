import React, { useState } from 'react';
import { CheckCircle2, Minus, Plus, ShoppingBag, Trash2, X } from 'lucide-react';
import type { CartItem, Order } from '../lib/types';
import { formatMoney } from '../lib/types';
import { authFetch } from '../lib/firebase';
import { BookCover } from './BookCover';

interface CartDrawerProps {
  open: boolean;
  items: CartItem[];
  isSignedIn: boolean;
  onClose: () => void;
  onSignInRequest: () => void;
  onUpdateQty: (bookId: number, qty: number) => Promise<void>;
  onRemoveItem: (bookId: number) => Promise<void>;
  onOrderComplete: (order: Order) => void;
}

export function CartDrawer({
  open,
  items,
  isSignedIn,
  onClose,
  onSignInRequest,
  onUpdateQty,
  onRemoveItem,
  onOrderComplete,
}: CartDrawerProps) {
  const [step, setStep] = useState<'bag' | 'checkout' | 'done'>('bag');
  const [couponInput, setCouponInput] = useState('');
  const [appliedCoupon, setAppliedCoupon] = useState<{ code: string; discountPercent: number } | null>(null);
  const [couponMsg, setCouponMsg] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [confirmedOrder, setConfirmedOrder] = useState<Order | null>(null);

  const [shippingName, setShippingName] = useState('');
  const [shippingPhone, setShippingPhone] = useState('');
  const [shippingAddress, setShippingAddress] = useState('');
  const [shippingCity, setShippingCity] = useState('');
  const [shippingPostal, setShippingPostal] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<'Demo Card Sandbox' | 'Cash on Delivery'>('Demo Card Sandbox');

  if (!open) return null;

  const subtotalCents = items.reduce(
    (sum, item) => sum + item.book.finalPriceCents * item.quantity,
    0
  );
  const discountCents = appliedCoupon
    ? Math.round(subtotalCents * (appliedCoupon.discountPercent / 100))
    : 0;
  const afterDiscount = Math.max(0, subtotalCents - discountCents);
  const shippingCents = items.length === 0 ? 0 : afterDiscount >= 4000 ? 0 : 495;
  const totalCents = afterDiscount + shippingCents;

  const applyCoupon = async () => {
    setCouponMsg('');
    if (!couponInput.trim()) return;
    try {
      const res = await authFetch('/api/coupons/validate', {
        method: 'POST',
        body: JSON.stringify({ code: couponInput.trim(), subtotalCents }),
      });
      const data = await res.json();
      if (!res.ok) {
        setAppliedCoupon(null);
        setCouponMsg(data.error || 'Invalid coupon.');
        return;
      }
      setAppliedCoupon(data.coupon);
      setCouponMsg(`Applied ${data.coupon.code} (${data.coupon.discountPercent}% off)`);
    } catch {
      setCouponMsg('Could not validate coupon.');
    }
  };

  const handleCheckout = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const res = await authFetch('/api/orders', {
        method: 'POST',
        body: JSON.stringify({
          shippingName,
          shippingPhone,
          shippingAddress,
          shippingCity,
          shippingPostal,
          paymentMethod,
          couponCode: appliedCoupon?.code,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Could not place order.');
        return;
      }
      setConfirmedOrder(data.order);
      setStep('done');
      setAppliedCoupon(null);
      setCouponInput('');
      onOrderComplete(data.order);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Checkout failed.');
    } finally {
      setSubmitting(false);
    }
  };

  const resetAndClose = () => {
    setStep('bag');
    setError('');
    setConfirmedOrder(null);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      <div className="absolute inset-0 bg-[#0D1B2A]/55 backdrop-blur-[2px]" onClick={resetAndClose} />
      <aside
        aria-label="Shopping Bag"
        className="relative w-full max-w-md bg-[#F4F1DE] text-[#0D1B2A] h-full flex flex-col shadow-2xl border-l border-[#D4C4A8]"
      >
        <div className="flex items-center justify-between px-6 py-5 border-b border-[#D4C4A8]">
          <div className="flex items-center gap-2.5">
            <ShoppingBag className="w-5 h-5 text-[#415A77]" />
            <h2 className="font-serif text-xl font-semibold">
              {step === 'bag' ? 'Your Shopping Bag' : step === 'checkout' ? 'Demo Checkout' : 'Order Confirmed'}
            </h2>
          </div>
          <button
            type="button"
            onClick={resetAndClose}
            aria-label="Close bag"
            className="p-2 rounded-md hover:bg-[#D4C4A8]/40 transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-6 py-5">
          {!isSignedIn ? (
            <div className="py-16 text-center space-y-4">
              <ShoppingBag className="w-10 h-10 mx-auto text-[#415A77]/60" />
              <p className="font-serif text-xl">Sign in to keep your bag</p>
              <p className="text-sm text-[#1B263B]/75 max-w-xs mx-auto">
                Your cart, coupons, and reading lists are saved directly to your personal account.
              </p>
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onSignInRequest();
                }}
                className="px-6 py-2.5 rounded-md bg-[#415A77] text-[#F4F1DE] text-sm font-medium hover:bg-[#1B263B] transition-colors cursor-pointer"
              >
                Sign In with Google
              </button>
            </div>
          ) : step === 'done' && confirmedOrder ? (
            <div className="py-10 text-center space-y-4">
              <CheckCircle2 className="w-12 h-12 mx-auto text-[#778D7A]" />
              <h3 className="font-serif text-2xl font-semibold">Thank you for your order</h3>
              <p className="text-sm text-[#1B263B]/80">
                Reference <span className="font-mono font-medium text-[#0D1B2A]">{confirmedOrder.orderNumber}</span> is confirmed and preparing for dispatch.
              </p>
              <div className="text-left bg-[#EBE6CC]/70 rounded-lg p-4 border border-[#D4C4A8] space-y-2 text-sm mt-4">
                <div className="flex justify-between">
                  <span className="text-[#1B263B]/70">Payment mode</span>
                  <span>{confirmedOrder.paymentMethod}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[#1B263B]/70">Shipping to</span>
                  <span className="text-right">{confirmedOrder.shippingCity}</span>
                </div>
                <div className="flex justify-between font-semibold border-t border-[#D4C4A8] pt-2 tabular-nums">
                  <span>Total paid</span>
                  <span>{formatMoney(confirmedOrder.totalCents)}</span>
                </div>
              </div>
              <button
                type="button"
                onClick={resetAndClose}
                className="mt-4 px-6 py-2.5 rounded-md bg-[#0D1B2A] text-[#F4F1DE] text-sm font-medium hover:bg-[#1B263B] cursor-pointer"
              >
                Continue Browsing
              </button>
            </div>
          ) : step === 'checkout' ? (
            <form id="checkout-form" onSubmit={handleCheckout} className="space-y-4">
              <p className="text-xs text-[#1B263B]/75 bg-[#EBE6CC] p-3 rounded-md border border-[#D4C4A8]">
                Demo Checkout Sandbox: No real card details are collected or stored.
              </p>
              {error && (
                <p className="text-xs text-red-800 bg-red-50 border border-red-200 p-3 rounded-md">
                  {error}
                </p>
              )}
              <div>
                <label className="block text-xs font-medium text-[#1B263B] mb-1">Full name</label>
                <input
                  required
                  value={shippingName}
                  onChange={(e) => setShippingName(e.target.value)}
                  className="w-full px-3 py-2 rounded-md border border-[#D4C4A8] bg-white/80 text-sm focus:outline-none focus:ring-2 focus:ring-[#415A77]"
                  placeholder="Elena Rostova"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#1B263B] mb-1">Phone number</label>
                <input
                  required
                  value={shippingPhone}
                  onChange={(e) => setShippingPhone(e.target.value)}
                  className="w-full px-3 py-2 rounded-md border border-[#D4C4A8] bg-white/80 text-sm focus:outline-none focus:ring-2 focus:ring-[#415A77]"
                  placeholder="+1 555 234 5678"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#1B263B] mb-1">Street address</label>
                <input
                  required
                  value={shippingAddress}
                  onChange={(e) => setShippingAddress(e.target.value)}
                  className="w-full px-3 py-2 rounded-md border border-[#D4C4A8] bg-white/80 text-sm focus:outline-none focus:ring-2 focus:ring-[#415A77]"
                  placeholder="42 Library Lane, Apt 3B"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-[#1B263B] mb-1">City</label>
                  <input
                    required
                    value={shippingCity}
                    onChange={(e) => setShippingCity(e.target.value)}
                    className="w-full px-3 py-2 rounded-md border border-[#D4C4A8] bg-white/80 text-sm focus:outline-none focus:ring-2 focus:ring-[#415A77]"
                    placeholder="Edinburgh"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#1B263B] mb-1">Postal code</label>
                  <input
                    required
                    value={shippingPostal}
                    onChange={(e) => setShippingPostal(e.target.value)}
                    className="w-full px-3 py-2 rounded-md border border-[#D4C4A8] bg-white/80 text-sm focus:outline-none focus:ring-2 focus:ring-[#415A77]"
                    placeholder="EH1 1YZ"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-medium text-[#1B263B] mb-1.5">Payment option</label>
                <div className="grid grid-cols-2 gap-2">
                  {(['Demo Card Sandbox', 'Cash on Delivery'] as const).map((mode) => (
                    <button
                      type="button"
                      key={mode}
                      onClick={() => setPaymentMethod(mode)}
                      className={`px-3 py-2 rounded-md border text-xs font-medium transition-colors cursor-pointer ${
                        paymentMethod === mode
                          ? 'bg-[#0D1B2A] text-[#F4F1DE] border-[#0D1B2A]'
                          : 'bg-white/60 text-[#0D1B2A] border-[#D4C4A8]'
                      }`}
                    >
                      {mode}
                    </button>
                  ))}
                </div>
              </div>
            </form>
          ) : items.length === 0 ? (
            <div className="py-16 text-center space-y-3">
              <ShoppingBag className="w-10 h-10 mx-auto text-[#415A77]/50" />
              <p className="font-serif text-xl">Your bag is empty</p>
              <p className="text-sm text-[#1B263B]/70">
                Explore our shelves or ask Lumi for a book matching your mood.
              </p>
            </div>
          ) : (
            <div className="space-y-5">
              {items.map((item) => (
                <div key={item.bookId} className="flex gap-4 pb-5 border-b border-[#D4C4A8]/70">
                  <div className="w-16 shrink-0">
                    <BookCover book={item.book} compact />
                  </div>
                  <div className="flex-1 min-w-0">
                    <h4 className="font-serif font-semibold text-sm leading-snug line-clamp-2">
                      {item.book.title}
                    </h4>
                    <p className="text-xs text-[#1B263B]/70 mt-0.5 truncate">
                      {item.book.authors.map((a) => a.name).join(', ')}
                    </p>
                    <div className="mt-3 flex items-center justify-between">
                      <div className="inline-flex items-center border border-[#D4C4A8] rounded-md bg-white/60">
                        <button
                          type="button"
                          onClick={() => onUpdateQty(item.bookId, item.quantity - 1)}
                          aria-label="Decrease quantity"
                          className="p-1.5 hover:bg-[#D4C4A8]/40 cursor-pointer"
                        >
                          <Minus className="w-3.5 h-3.5" />
                        </button>
                        <span className="px-2.5 text-xs font-medium tabular-nums">{item.quantity}</span>
                        <button
                          type="button"
                          onClick={() => onUpdateQty(item.bookId, item.quantity + 1)}
                          aria-label="Increase quantity"
                          className="p-1.5 hover:bg-[#D4C4A8]/40 cursor-pointer"
                        >
                          <Plus className="w-3.5 h-3.5" />
                        </button>
                      </div>
                      <div className="flex items-center gap-3">
                        <span className="text-sm font-semibold tabular-nums">
                          {formatMoney(item.book.finalPriceCents * item.quantity)}
                        </span>
                        <button
                          type="button"
                          onClick={() => onRemoveItem(item.bookId)}
                          aria-label={`Remove ${item.book.title}`}
                          className="text-[#1B263B]/50 hover:text-red-700 cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              ))}

              <div className="pt-1">
                <label className="block text-xs font-medium text-[#1B263B] mb-1.5">
                  Discount coupon (try HAVEN15 or AUTUMN10)
                </label>
                <div className="flex gap-2">
                  <input
                    value={couponInput}
                    onChange={(e) => setCouponInput(e.target.value)}
                    placeholder="Enter code"
                    className="flex-1 px-3 py-2 rounded-md border border-[#D4C4A8] bg-white/80 text-sm uppercase focus:outline-none focus:ring-2 focus:ring-[#415A77]"
                  />
                  <button
                    type="button"
                    onClick={applyCoupon}
                    className="px-4 py-2 rounded-md bg-[#1B263B] text-[#F4F1DE] text-xs font-medium hover:bg-[#0D1B2A] cursor-pointer"
                  >
                    Apply
                  </button>
                </div>
                {couponMsg && (
                  <p className={`text-xs mt-1.5 ${appliedCoupon ? 'text-[#5C7260]' : 'text-red-700'}`}>
                    {couponMsg}
                  </p>
                )}
              </div>
            </div>
          )}
        </div>

        {isSignedIn && items.length > 0 && step !== 'done' && (
          <div className="border-t border-[#D4C4A8] px-6 py-5 bg-[#EBE6CC]/60 space-y-2 text-sm">
            <div className="flex justify-between text-[#1B263B]/80 tabular-nums">
              <span>Subtotal</span>
              <span>{formatMoney(subtotalCents)}</span>
            </div>
            {discountCents > 0 && (
              <div className="flex justify-between text-[#5C7260] tabular-nums">
                <span>Coupon ({appliedCoupon?.code})</span>
                <span>-{formatMoney(discountCents)}</span>
              </div>
            )}
            <div className="flex justify-between text-[#1B263B]/80 tabular-nums">
              <span>Shipping {shippingCents === 0 ? '(Free over $40)' : ''}</span>
              <span>{shippingCents === 0 ? 'Free' : formatMoney(shippingCents)}</span>
            </div>
            <div className="flex justify-between font-semibold text-base pt-2 border-t border-[#D4C4A8] tabular-nums">
              <span>Total</span>
              <span>{formatMoney(totalCents)}</span>
            </div>

            {step === 'bag' ? (
              <button
                type="button"
                onClick={() => setStep('checkout')}
                className="mt-3 w-full py-3 rounded-md bg-[#415A77] text-[#F4F1DE] font-medium hover:bg-[#1B263B] transition-colors cursor-pointer"
              >
                Proceed to Checkout
              </button>
            ) : (
              <div className="mt-3 flex gap-2">
                <button
                  type="button"
                  onClick={() => setStep('bag')}
                  className="px-4 py-3 rounded-md border border-[#D4C4A8] text-sm font-medium hover:bg-white/60 cursor-pointer"
                >
                  Back
                </button>
                <button
                  type="submit"
                  form="checkout-form"
                  disabled={submitting}
                  className="flex-1 py-3 rounded-md bg-[#0D1B2A] text-[#F4F1DE] font-medium hover:bg-[#1B263B] disabled:opacity-60 cursor-pointer"
                >
                  {submitting ? 'Placing Order...' : `Confirm Order · ${formatMoney(totalCents)}`}
                </button>
              </div>
            )}
          </div>
        )}
      </aside>
    </div>
  );
}
