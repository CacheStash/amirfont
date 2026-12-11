import React, { useEffect, useMemo, useRef, useState } from 'react';

interface PreviewCardDeckProps {
  images: string[];
  fontName: string;
}

function easeOutCubic(t: number): number {
  const c = Math.max(0, Math.min(1, t));
  return 1 - (1 - c) * (1 - c) * (1 - c);
}

const resolvePreviewUrl = (filename?: string) => {
  if (!filename) return null;
  if (filename.startsWith('http')) return filename;
  return `/api/images/${filename}`;
};

/**
 * Scroll-Aware Responsive Preview Card Deck for FontDetail:
 * - Desktop (>= 1024px): Pinned horizontal overlapping stack; dynamically computes card width
 *   and horizontal overlap based on total image count so ALL previews span 100% of container width.
 * - Numbered step pills (01, 02, 03...) at top — click any number to jump straight to that preview.
 * - Mobile/Tablet (< 1024px): Clean sticky vertical stacking cards.
 */
export const PreviewCardDeck: React.FC<PreviewCardDeckProps> = ({ images, fontName }) => {
  const validUrls = useMemo(
    () => images.map((img) => resolvePreviewUrl(img)).filter(Boolean) as string[],
    [images]
  );

  const trackRef = useRef<HTMLDivElement | null>(null);
  const cardRefs = useRef<Array<HTMLDivElement | null>>([]);
  const [activeIdx, setActiveIdx] = useState(0);
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);
  const [isDesktop, setIsDesktop] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth >= 1024 : true
  );

  const count = validUrls.length;

  // Dynamic responsive width & horizontal slot positions based on preview count:
  // More previews => tighter overlap, always filling 0% -> 100% of container width cleanly.
  const { cardWidthPct, slots } = useMemo(() => {
    if (count <= 1) {
      return {
        cardWidthPct: 100,
        slots: [{ leftPct: 0, startP: 0, endP: 0.01 }],
      };
    }
    const widthPct =
      count === 2
        ? 56
        : count === 3
          ? 48
          : count === 4
            ? 42
            : count <= 6
              ? 36
              : count <= 9
                ? 32
                : 28;
    const maxLeft = 100 - widthPct;
    const stepLeft = maxLeft / (count - 1);
    const stepP = 0.94 / (count - 1);

    const computedSlots = validUrls.map((_, idx) => ({
      leftPct: Number((idx * stepLeft).toFixed(2)),
      startP: idx === 0 ? 0 : Number(((idx - 1) * stepP + 0.03).toFixed(3)),
      endP: idx === 0 ? 0.01 : Number(Math.min(0.98, idx * stepP + 0.04).toFixed(3)),
    }));
    return { cardWidthPct: widthPct, slots: computedSlots };
  }, [count, validUrls]);

  useEffect(() => {
    const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let rafId = 0;

    const applyLayout = () => {
      const track = trackRef.current;
      if (!track) return;

      const desktopNow = window.innerWidth >= 1024;
      setIsDesktop((prev) => (prev === desktopNow ? prev : desktopNow));

      if (!desktopNow || count <= 1) {
        for (const el of cardRefs.current) {
          if (!el) continue;
          el.style.transform = '';
          el.style.opacity = '';
        }
        return;
      }

      const rect = track.getBoundingClientRect();
      const vh = window.innerHeight || 800;
      const travel = Math.max(1, track.offsetHeight - vh);
      const p = prefersReduced ? 1 : Math.max(0, Math.min(1, -rect.top / travel));

      let latestLanded = 0;
      for (let i = 0; i < count; i++) {
        const el = cardRefs.current[i];
        const slot = slots[i];
        if (!el || !slot) continue;

        if (i === 0 || prefersReduced) {
          el.style.transform = 'translate3d(0, 0, 0)';
          el.style.opacity = '1';
          continue;
        }

        const localRaw = (p - slot.startP) / Math.max(0.01, slot.endP - slot.startP);
        const e = easeOutCubic(localRaw);
        if (localRaw > 0.25) latestLanded = i;

        const translateY = (1 - e) * vh * 0.85;
        const scale = 0.94 + 0.06 * e;
        const opacity = Math.min(1, Math.max(0, localRaw * 2.5));

        el.style.transform = `translate3d(0, ${translateY.toFixed(1)}px, 0) scale(${scale.toFixed(4)})`;
        el.style.opacity = opacity.toFixed(3);
      }

      setActiveIdx((prev) => (prev === latestLanded ? prev : latestLanded));
    };

    const onScroll = () => {
      cancelAnimationFrame(rafId);
      rafId = requestAnimationFrame(applyLayout);
    };

    applyLayout();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll, { passive: true });
    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
    };
  }, [count, slots]);

  const scrollToSlide = (idx: number) => {
    const track = trackRef.current;
    if (!track || window.innerWidth < 1024 || count <= 1) return;
    const slot = slots[idx];
    if (!slot) return;
    const travel = Math.max(1, track.offsetHeight - window.innerHeight);
    const targetP = idx === 0 ? 0 : Math.min(1, slot.endP + 0.01);
    const trackTop = track.getBoundingClientRect().top + window.scrollY;
    window.scrollTo({ top: trackTop + targetP * travel, behavior: 'smooth' });
  };

  if (count === 0) return null;

  const trackHeightVh = Math.min(340, Math.max(140, count * 48));

  return (
    <section className="relative z-10 w-full border-b border-[var(--rule)] bg-transparent">
      <div className="w-full max-w-[1680px] mx-auto px-5 sm:px-8 lg:px-12 py-14 sm:py-20">
        <div
          ref={trackRef}
          style={isDesktop && count > 1 ? { height: `${trackHeightVh}vh` } : undefined}
          className="relative"
        >
          <div className="lg:sticky lg:top-28 lg:h-[calc(100vh-8rem)] lg:flex lg:flex-col lg:justify-between">
            {/* Numbered Preview Pills (Click to jump straight to that slide) */}
            <div className="flex items-center justify-between gap-4 pb-5 flex-wrap">
              <div className="flex items-center gap-1.5 flex-wrap">
                {validUrls.map((_, idx) => {
                  const isCurrent = idx === activeIdx;
                  const reached = idx <= activeIdx;
                  const label = String(idx + 1).padStart(2, '0');
                  return (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => scrollToSlide(idx)}
                      className={`h-8 min-w-[36px] px-2.5 border font-mono-tech text-[11px] transition-colors cursor-pointer ${
                        isCurrent
                          ? 'border-[var(--accent)] bg-[var(--accent)] text-[var(--on-accent)] font-semibold'
                          : reached
                            ? 'border-[var(--ink)]/35 bg-[var(--surface)]/[0.94] text-[var(--ink)] hover:border-[var(--accent)]'
                            : 'border-[var(--rule)] bg-[var(--surface)]/70 text-[var(--ink-muted)] hover:border-[var(--ink)]/40'
                      }`}
                    >
                      {label}
                    </button>
                  );
                })}
              </div>

              <span className="font-mono-tech text-xs text-[var(--ink-muted)]">
                PREVIEW{' '}
                <strong className="text-[var(--ink)]">
                  {String(activeIdx + 1).padStart(2, '0')} / {String(count).padStart(2, '0')}
                </strong>
              </span>
            </div>

            {/* Stage: Responsive Horizontal Overlap on Desktop, Sticky Vertical Stack on Mobile */}
            <div className="relative flex flex-col gap-5 lg:block lg:flex-1 lg:min-h-[380px] lg:max-h-[580px] lg:my-auto">
              {validUrls.map((url, idx) => {
                const slot = slots[idx];
                const isHovered = hoveredIdx === idx;
                const cardStyle: React.CSSProperties =
                  isDesktop && count > 1
                    ? {
                        left: `${slot.leftPct}%`,
                        top: '4%',
                        width: `${cardWidthPct}%`,
                        zIndex: isHovered ? 50 : 10 + idx,
                      }
                    : {
                        top: `${76 + idx * 12}px`,
                        zIndex: 10 + idx,
                      };

                return (
                  <div
                    key={idx}
                    ref={(el) => {
                      cardRefs.current[idx] = el;
                    }}
                    onMouseEnter={() => setHoveredIdx(idx)}
                    onMouseLeave={() => setHoveredIdx(null)}
                    style={cardStyle}
                    className="group sticky lg:absolute w-full border border-[var(--rule)] hover:border-[var(--accent)] bg-[#10100f] overflow-hidden will-change-transform transition-[border-color,box-shadow] duration-300 shadow-[0_28px_70px_-24px_rgba(0,0,0,0.68)]"
                  >
                    <div className="relative aspect-[4/3] w-full overflow-hidden bg-[#10100f]">
                      <img
                        src={url}
                        alt={`${fontName} Preview ${idx + 1}`}
                        loading="lazy"
                        decoding="async"
                        className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-[1.03]"
                      />
                      <span className="absolute top-3 left-3 px-2 py-0.5 bg-black/75 backdrop-blur-sm border border-white/20 font-mono-tech text-[10px] text-white">
                        {String(idx + 1).padStart(2, '0')}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="hidden lg:flex items-center justify-between pt-4 font-mono-tech text-[11px] text-[var(--ink-muted)]">
              <span>Hover any preview to bring forward · Click a number above to jump</span>
              <span>{count} Gallery Previews</span>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
