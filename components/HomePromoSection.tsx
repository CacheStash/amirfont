import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { Tag, Check, Copy, ArrowUpRight } from 'lucide-react';
import { getActiveStorePromo } from '../utils/promoSchedule';
import { useCart } from '../context/CartContext';
import { SlotRollText } from './editorial/SlotRollText';

const SCRAMBLE_GLYPHS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789%&#$';

const HomePromoSection: React.FC = () => {
  const promo = useMemo(() => getActiveStorePromo(), []);
  const { setPendingPromoCode, pendingPromoCode } = useCart();
  const [copied, setCopied] = useState(false);
  const [revealed, setRevealed] = useState(false);

  const sectionRef = useRef<HTMLElement | null>(null);

  const headlineLead = `${promo.discountPercent}% off every typeface & `;
  const headlineAccent = 'commercial license.';
  const [decodedLead, setDecodedLead] = useState(headlineLead);
  const [decodedAccent, setDecodedAccent] = useState(headlineAccent);

  const isApplied = pendingPromoCode === promo.code;

  // Trigger scramble decode once the section is clearly visible in viewport (threshold 0.45)
  useEffect(() => {
    const el = sectionRef.current;
    if (!el) return;

    const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced) {
      setRevealed(true);
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          setRevealed(true);
          observer.disconnect();
        }
      },
      { threshold: 0.45 }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (!revealed) return;
    const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced) return;

    const fullText = headlineLead + headlineAccent;
    const totalLen = fullText.length;
    const durationMs = 1450; // Crisp, clearly visible scramble decode
    const start = performance.now();
    let rafId = 0;

    const tick = (now: number) => {
      const progress = Math.min(1, (now - start) / durationMs);
      const eased = progress * progress * (3 - 2 * progress);
      const lockedCount = Math.floor(eased * totalLen);

      let out = '';
      for (let i = 0; i < totalLen; i++) {
        const ch = fullText[i];
        if (ch === ' ' || ch === '&' || ch === '.' || i < lockedCount) {
          out += ch;
        } else {
          out += SCRAMBLE_GLYPHS[Math.floor(Math.random() * SCRAMBLE_GLYPHS.length)];
        }
      }

      setDecodedLead(out.slice(0, headlineLead.length));
      setDecodedAccent(out.slice(headlineLead.length));

      if (progress < 1) {
        rafId = requestAnimationFrame(tick);
      } else {
        setDecodedLead(headlineLead);
        setDecodedAccent(headlineAccent);
      }
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [revealed, headlineLead, headlineAccent]);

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
      ref={sectionRef}
      id="home-promo-section"
      className="w-full border-y border-[var(--rule)] bg-[var(--surface)]/[0.94] backdrop-blur-md text-[var(--ink)] relative z-10 overflow-hidden"
    >
      {/* Subtle parallelogram glossy sheen sweeping left -> right every 4 seconds */}
      <span
        aria-hidden="true"
        className="pointer-events-none absolute inset-y-0 left-0 w-[26%] bg-gradient-to-r from-transparent via-white/15 to-transparent promo-sheen-parallelogram"
      />

      <div className="relative z-10 w-full max-w-[1680px] mx-auto px-5 sm:px-8 lg:px-12 py-16 sm:py-20 flex flex-col lg:flex-row items-start lg:items-center justify-between gap-10">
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
            {decodedLead}
            <span className="font-serif-display italic font-normal text-[var(--accent)]">
              {decodedAccent}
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
