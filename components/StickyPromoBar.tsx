import React, { useState, useMemo, useEffect } from 'react';
import { useLocation } from 'react-router-dom';
import { Tag, Check, Copy, X } from 'lucide-react';
import { getActiveStorePromo } from '../utils/promoSchedule';
import { useCart } from '../context/CartContext';
import { SlotRollText } from './editorial/SlotRollText';

/**
 * Sticky Promo Bar pinned underneath Navbar.
 * Auto-collapses smoothly via IntersectionObserver whenever #home-promo-section
 * is visible in the viewport so it never feels redundant on the Landing Page.
 */
const StickyPromoBar: React.FC = () => {
  const { pathname } = useLocation();
  const { setPendingPromoCode, pendingPromoCode } = useCart();
  const [dismissed, setDismissed] = useState(false);
  const [copied, setCopied] = useState(false);
  const [hiddenByHomeSection, setHiddenByHomeSection] = useState(false);

  const promo = useMemo(() => getActiveStorePromo(), []);

  useEffect(() => {
    setHiddenByHomeSection(false);
    let observer: IntersectionObserver | null = null;
    let rafId = 0;

    const attach = () => {
      const target = document.getElementById('home-promo-section');
      if (!target) return;
      observer = new IntersectionObserver(
        (entries) => {
          setHiddenByHomeSection(Boolean(entries[0]?.isIntersecting));
        },
        { threshold: 0.08 }
      );
      observer.observe(target);
    };

    // Wait 1 frame for route render
    rafId = requestAnimationFrame(attach);
    const timer = window.setTimeout(() => {
      if (!observer) attach();
    }, 350);

    return () => {
      cancelAnimationFrame(rafId);
      window.clearTimeout(timer);
      observer?.disconnect();
    };
  }, [pathname]);

  const isHiddenRoute =
    pathname.startsWith('/backstage') ||
    pathname.startsWith('/admin') ||
    pathname.startsWith('/checkout') ||
    pathname.startsWith('/user/receipt');

  if (dismissed || isHiddenRoute) return null;

  const isApplied = pendingPromoCode === promo.code;

  const handleApplyAndCopy = () => {
    setPendingPromoCode(promo.code);
    try {
      navigator.clipboard.writeText(promo.code);
    } catch (_) {}
    setCopied(true);
    setTimeout(() => setCopied(false), 2400);
  };

  return (
    <div
      className={`w-full overflow-hidden transition-all duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] print:hidden ${
        hiddenByHomeSection
          ? 'max-h-0 opacity-0 pointer-events-none border-b-0'
          : 'max-h-24 opacity-100 border-b border-[var(--rule)]'
      } bg-[var(--surface)]/85 backdrop-blur-md text-[var(--ink)]`}
      role="region"
      aria-label="Active Store Offer"
    >
      <div className="max-w-[1440px] mx-auto px-5 sm:px-8 lg:px-12 py-2 flex flex-wrap items-center justify-center gap-x-3 gap-y-1.5 pr-10 text-[11px] font-sans relative">
        <span className="inline-flex items-center gap-1.5 font-mono-tech font-medium uppercase tracking-wider text-[var(--accent)]">
          <Tag size={12} /> {promo.discountPercent}% OFF · {promo.title}
        </span>
        <span className="text-[var(--ink-secondary)] hidden sm:inline">
          All fonts &amp; commercial licenses · {promo.endsLabel}
        </span>
        <span className="inline-flex items-center gap-2">
          <code className="px-2 py-0.5 bg-[var(--surface-subtle)] border border-[var(--rule)] font-mono-tech text-[10px] font-medium tracking-wider text-[var(--ink)]">
            {promo.code}
          </code>
          <button
            type="button"
            onClick={handleApplyAndCopy}
            className="group px-2.5 py-1 bg-[var(--accent)] text-[var(--on-accent)] text-[10px] font-mono-tech font-medium uppercase tracking-wider hover:bg-[var(--accent-hover)] transition-colors inline-flex items-center gap-1 cursor-pointer"
          >
            {copied || isApplied ? (
              <>
                <Check size={10} />
                <SlotRollText text={copied ? 'Applied' : 'Active'} />
              </>
            ) : (
              <>
                <Copy size={10} />
                <SlotRollText text="Copy & Apply" />
              </>
            )}
          </button>
        </span>

        <button
          type="button"
          onClick={() => setDismissed(true)}
          className="absolute right-4 top-1/2 -translate-y-1/2 p-1 text-[var(--ink-muted)] hover:text-[var(--ink)] transition-colors cursor-pointer"
          aria-label="Dismiss announcement"
        >
          <X size={13} />
        </button>
      </div>
    </div>
  );
};

export default StickyPromoBar;
