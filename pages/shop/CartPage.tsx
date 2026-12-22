import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowRight, Plus, Trash2, X, ShoppingBag } from 'lucide-react';
import { useCart } from '../../context/CartContext';
import { supabase } from '../../lib/supabase';
import { getFontSlug } from '../../utils/fontCache';
import { SlotRollText } from '../../components/editorial/SlotRollText';

const CartPage: React.FC = () => {
  const { cart, removeFromCart } = useCart();
  const navigate = useNavigate();
  const total = cart.reduce((acc, curr) => acc + (Number(curr.price) || 0), 0);
  const [pairFonts, setPairFonts] = useState<any[]>([]);

  useEffect(() => {
    window.scrollTo({ top: 0, left: 0, behavior: 'instant' as ScrollBehavior });
    document.documentElement.scrollTop = 0;
  }, []);

  useEffect(() => {
    if (cart.length === 0) {
      setPairFonts([]);
      return;
    }
    const cartIds = new Set(cart.map((c) => c.id));
    supabase
      .from('fonts')
      .select('id,name,price,license_prices,font_files,trial_file_url,preview_images,metadata')
      .order('created_at', { ascending: false })
      .limit(8)
      .then(({ data }) => {
        if (data) {
          setPairFonts(data.filter((f: any) => !cartIds.has(f.id) && !f.metadata?.is_draft).slice(0, 3));
        }
      });
  }, [cart]);

  return (
    <div className="min-h-screen bg-transparent editorial-cms text-[var(--ink)] px-5 sm:px-8 py-12 sm:py-16">
      <div className="w-full max-w-[1680px] mx-auto">
        <div className="flex items-end justify-between gap-4 pb-8 border-b border-[var(--rule)] mb-10">
          <div>
            <span className="font-mono-tech text-xs uppercase tracking-widest text-[var(--accent)] block mb-2">
              Subqi Studio · Order Review
            </span>
            <h1 className="text-4xl sm:text-5xl font-medium tracking-[-0.03em]">
              Shopping{' '}
              <span className="font-serif-display italic font-normal text-[var(--accent)]">Bag</span>
            </h1>
          </div>
          <button
            type="button"
            onClick={() => navigate(-1)}
            className="w-10 h-10 border border-[var(--rule)] bg-[var(--surface)] hover:border-[var(--ink)] flex items-center justify-center cursor-pointer"
            aria-label="Go back"
          >
            <X size={18} />
          </button>
        </div>

        {cart.length > 0 ? (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
            {/* LEFT: ITEMIZED CART */}
            <div className="lg:col-span-7 space-y-6">
              <div className="border border-[var(--rule)] bg-[var(--surface)] divide-y divide-[var(--rule)]">
                {cart.map((item) => (
                  <div key={item.cartId} className="p-5 sm:p-6 flex items-start justify-between gap-4">
                    <div className="space-y-1.5 min-w-0">
                      <h3 className="text-xl font-medium text-[var(--ink)]">{item.name}</h3>
                      <p className="font-mono-tech text-[11px] uppercase tracking-wider text-[var(--accent)]">
                        {item.tier} · {item.usages.join(', ')}
                      </p>
                      {(item.metadata as any)?.mpv && (
                        <p className="text-xs text-[var(--ink-secondary)] leading-relaxed">
                          {(item.metadata as any).mpv}
                        </p>
                      )}
                      {(item.metadata as any)?.licensed_to && (
                        <p className="font-mono-tech text-[11px] text-[var(--ink-muted)]">
                          Licensed to: <strong className="text-[var(--ink)]">{(item.metadata as any).licensed_to}</strong>
                        </p>
                      )}
                    </div>
                    <div className="text-right shrink-0 space-y-2">
                      <div className="font-mono-tech text-xl font-medium text-[var(--ink)]">
                        ${Number(item.price).toFixed(2)}
                      </div>
                      <button
                        type="button"
                        onClick={() => removeFromCart(item.cartId)}
                        className="inline-flex items-center gap-1 text-[11px] font-mono-tech uppercase text-[var(--ink-muted)] hover:text-red-400 transition-colors cursor-pointer"
                      >
                        <Trash2 size={12} /> Remove
                      </button>
                    </div>
                  </div>
                ))}
              </div>

              {/* PAIR WITH UPSELL */}
              {pairFonts.length > 0 && (
                <div className="border border-[var(--rule)] bg-[var(--surface)] p-5 sm:p-6 space-y-4">
                  <span className="font-mono-tech text-[11px] uppercase tracking-widest text-[var(--accent)] block">
                    Pair With Another Typeface
                  </span>
                  <div className="divide-y divide-[var(--rule)]">
                    {pairFonts.map((f) => (
                      <div key={f.id} className="py-3 first:pt-0 last:pb-0 flex items-center justify-between gap-3">
                        <Link
                          to={`/font/${getFontSlug(f)}`}
                          className="text-left hover:text-[var(--accent)] transition-colors"
                        >
                          <span className="block text-sm font-medium text-[var(--ink)]">{f.name}</span>
                          <span className="block text-[11px] font-mono-tech text-[var(--ink-muted)]">From ${f.price || 22}</span>
                        </Link>
                        <Link
                          to={`/font/${getFontSlug(f)}#buy`}
                          className="px-3 py-1.5 border border-[var(--rule)] hover:border-[var(--ink)] font-mono-tech text-[10px] uppercase tracking-wider inline-flex items-center gap-1 text-[var(--ink)] transition-colors"
                        >
                          <Plus size={11} /> Explore
                        </Link>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* RIGHT: SUMMARY CARD */}
            <div className="lg:col-span-5 border border-[var(--rule)] bg-[var(--surface)] p-6 sm:p-8 space-y-6">
              <div className="border-b border-[var(--rule)] pb-6">
                <span className="font-mono-tech text-[10px] uppercase tracking-widest text-[var(--ink-muted)] block mb-2">
                  Subtotal (USD)
                </span>
                <div className="text-5xl sm:text-6xl font-medium tracking-[-0.04em] text-[var(--accent)]">
                  ${total.toFixed(2)}
                </div>
                <p className="text-xs text-[var(--ink-muted)] mt-2">
                  Taxes &amp; instant delivery included. Promo codes apply at checkout.
                </p>
              </div>

              <Link
                to="/checkout"
                className="group w-full h-12 bg-[var(--accent)] text-[var(--on-accent)] hover:bg-[var(--accent-hover)] font-mono-tech text-xs font-semibold uppercase tracking-widest flex items-center justify-center gap-2 transition-colors"
              >
                <SlotRollText text="Proceed to Checkout" />
                <ArrowRight size={15} />
              </Link>

              <Link
                to="/fonts"
                className="group w-full h-11 border border-[var(--rule)] hover:border-[var(--ink)] font-mono-tech text-xs uppercase tracking-widest flex items-center justify-center text-[var(--ink-secondary)] hover:text-[var(--ink)] transition-colors"
              >
                <SlotRollText text="Continue Browsing" />
              </Link>
            </div>
          </div>
        ) : (
          <div className="border border-[var(--rule)] bg-[var(--surface)] p-16 text-center space-y-5">
            <ShoppingBag size={36} className="mx-auto text-[var(--ink-muted)]" />
            <p className="font-mono-tech text-xs uppercase tracking-widest text-[var(--ink-muted)]">
              Your bag is currently empty
            </p>
            <Link
              to="/fonts"
              className="group inline-flex items-center gap-2 h-11 px-6 bg-[#4d88ff] !text-[#0a0a0a] hover:bg-[#6c9eff] font-mono-tech text-xs font-semibold uppercase tracking-widest transition-colors"
            >
              <SlotRollText text="Explore Now" />
              <ArrowRight size={14} />
            </Link>
          </div>
        )}
      </div>
    </div>
  );
};

export default CartPage;
