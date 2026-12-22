import { useClipboard } from '../lib/useClipboard';
import React, { useState, useMemo, useEffect } from 'react';
import { useLocation } from 'react-router-dom';
import { Tag, Check, Copy, X } from 'lucide-react';
import { getActiveStorePromo } from '../utils/promoSchedule';
import { useCart } from '../context/CartContext';
import { useAdmin } from '../context/AdminContext';
import { SlotRollText } from './editorial/SlotRollText';
import { PROMO_MODAL_EVENT, shouldDeferStickyPromoBar } from './PromoModal';

/**
 * Sticky Promo Bar pinned underneath Navbar (and underneath inline Search Panel when open).
 * - Solid cobalt blue (#0044ff) matching Royal Grande Variable section for high contrast
 * - Rendered as absolute overlay at bottom edge of <header> so collapsing NEVER causes scroll jitter
 * - Subtle skewed parallelogram glossy sheen sweep left -> right every 4 seconds
 */
const StickyPromoBar: React.FC = () => {
  const { pathname } = useLocation();
  const { isAdmin } = useAdmin();
  const { setPendingPromoCode, pendingPromoCode } = useCart();
  const [dismissed, setDismissed] = useState(false);
  const [copied, copy] = useClipboard(2400);
  const [isCompact, setIsCompact] = useState(false);
  const [hiddenByHomeSection, setHiddenByHomeSection] = useState(false);
  const [hiddenByModal, setHiddenByModal] = useState<boolean>(() =>
    shouldDeferStickyPromoBar(pathname, Boolean(pendingPromoCode))
  );

  const promo = useMemo(() => getActiveStorePromo(), []);

  useEffect(() => {
    setHiddenByModal(shouldDeferStickyPromoBar(pathname, Boolean(pendingPromoCode)));
    const onModalState = (e: Event) => {
      const detail = (e as CustomEvent<{ active?: boolean }>).detail;
      setHiddenByModal(Boolean(detail?.active));
    };
    window.addEventListener(PROMO_MODAL_EVENT, onModalState);
    return () => window.removeEventListener(PROMO_MODAL_EVENT, onModalState);
  }, [pathname, pendingPromoCode]);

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
      const targets = Array.from(document.querySelectorAll('[data-promo-section="true"], #home-promo-section'));
      if (targets.length === 0) return;
      const visibleSet = new Set<Element>();
      observer = new IntersectionObserver(
        (entries) => {
          entries.forEach((entry) => {
            if (entry.isIntersecting) visibleSet.add(entry.target);
            else visibleSet.delete(entry.target);
          });
          setHiddenByHomeSection(visibleSet.size > 0);
        },
        { threshold: 0.12 }
      );
      targets.forEach((el) => observer?.observe(el));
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
    pathname.startsWith('/user/dashboard') ||
    pathname.startsWith('/user/receipt');

  if (dismissed || isHiddenRoute || isAdmin) return null;

  const isApplied = Boolean(pendingPromoCode);
  const shouldCollapse = hiddenByModal || hiddenByHomeSection || isApplied;

  const handleApplyAndCopy = () => {
    setPendingPromoCode(promo.code);
    void copy(promo.code);
  };

  return (
    <div
      className={`absolute left-0 right-0 top-full w-full overflow-hidden transition-all duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] print:hidden border-b border-white/20 bg-[#0044ff] text-white shadow-md ${
        shouldCollapse
          ? '-translate-y-full opacity-0 pointer-events-none'
          : 'translate-y-0 opacity-100'
      }`}
      role="region"
      aria-label="Active Store Offer"
    >
      {/* Subtle parallelogram glossy sheen sweeping left -> right every 4s */}
      <span
        aria-hidden="true"
        className="pointer-events-none absolute inset-y-0 left-0 w-[28%] bg-gradient-to-r from-transparent via-white/30 to-transparent promo-sheen-parallelogram z-0"
      />

      <div
        className={`w-full max-w-[1680px] mx-auto pl-3 pr-9 sm:px-8 lg:px-12 flex flex-nowrap sm:flex-wrap items-center justify-center gap-x-2 sm:gap-x-3.5 gap-y-1.5 font-sans relative z-10 transition-all duration-300 ${
          isCompact ? 'py-1.5 text-[11px]' : 'py-2 sm:py-3 text-[11px] sm:text-xs'
        }`}
      >
        <span className="inline-flex items-center gap-1.5 font-mono-tech font-semibold uppercase tracking-wider text-white whitespace-nowrap shrink-0">
          <Tag size={isCompact ? 12 : 13} className="shrink-0" />
          <span>{promo.discountPercent}% OFF</span>
          <span className="hidden sm:inline">· {promo.title}</span>
        </span>
        <span className="text-white/85 hidden md:inline">
          All fonts &amp; commercial licenses · {promo.endsLabel}
        </span>
        <span className="inline-flex items-center gap-1.5 sm:gap-2 shrink-0">
          <code className="px-1.5 sm:px-2 py-0.5 bg-black/25 border border-white/30 font-mono-tech text-[10px] font-semibold tracking-wider text-white whitespace-nowrap">
            {promo.code}
          </code>
          <button
            type="button"
            onClick={handleApplyAndCopy}
            className="group px-2 sm:px-3 py-0.5 sm:py-1 bg-white text-[#0044ff] text-[10px] font-mono-tech font-semibold uppercase tracking-wider hover:bg-white/90 transition-colors inline-flex items-center gap-1 whitespace-nowrap cursor-pointer"
          >
            {copied || isApplied ? (
              <>
                <Check size={10} />
                <SlotRollText text={copied ? 'Applied' : 'Active'} />
              </>
            ) : (
              <>
                <Copy size={10} />
                <span className="sm:hidden">Apply</span>
                <span className="hidden sm:inline">
                  <SlotRollText text="Copy & Apply" />
                </span>
              </>
            )}
          </button>
        </span>

        <button
          type="button"
          onClick={() => setDismissed(true)}
          className="absolute right-2.5 sm:right-4 top-1/2 -translate-y-1/2 p-1 text-white/70 hover:text-white transition-colors cursor-pointer"
          aria-label="Dismiss announcement"
        >
          <X size={13} />
        </button>
      </div>
    </div>
  );
};

export default StickyPromoBar;
