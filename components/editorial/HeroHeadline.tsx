import React, { useEffect, useRef, useState } from 'react';

interface HeroHeadlineProps {
  firstCapsuleSrc?: string;
  firstCapsuleAlt?: string;
  secondCapsuleSrc?: string;
  secondCapsuleAlt?: string;
}

interface TokenItem {
  kind: 'word' | 'capsule';
  text?: string;
  accent?: boolean;
  serifItalic?: boolean;
  src?: string;
  alt?: string;
}

/**
 * Exact "asli" Hero Headline optical hover behavior:
 * - Letters AND capsule images near the cursor (radius 125px) blur up to 5.2px and lift -3px
 * - Opposing horizontal scroll drift across the 3 lines
 */
export const HeroHeadline: React.FC<HeroHeadlineProps> = ({
  firstCapsuleSrc,
  firstCapsuleAlt = 'Latest typeface preview by Subqi Studio',
  secondCapsuleSrc,
  secondCapsuleAlt = 'Recent typeface preview by Subqi Studio',
}) => {
  const [cursor, setCursor] = useState<{ x: number; y: number } | null>(null);
  const [scrollShift, setScrollShift] = useState(0);
  const itemRefs = useRef<Array<HTMLSpanElement | null>>([]);

  const lines: Array<{ drift: number; tokens: TokenItem[] }> = [
    {
      drift: -1,
      tokens: [
        { kind: 'word', text: 'Typefaces' },
        ...(firstCapsuleSrc
          ? [
              {
                kind: 'capsule' as const,
                src: firstCapsuleSrc,
                alt: firstCapsuleAlt,
              },
            ]
          : []),
      ],
    },
    {
      drift: 1,
      tokens: [
        { kind: 'word', text: 'crafted', accent: true, serifItalic: true },
        { kind: 'word', text: 'for' },
        { kind: 'word', text: 'modern' },
      ],
    },
    {
      drift: -0.8,
      tokens: [
        { kind: 'word', text: 'brands' },
        { kind: 'word', text: '&' },
        { kind: 'word', text: 'studios.' },
        ...(secondCapsuleSrc
          ? [
              {
                kind: 'capsule' as const,
                src: secondCapsuleSrc,
                alt: secondCapsuleAlt,
              },
            ]
          : []),
      ],
    },
  ];

  useEffect(() => {
    const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced) return;

    let rafId = 0;
    const update = () => {
      const clamped = Math.min(1, Math.max(0, window.scrollY / 600));
      setScrollShift(clamped);
    };

    const onScroll = () => {
      cancelAnimationFrame(rafId);
      rafId = requestAnimationFrame(update);
    };

    update();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('scroll', onScroll);
    };
  }, []);

  const computeProximityEffect = (idx: number, radius = 125) => {
    let blurPx = 0;
    let liftY = 0;
    if (cursor && itemRefs.current[idx]) {
      const rect = itemRefs.current[idx]!.getBoundingClientRect();
      const cx = rect.left + rect.width / 2;
      const cy = rect.top + rect.height / 2;
      const dist = Math.hypot(cursor.x - cx, cursor.y - cy);
      if (dist < radius) {
        const intensity = 1 - dist / radius;
        blurPx = Number((intensity * intensity * 5.2).toFixed(2));
        liftY = Number((-intensity * 3).toFixed(2));
      }
    }
    return { blurPx, liftY };
  };

  let globalIdx = 0;

  return (
    <h1
      onMouseMove={(e) => setCursor({ x: e.clientX, y: e.clientY })}
      onMouseLeave={() => setCursor(null)}
      className="text-[2.65rem] sm:text-6xl lg:text-[4.65rem] xl:text-[5.2rem] font-medium tracking-[-0.04em] leading-[1.02] text-[var(--ink)] select-none"
    >
      {lines.map((line, lineIdx) => {
        const txPct = (line.drift * scrollShift * 5.2).toFixed(2);
        return (
          <span key={lineIdx} className="block overflow-x-clip overflow-y-visible pb-[0.16em] -mb-[0.14em]">
            <span
              style={{ transform: `translate3d(${txPct}%, 0, 0)` }}
              className="inline-flex flex-wrap items-center gap-x-[0.22em] gap-y-2 will-change-transform transition-transform duration-75"
            >
              {line.tokens.map((tok, tokIdx) => {
                if (tok.kind === 'capsule' && tok.src) {
                  const capIdx = globalIdx++;
                  const { blurPx, liftY } = computeProximityEffect(capIdx, 145);
                  return (
                    <span
                      key={`${lineIdx}-${tokIdx}`}
                      ref={(el) => {
                        itemRefs.current[capIdx] = el;
                      }}
                      style={{
                        filter: blurPx > 0.05 ? `blur(${blurPx}px)` : undefined,
                        transform: liftY !== 0 ? `translateY(${liftY}px)` : undefined,
                      }}
                      className="inline-flex items-center align-middle h-[0.68em] w-[1.68em] rounded-full overflow-hidden border border-[var(--ink)]/20 bg-[var(--surface-subtle)] shrink-0 shadow-sm transition-[filter,transform] duration-150 ease-out will-change-transform"
                    >
                      <img
                        src={tok.src}
                        alt={tok.alt ?? ''}
                        className="w-full h-full object-cover"
                        loading="eager"
                      />
                    </span>
                  );
                }

                const text = tok.text ?? '';
                return (
                  <span
                    key={`${lineIdx}-${tokIdx}`}
                    className={`inline-block whitespace-nowrap ${
                      tok.serifItalic ? 'font-serif-display italic font-normal' : ''
                    } ${tok.accent ? 'text-[var(--accent)]' : ''}`}
                  >
                    {Array.from(text).map((ch) => {
                      const idx = globalIdx++;
                      const { blurPx, liftY } = computeProximityEffect(idx, 125);
                      return (
                        <span
                          key={idx}
                          ref={(el) => {
                            itemRefs.current[idx] = el;
                          }}
                          style={{
                            filter: blurPx > 0.05 ? `blur(${blurPx}px)` : undefined,
                            transform: liftY !== 0 ? `translateY(${liftY}px)` : undefined,
                          }}
                          className="inline-block transition-[filter,transform] duration-150 ease-out will-change-transform"
                        >
                          {ch}
                        </span>
                      );
                    })}
                  </span>
                );
              })}
            </span>
          </span>
        );
      })}
    </h1>
  );
};

export default HeroHeadline;
