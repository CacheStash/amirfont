import React, { useEffect, useRef, useState } from 'react';

interface HeroHeadlineProps {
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
 * Monumental Subqi Studio Hero Headline with:
 * - 2 inline rounded-full Subqi typeface capsules (Kovanov & Rotten Banquet)
 * - Opposing horizontal scroll drift
 * - Proximity optical-focus hover blur across individual characters
 */
export const HeroHeadline: React.FC<HeroHeadlineProps> = ({
  secondCapsuleSrc,
  secondCapsuleAlt = 'Rotten Banquet typeface preview by Subqi Studio',
}) => {
  const [cursor, setCursor] = useState<{ x: number; y: number } | null>(null);
  const [scrollShift, setScrollShift] = useState(0);
  const charRefs = useRef<Array<HTMLSpanElement | null>>([]);

  const lines: Array<{ drift: number; tokens: TokenItem[] }> = [
    {
      drift: -1,
      tokens: [
        { kind: 'word', text: 'Typefaces' },
        {
          kind: 'capsule',
          src: '/previews/kovanov-capsule.webp',
          alt: 'Kovanov typeface preview by Subqi Studio',
        },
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

  let globalCharIdx = 0;

  return (
    <h1
      onMouseMove={(e) => setCursor({ x: e.clientX, y: e.clientY })}
      onMouseLeave={() => setCursor(null)}
      className="text-[2.65rem] sm:text-6xl lg:text-[4.85rem] xl:text-[5.3rem] font-medium tracking-[-0.04em] leading-[1.02] text-[var(--ink)] select-none"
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
                  return (
                    <span
                      key={`${lineIdx}-${tokIdx}`}
                      className="inline-flex items-center align-middle h-[0.68em] w-[1.68em] rounded-full overflow-hidden border border-[var(--ink)]/20 bg-[var(--surface-subtle)] shrink-0 shadow-sm transition-transform duration-300 hover:scale-105"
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
                    {text.split('').map((char, cIdx) => {
                      const idx = globalCharIdx++;
                      let blurPx = 0;
                      let opacityVal = 1;
                      if (cursor && charRefs.current[idx]) {
                        const r = charRefs.current[idx]!.getBoundingClientRect();
                        const dx = cursor.x - (r.left + r.width / 2);
                        const dy = cursor.y - (r.top + r.height / 2);
                        const dist = Math.hypot(dx, dy);
                        if (dist > 140) {
                          blurPx = Math.min(2.2, ((dist - 140) / 360) * 2.2);
                          opacityVal = Math.max(0.68, 1 - ((dist - 140) / 500) * 0.32);
                        }
                      }
                      return (
                        <span
                          key={`${lineIdx}-${tokIdx}-${cIdx}`}
                          ref={(el) => {
                            charRefs.current[idx] = el;
                          }}
                          style={{
                            filter: blurPx > 0.05 ? `blur(${blurPx.toFixed(2)}px)` : 'none',
                            opacity: opacityVal,
                          }}
                          className="inline-block transition-[filter,opacity] duration-150"
                        >
                          {char}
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
