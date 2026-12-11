import React, { useState, useMemo, useEffect } from 'react';
import { useLocation } from 'react-router-dom';
import { Tag, Check, Copy, X } from 'lucide-react';
import { getActiveStorePromo } from '../utils/promoSchedule';
import { useCart } from '../context/CartContext';
import { SlotRollText } from './editorial/SlotRollText';

/**
 * Sticky Promo Bar pinned underneath Navbar (and underneath inline Search Panel when open).
 * Rendered as an absolute overlay at the bottom edge of <header> so collapsing it when
 * #home-promo-section enters viewport NEVER changes document flow height (zero scroll jitter!).
 * Features a subtle skewed parallelogram glossy sheen sweep every 4 seconds.
 */
const StickyPromoBar: React.FC = () => {
  const { pathname } = useLocation();
  const { setPendingPromoCode, pendingPromoCode } = useCart();
  const [dismissed, setDismissed] = useState(false);
  const [copied, setCopied] = useState(false);
  const [isCompact, setIsCompact] = useState(false);
  const [hiddenByHomeSection, setHiddenByHomeSection] = useState(false);

  const promo = useMemo(() => getActiveStorePromo(), []);

  useEffect(() => {
    const onScroll = () => setIsCompact(window.scrollY > 40);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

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
        { threshold: 0.12 }
      );
      observer.observe(target);
    };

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
    pathname.startsWith('/user/dashboard') ||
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
      className={`absolute left-0 right-0 top-full w-full overflow-hidden transition-all duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] print:hidden border-b border-[var(--rule)] bg-[var(--surface)]/[0.94] backdrop-blur-md text-[var(--ink)] ${
        hiddenByHomeSection
          ? '-translate-y-full opacity-0 pointer-events-none'
          : 'translate-y-0 opacity-100'
      }`}
      role="region"
      aria-label="Active Store Offer"
    >
      {/* Subtle parallelogram glossy sheen sweeping left -> right every 4s */}
      <span
        aria-hidden="true"
        className="pointer-events-none absolute inset-y-0 left-0 w-[26%] bg-gradient-to-r from-transparent via-white/22 to-transparent promo-sheen-parallelogram"
      />

      <div
        className={`w-full max-w-[1680px] mx-auto px-5 sm:px-8 lg:px-12 flex flex-wrap items-center justify-center gap-x-3.5 gap-y-1.5 pr-10 font-sans relative z-10 transition-all duration-300 ${
          isCompact ? 'py-1.5 text-[11px]' : 'py-3.5 text-xs'
        }`}
      >
        <span className="inline-flex items-center gap-1.5 font-mono-tech font-semibold uppercase tracking-wider text-[var(--accent)]">
          <Tag size={isCompact ? 12 : 13} /> {promo.discountPercent}% OFF · {promo.title}
        </span>
        <span className="text-[var(--ink-secondary)] hidden sm:inline">
          All fonts &amp; commercial licenses · {promo.endsLabel}
        </span>
        <span className="inline-flex items-center gap-2">
          <code className="px-2 py-0.5 bg-[var(--surface-subtle)] border border-[var(--rule)] font-mono-tech text-[10px] font-semibold tracking-wider text-[var(--ink)]">
            {promo.code}
          </code>
          <button
            type="button"
            onClick={handleApplyAndCopy}
            className="group px-3 py-1 bg-[var(--accent)] text-[var(--on-accent)] text-[10px] font-mono-tech font-semibold uppercase tracking-wider hover:bg-[var(--accent-hover)] transition-colors inline-flex items-center gap-1 cursor-pointer"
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
