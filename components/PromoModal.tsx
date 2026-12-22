import React, { useEffect, useMemo, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { Tag, Check, Copy, X, ArrowRight } from 'lucide-react';
import { getActiveStorePromo } from '../utils/promoSchedule';
import { useCart } from '../context/CartContext';
import { useAdmin } from '../context/AdminContext';
import { useClipboard } from '../lib/useClipboard';
import { SlotRollText } from './editorial/SlotRollText';

const SESSION_SEEN_KEY = 'sq_promo_modal_seen';
export const PROMO_MODAL_EVENT = 'sq:promo-modal-state';

export function isPromoModalEligibleRoute(pathname: string): boolean {
  if (!pathname) return false;
  if (
    pathname.startsWith('/backstage') ||
    pathname.startsWith('/admin') ||
    pathname.startsWith('/user') ||
    pathname.startsWith('/checkout') ||
    pathname.startsWith('/cart') ||
    pathname.startsWith('/sale') ||
    pathname.startsWith('/deals')
  ) {
    return false;
  }
  return true;
}

export function hasSeenPromoModal(): boolean {
  try {
    return sessionStorage.getItem(SESSION_SEEN_KEY) === '1';
  } catch (_) {
    return true;
  }
}

function markPromoModalSeen(): void {
  try {
    sessionStorage.setItem(SESSION_SEEN_KEY, '1');
  } catch (_) {}
}

function emitPromoModalState(active: boolean): void {
  try {
    window.dispatchEvent(new CustomEvent(PROMO_MODAL_EVENT, { detail: { active } }));
  } catch (_) {}
}

/**
 * Returns true while the first-visit PromoModal is waiting for Preloader or open,
 * so StickyPromoBar stays hidden and never stacks with the modal.
 */
export function shouldDeferStickyPromoBar(pathname: string, hasAppliedPromo: boolean): boolean {
  if (hasAppliedPromo) return false;
  if (!isPromoModalEligibleRoute(pathname)) return false;
  return !hasSeenPromoModal();
}

/**
 * Auto-Aware Store Promo Modal (Subqi Studio)
 * - Waits for Preloader completion, then shows at most once per browser session
 * - Displays the single active store promo from getActiveStorePromo() (zero stacked offers)
 * - Keeps StickyPromoBar hidden while active; closing smoothly hands off to StickyPromoBar under Navbar
 */
const PromoModal: React.FC = () => {
  const { pathname } = useLocation();
  const { isAdmin } = useAdmin();
  const { setPendingPromoCode, pendingPromoCode } = useCart();
  const [copied, copy] = useClipboard(2400);
  const [isOpen, setIsOpen] = useState(false);

  const promo = useMemo(() => getActiveStorePromo(), []);
  const isApplied = Boolean(pendingPromoCode);

  useEffect(() => {
    if (isAdmin || isApplied || !isPromoModalEligibleRoute(pathname) || hasSeenPromoModal()) {
      setIsOpen(false);
      emitPromoModalState(false);
      return;
    }

    emitPromoModalState(true);

    let openTimer: number | null = null;
    let fallbackTimer: number | null = null;
    let triggered = false;

    const scheduleOpen = (delayMs: number) => {
      if (triggered) return;
      triggered = true;
      if (fallbackTimer !== null) {
        window.clearTimeout(fallbackTimer);
        fallbackTimer = null;
      }
      openTimer = window.setTimeout(() => {
        if (hasSeenPromoModal()) {
          emitPromoModalState(false);
          return;
        }
        setIsOpen(true);
        emitPromoModalState(true);
      }, delayMs);
    };

    const preloaderDone = Boolean(
      (window as unknown as { __SUBQI_PRELOADER_DONE__?: boolean }).__SUBQI_PRELOADER_DONE__
    );

    const onPreloaderDone = () => scheduleOpen(220);

    if (preloaderDone) {
      scheduleOpen(260);
    } else {
      window.addEventListener('subqi:preloader-done', onPreloaderDone, { once: true });
      // Safety fallback in case Preloader did not mount
      fallbackTimer = window.setTimeout(() => scheduleOpen(0), 2600);
    }

    return () => {
      window.removeEventListener('subqi:preloader-done', onPreloaderDone);
      if (openTimer !== null) window.clearTimeout(openTimer);
      if (fallbackTimer !== null) window.clearTimeout(fallbackTimer);
    };
  }, [pathname, isApplied, isAdmin]);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        handleClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen]);

  const handleClose = () => {
    markPromoModalSeen();
    setIsOpen(false);
    emitPromoModalState(false);
  };

  const handleApplyAndClose = () => {
    setPendingPromoCode(promo.code);
    void copy(promo.code);
    markPromoModalSeen();
    window.setTimeout(() => {
      setIsOpen(false);
      emitPromoModalState(false);
    }, 450);
  };

  if (!isOpen || isAdmin) return null;

  return (
    <div
      className="fixed inset-0 z-[1100] flex items-center justify-center p-4 sm:p-6 bg-black/75 backdrop-blur-sm animate-in fade-in duration-200 print:hidden"
      role="dialog"
      aria-modal="true"
      aria-labelledby="sq-promo-modal-title"
      onClick={handleClose}
    >
      <div
        className="relative w-full max-w-md bg-[var(--surface)] text-[var(--ink)] border-2 border-[var(--ink)] shadow-[6px_6px_0px_0px_rgba(0,0,0,0.55)] overflow-hidden animate-in zoom-in-95 slide-in-from-bottom-3 duration-200"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top Cobalt Header Strip matching StickyPromoBar */}
        <div className="relative overflow-hidden bg-[#0044ff] text-white px-5 py-3 flex items-center justify-between border-b-2 border-[var(--ink)]">
          <span
            aria-hidden="true"
            className="pointer-events-none absolute inset-y-0 left-0 w-[28%] bg-gradient-to-r from-transparent via-white/30 to-transparent promo-sheen-parallelogram z-0"
          />
          <span className="relative z-10 inline-flex items-center gap-2 text-[11px] font-mono-tech font-semibold uppercase tracking-wider text-white">
            <Tag size={12} /> Active Store Offer
          </span>
          <button
            type="button"
            onClick={handleClose}
            className="relative z-10 p-1 -mr-1 text-white/75 hover:text-white transition-colors cursor-pointer"
            aria-label="Close promotion"
          >
            <X size={16} />
          </button>
        </div>

        {/* Body */}
        <div className="p-6 sm:p-7 space-y-5">
          <div className="space-y-2">
            <div className="flex items-baseline justify-between gap-3">
              <span className="text-4xl sm:text-5xl font-bold tracking-[-0.04em] leading-none text-[var(--ink)]">
                {promo.discountPercent}% OFF
              </span>
              <span className="text-[10px] font-mono-tech uppercase tracking-wider text-[var(--ink-secondary)] border border-[var(--rule)] bg-[var(--surface-subtle)] px-2.5 py-1">
                {promo.endsLabel}
              </span>
            </div>
            <h2
              id="sq-promo-modal-title"
              className="text-lg sm:text-xl font-semibold tracking-tight text-[var(--ink)]"
            >
              {promo.title}
            </h2>
            <p className="text-xs sm:text-[13px] leading-relaxed text-[var(--ink-secondary)]">
              {promo.subtitle}. Copy &amp; apply the code below for instant checkout savings.
            </p>
          </div>

          {/* Code Box */}
          <div className="flex items-center justify-between gap-3 px-4 py-3 bg-[var(--surface-subtle)] border border-[var(--rule)]">
            <div>
              <span className="block text-[9px] font-mono-tech uppercase tracking-widest text-[var(--ink-muted)]">
                Promo Code
              </span>
              <code className="font-mono-tech text-sm sm:text-base font-semibold tracking-wider text-[var(--ink)]">
                {promo.code}
              </code>
            </div>
            <button
              type="button"
              onClick={handleApplyAndClose}
              className="group px-4 py-2.5 bg-[#0044ff] text-white text-[10px] font-mono-tech font-semibold uppercase tracking-wider hover:bg-[#0036cc] transition-colors inline-flex items-center gap-1.5 cursor-pointer"
            >
              {copied ? (
                <>
                  <Check size={12} />
                  <SlotRollText text="Applied" />
                </>
              ) : (
                <>
                  <Copy size={12} />
                  <SlotRollText text="Copy & Apply" />
                </>
              )}
            </button>
          </div>

          {/* Footer Action */}
          <div className="flex items-center justify-between pt-2 border-t border-[var(--rule)]">
            <span className="text-[10px] font-mono-tech text-[var(--ink-muted)]">
              Single active offer · Non-stackable
            </span>
            <button
              type="button"
              onClick={handleClose}
              className="inline-flex items-center gap-1 text-[10px] font-mono-tech font-semibold uppercase tracking-wider text-[var(--ink-secondary)] hover:text-[var(--ink)] transition-colors cursor-pointer"
            >
              Continue <ArrowRight size={11} />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default PromoModal;
