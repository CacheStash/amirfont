import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Tag, Check, Copy, ArrowUpRight } from 'lucide-react';
import { getActiveStorePromo } from '../utils/promoSchedule';
import { useCart } from '../context/CartContext';
import { SlotRollText } from './editorial/SlotRollText';

const HomePromoSection: React.FC = () => {
  const promo = useMemo(() => getActiveStorePromo(), []);
  const { setPendingPromoCode, pendingPromoCode } = useCart();
  const [copied, setCopied] = useState(false);

  const isApplied = pendingPromoCode === promo.code;

  const handleApply = () => {
    setPendingPromoCode(promo.code);
    try {
      navigator.clipboard.writeText(promo.code);
    } catch (_) {}
    setCopied(true);
    setTimeout(() => setCopied(false), 2400);
  };

  return (
    <section
      id="home-promo-section"
      className="w-full border-y border-[var(--rule)] bg-[var(--surface)] text-[var(--ink)] relative z-10"
    >
      <div className="max-w-[1440px] mx-auto px-5 sm:px-8 lg:px-12 py-16 sm:py-20 flex flex-col lg:flex-row items-start lg:items-center justify-between gap-10">
        <div className="space-y-4 max-w-2xl">
          <div className="flex flex-wrap items-center gap-2.5">
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 bg-[var(--accent)] text-[var(--on-accent)] font-mono-tech text-[10px] font-medium uppercase tracking-widest">
              <Tag size={12} /> {promo.title}
            </span>
            <span className="font-mono-tech text-[10px] uppercase tracking-wider px-2.5 py-1 border border-[var(--rule)] text-[var(--ink-secondary)]">
              {promo.endsLabel}
            </span>
          </div>

          <h2 className="text-3xl sm:text-4xl lg:text-5xl font-medium tracking-[-0.03em] leading-[1.05] text-[var(--ink)]">
            {promo.discountPercent}% off every typeface &amp;{' '}
            <span className="font-serif-display italic font-normal text-[var(--accent)]">
              commercial license.
            </span>
          </h2>

          <p className="text-sm sm:text-base text-[var(--ink-secondary)] leading-relaxed">
            Use code <strong className="font-mono-tech text-[var(--ink)]">{promo.code}</strong> at checkout. Valid across Desktop, Web, Social, App, Broadcast, Logo, and Corporate licenses — stackable with multi-license bundle savings.
          </p>
        </div>

        <div className="flex flex-col sm:flex-row lg:flex-col items-stretch sm:items-center lg:items-end gap-3 w-full lg:w-auto shrink-0">
          <div className="flex items-center gap-3 border border-dashed border-[var(--ink)]/30 bg-[var(--canvas)] px-4 py-3 justify-between min-w-[260px]">
            <span className="font-mono-tech text-sm font-semibold tracking-[0.2em] text-[var(--ink)]">
              {promo.code}
            </span>
            <button
              type="button"
              onClick={handleApply}
              className="group px-3.5 py-2 bg-[var(--accent)] text-[var(--on-accent)] text-[11px] font-mono-tech font-medium uppercase tracking-wider hover:bg-[var(--accent-hover)] transition-colors inline-flex items-center gap-1.5 cursor-pointer"
            >
              {copied || isApplied ? (
                <>
                  <Check size={12} />
                  <SlotRollText text={copied ? 'Applied' : 'Active'} />
                </>
              ) : (
                <>
                  <Copy size={12} />
                  <SlotRollText text="Copy & Apply" />
                </>
              )}
            </button>
          </div>

          <Link
            to="/fonts"
            className="group h-11 px-6 border border-[var(--rule)] bg-[var(--ink)] text-[var(--canvas)] hover:bg-[var(--accent)] hover:text-[var(--on-accent)] hover:border-[var(--accent)] text-xs font-mono-tech font-medium uppercase tracking-wider transition-colors inline-flex items-center justify-center gap-2"
          >
            <SlotRollText text="Explore All Fonts" />
            <ArrowUpRight size={14} />
          </Link>
        </div>
      </div>
    </section>
  );
};

export default HomePromoSection;
