import React, { useEffect, useMemo, useRef, useState } from 'react';

interface PreviewCardDeckProps {
  images: string[];
  fontName: string;
  version?: number | string;
}

function easeOutCubic(t: number): number {
  const c = Math.max(0, Math.min(1, t));
  return 1 - (1 - c) * (1 - c) * (1 - c);
}

const resolvePreviewUrl = (filename?: string, version?: number | string) => {
  if (!filename) return null;
  if (filename.startsWith('http')) return filename;
  const v = version ? `?v=${version}` : '';
  return `/api/images/${filename}${v}`;
};

/**
 * Scroll-Aware Responsive Preview Card Deck for FontDetail:
 * - Pins rock-solid on desktop (identical choreography to Handpicked Fonts on Home)
 * - Auto-detects & preserves natural image aspect ratio with ZERO cropping (`w-full h-auto`)
 * - Large, bold card width (52%–68% of container) that dynamically adjusts overlap based on image count
 *   so ALL previews fit cleanly inside the full max-w-[1680px] container
 * - Numbered step pills (01..NN) at top — click any number to smoothly jump straight to that preview
 * - Sticky vertical stack on mobile/tablet (< 1024px)
 */
export const PreviewCardDeck: React.FC<PreviewCardDeckProps> = ({ images, fontName, version }) => {
  const validUrls = useMemo(
    () => images.map((img) => resolvePreviewUrl(img, version)).filter(Boolean) as string[],
    [images, version]
  );

  const trackRef = useRef<HTMLDivElement | null>(null);
  const stageRef = useRef<HTMLDivElement | null>(null);
  const cardRefs = useRef<Array<HTMLDivElement | null>>([]);
  const applyLayoutRef = useRef<() => void>(() => {});
  const [activeIdx, setActiveIdx] = useState(0);
  const count = validUrls.length;

  const [isDesktop, setIsDesktop] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth >= 1024 : true
  );

  // Large cinematic preview cards (74%–82% of full container width) that overlap cleanly
  // across 0% -> 100% of the container so every specimen detail is bold & unmistakable
  const { cardWidthPct, slots } = useMemo(() => {
    if (count <= 1) {
      return {
        cardWidthPct: 92,
        slots: [{ leftPct: 4, startP: 0, endP: 0.01 }],
      };
    }
    const widthPct =
      count === 2
        ? 82
        : count <= 4
          ? 78
          : count <= 7
            ? 74
            : 70;
    const maxLeft = 100 - widthPct;
    const stepLeft = maxLeft / (count - 1);
    const stepP = 0.94 / (count - 1);

    const computedSlots = validUrls.map((_, idx) => ({
      leftPct: Number((idx * stepLeft).toFixed(2)),
      startP: idx === 0 ? 0 : Number(((idx - 1) * stepP + 0.035).toFixed(3)),
      endP: idx === 0 ? 0.01 : Number(Math.min(0.98, idx * stepP).toFixed(3)),
    }));
    return { cardWidthPct: widthPct, slots: computedSlots };
  }, [count, validUrls]);

  useEffect(() => {
    const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let rafId = 0;
    let lastP = -1;

    const applyLayout = () => {
      const track = trackRef.current;
      if (!track) return;

      const desktopNow = window.innerWidth >= 1024;
      setIsDesktop((prev) => (prev === desktopNow ? prev : desktopNow));

      const stageW = stageRef.current?.clientWidth || 0;

      if (!desktopNow) {
        lastP = -1;
        for (const el of cardRefs.current) {
          if (!el) continue;
          el.style.left = '';
          el.style.transform = '';
          el.style.opacity = '';
          el.style.pointerEvents = '';
        }
        return;
      }

      if (count <= 1) {
        const el = cardRefs.current[0];
        if (el) {
          const cardW = el.offsetWidth || 0;
          el.style.left = stageW > 0 && cardW > 0 ? `${Math.max(0, (stageW - cardW) / 2).toFixed(1)}px` : '0px';
          el.style.transform = 'translate3d(0, 0, 0)';
          el.style.opacity = '1';
          el.style.pointerEvents = 'auto';
        }
        return;
      }

      const rect = track.getBoundingClientRect();
      const vh = window.innerHeight || 800;
      const travel = Math.max(1, track.offsetHeight - vh);
      const p = prefersReduced ? 1 : Math.max(0, Math.min(1, -rect.top / travel));
      if (Math.abs(p - lastP) < 0.0004) return;
      lastP = p;

      const fallbackW = cardRefs.current[0]?.offsetWidth || Math.round(stageW * (cardWidthPct / 100));
      let latestLanded = 0;
      for (let i = 0; i < count; i++) {
        const el = cardRefs.current[i];
        const slot = slots[i];
        if (!el || !slot) continue;

        if (stageW > 0) {
          const rawW = el.offsetWidth || 0;
          const cardW = rawW > 40 ? rawW : fallbackW;
          const maxLeft = Math.max(0, stageW - cardW);
          const leftPx = count > 1 ? (i / (count - 1)) * maxLeft : 0;
          el.style.left = `${leftPx.toFixed(1)}px`;
        }

        if (i === 0 || prefersReduced) {
          el.style.transform = 'translate3d(0, 0, 0)';
          el.style.opacity = '1';
          el.style.pointerEvents = 'auto';
          continue;
        }

        const localRaw = (p - slot.startP) / Math.max(0.01, slot.endP - slot.startP);
        if (localRaw <= 0) {
          el.style.transform = `translate3d(0, ${(vh * 0.92).toFixed(1)}px, 0) scale(0.94)`;
          el.style.opacity = '0';
          el.style.pointerEvents = 'none';
          continue;
        }

        const e = easeOutCubic(localRaw);
        if (localRaw > 0.25) latestLanded = i;

        const translateY = (1 - e) * vh * 0.88;
        const scale = 0.94 + 0.06 * e;
        const opacity = Math.min(1, Math.max(0, localRaw * 2.4));

        el.style.transform = `translate3d(0, ${translateY.toFixed(1)}px, 0) scale(${scale.toFixed(4)})`;
        el.style.opacity = opacity.toFixed(3);
        el.style.pointerEvents = localRaw > 0.08 ? 'auto' : 'none';
      }

      setActiveIdx((prev) => (prev === latestLanded ? prev : latestLanded));
    };

    const onScroll = () => {
      if (window.innerWidth < 1024) return;
      cancelAnimationFrame(rafId);
      rafId = requestAnimationFrame(applyLayout);
    };

    const onResize = () => {
      lastP = -1;
      cancelAnimationFrame(rafId);
      rafId = requestAnimationFrame(applyLayout);
    };

    applyLayoutRef.current = applyLayout;
    applyLayout();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onResize, { passive: true });
    const ro = stageRef.current ? new ResizeObserver(onResize) : null;
    if (ro && stageRef.current) ro.observe(stageRef.current);
    return () => {
      cancelAnimationFrame(rafId);
      ro?.disconnect();
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onResize);
    };
  }, [count, slots]);

  const scrollToSlide = (idx: number) => {
    const track = trackRef.current;
    if (!track || window.innerWidth < 1024 || count <= 1) return;
    const slot = slots[idx];
    if (!slot) return;
    const travel = Math.max(1, track.offsetHeight - window.innerHeight);
    const targetP = idx === 0 ? 0 : Math.min(1, slot.endP);
    const trackTop = track.getBoundingClientRect().top + window.scrollY;
    window.scrollTo({ top: trackTop + targetP * travel, behavior: 'smooth' });
  };

  if (count === 0) return null;

  const trackHeightVh = Math.min(360, Math.max(180, count * 55));

  return (
    <section className="relative z-10 w-full border-b border-[var(--rule)] bg-transparent">
      <div className="w-full max-w-[1680px] mx-auto px-5 sm:px-8 lg:px-12 py-12 sm:py-16">
        <div
          ref={trackRef}
          style={isDesktop && count > 1 ? { height: `${trackHeightVh}vh` } : undefined}
          className="relative"
        >
          <div className="lg:sticky lg:top-28 lg:h-[calc(100vh-8rem)] lg:flex lg:flex-col lg:justify-between">
            {/* Numbered Preview Pills (Click to jump straight to that slide) */}
            <div className="flex items-center justify-between gap-4 pb-4 flex-wrap">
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
                      className={`h-8 min-w-[38px] px-2.5 border font-mono-tech text-[11px] transition-colors cursor-pointer ${
                        isCurrent
                          ? 'border-[var(--accent)] bg-[var(--accent)] text-[var(--on-accent)] font-semibold'
                          : reached
                            ? 'border-[var(--ink)]/35 bg-[var(--surface)] text-[var(--ink)] hover:border-[var(--accent)]'
                            : 'border-[var(--rule)] bg-[var(--surface-opaque)] text-[var(--ink-muted)] hover:border-[var(--ink)]/40'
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

            {/* Stage: Large Uncropped Natural-Ratio Previews Overlapping Cleanly on Desktop, Sticky Stack on Mobile */}
            <div ref={stageRef} className="relative flex flex-col gap-5 lg:block lg:flex-1 lg:min-h-[540px] lg:my-auto">
              {validUrls.map((url, idx) => {
                const isFocused = idx === activeIdx;
                const cardStyle: React.CSSProperties =
                  isDesktop
                    ? {
                        top: '2%',
                        maxWidth: `${cardWidthPct}%`,
                        width: 'fit-content',
                        zIndex: 10 + idx,
                        WebkitBackfaceVisibility: 'hidden',
                        backfaceVisibility: 'hidden',
                      }
                    : {
                        top: `${112 + idx * 12}px`,
                        zIndex: 10 + idx,
                        transform: 'translate3d(0, 0, 0)',
                        WebkitBackfaceVisibility: 'hidden',
                        backfaceVisibility: 'hidden',
                        contain: 'layout paint',
                      };

                return (
                  <div
                    key={idx}
                    ref={(el) => {
                      cardRefs.current[idx] = el;
                    }}
                    style={cardStyle}
                    className={`group sticky lg:absolute w-fit max-w-full border ${
                      isFocused ? 'border-[var(--accent)]' : 'border-[var(--rule)]'
                    } bg-[#0f0f0e] overflow-hidden lg:will-change-transform transition-[border-color] duration-300 lg:shadow-[0_32px_80px_-24px_rgba(0,0,0,0.75)]`}
                  >
                    <div className="relative bg-[#0f0f0e]">
                      <img
                        src={url}
                        alt={`${fontName} Preview ${idx + 1}`}
                        loading="eager"
                        decoding="async"
                        onLoad={() => applyLayoutRef.current()}
                        className={`block w-auto h-auto max-w-full max-h-[72vh] transition-[filter,transform] duration-300 ease-out ${
                          isDesktop && count > 1 && !isFocused
                            ? 'blur-[3.5px] brightness-[0.68]'
                            : 'blur-0 brightness-100'
                        }`}
                      />
                      <span className="absolute top-3 left-3 px-2.5 py-0.5 bg-black/85 lg:bg-black/80 lg:backdrop-blur-sm border border-white/25 font-mono-tech text-[10px] text-white">
                        {String(idx + 1).padStart(2, '0')}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="hidden lg:flex items-center justify-between pt-4 font-mono-tech text-[11px] text-[var(--ink-muted)]">
              <span>Scroll or click a number above to jump</span>
              <span>{count} Gallery Previews</span>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
