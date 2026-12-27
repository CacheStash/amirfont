import React, { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowUpRight } from 'lucide-react';
import { getFontSlug } from '../../utils/fontCache';
import { SlotRollText } from './SlotRollText';

interface HandpickedCardDeckProps {
  fonts: any[];
  onTryFree: (font: any) => void;
}

// 5 evenly overlapped horizontal slots on desktop (left 0% -> 68% with w-[32%])
const DECK_SLOTS = [
  { leftPct: 0, topPct: 6, startP: 0, endP: 0.01 },
  { leftPct: 17, topPct: 6, startP: 0.04, endP: 0.28 },
  { leftPct: 34, topPct: 6, startP: 0.27, endP: 0.52 },
  { leftPct: 51, topPct: 6, startP: 0.51, endP: 0.76 },
  { leftPct: 68, topPct: 6, startP: 0.75, endP: 0.97 },
] as const;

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

const getFontBadge = (font: any): string | null => {
  const explicit = font?.metadata?.badge;
  if (explicit && String(explicit).trim() && String(explicit).toUpperCase() !== 'NONE') {
    return String(explicit).trim().toUpperCase();
  }
  return null;
};

/**
 * 5-Card Pinned Scroll-Driven Sequential Deck:
 * - Desktop (>= 1024px): Horizontal overlapping deck gliding up sequentially on scroll.
 * - Mobile/Tablet (< 1024px): Clean vertical stacking cards (sticky stack on scroll, zero horizontal overflow).
 * - Permanent semi-transparent dark overlay scrim so text is always crisp even at rest;
 *   hover adds subtle image zoom + blur.
 */
export const HandpickedCardDeck: React.FC<HandpickedCardDeckProps> = ({ fonts, onTryFree }) => {
  const items = fonts.slice(0, 5);
  const trackRef = useRef<HTMLDivElement | null>(null);
  const cardRefs = useRef<Array<HTMLDivElement | null>>([]);
  const [activeIdx, setActiveIdx] = useState(0);
  const [isDesktop, setIsDesktop] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth >= 1024 : true
  );

  useEffect(() => {
    const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let rafId = 0;
    let lastP = -1;

    const applyLayout = () => {
      const track = trackRef.current;
      if (!track) return;

      const desktopNow = window.innerWidth >= 1024;
      setIsDesktop((prev) => (prev === desktopNow ? prev : desktopNow));

      if (!desktopNow) {
        lastP = -1;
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
      if (Math.abs(p - lastP) < 0.0004) return;
      lastP = p;

      let latestLanded = 0;
      for (let i = 0; i < items.length; i++) {
        const el = cardRefs.current[i];
        const slot = DECK_SLOTS[i];
        if (!el || !slot) continue;

        if (i === 0 || prefersReduced) {
          el.style.transform = 'translate3d(0, 0, 0)';
          el.style.opacity = '1';
          continue;
        }

        const localRaw = (p - slot.startP) / Math.max(0.01, slot.endP - slot.startP);
        const e = easeOutCubic(localRaw);
        if (localRaw > 0.25) latestLanded = i;

        const translateY = (1 - e) * vh * 0.88;
        const scale = 0.94 + 0.06 * e;
        const opacity = Math.min(1, Math.max(0, localRaw * 2.4));

        el.style.transform = `translate3d(0, ${translateY.toFixed(1)}px, 0) scale(${scale.toFixed(4)})`;
        el.style.opacity = opacity.toFixed(3);
      }

      setActiveIdx((prev) => (prev === latestLanded ? prev : latestLanded));
    };

    const onResize = () => {
      const desktopNow = window.innerWidth >= 1024;
      setIsDesktop((prev) => (prev === desktopNow ? prev : desktopNow));
      if (!desktopNow) {
        for (const el of cardRefs.current) {
          if (!el) continue;
          el.style.transform = '';
          el.style.opacity = '';
        }
      } else {
        cancelAnimationFrame(rafId);
        rafId = requestAnimationFrame(applyLayout);
      }
    };

    const onScroll = () => {
      // Never touch DOM transforms during mobile vertical sticky scroll (prevents iOS/mobile jitter)
      if (window.innerWidth < 1024) return;
      cancelAnimationFrame(rafId);
      rafId = requestAnimationFrame(applyLayout);
    };

    applyLayout();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onResize, { passive: true });
    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onResize);
    };
  }, [items.length]);

  const scrollToCard = (idx: number) => {
    const track = trackRef.current;
    if (!track || window.innerWidth < 1024) return;
    const slot = DECK_SLOTS[idx];
    if (!slot) return;
    const travel = Math.max(1, track.offsetHeight - window.innerHeight);
    const targetP = idx === 0 ? 0 : Math.min(1, slot.endP + 0.01);
    const trackTop = track.getBoundingClientRect().top + window.scrollY;
    window.scrollTo({ top: trackTop + targetP * travel, behavior: 'smooth' });
  };

  if (items.length === 0) return null;

  return (
    <div ref={trackRef} className="relative mt-10 lg:h-[265vh]">
      <div className="lg:sticky lg:top-28 lg:h-[calc(100vh-7.5rem)] lg:flex lg:flex-col lg:justify-between">
        {/* Top Deck Step Pills (Desktop) */}
        <div className="hidden lg:flex items-center justify-between gap-4 pb-4">
          <div className="flex items-center gap-2 flex-wrap">
            {items.map((font, idx) => {
              const reached = idx <= activeIdx;
              const isCurrent = idx === activeIdx;
              return (
                <button
                  key={font.id}
                  type="button"
                  onClick={() => scrollToCard(idx)}
                  className={`inline-flex items-center gap-2 px-3 h-8 border font-mono-tech text-[11px] transition-colors cursor-pointer ${
                    isCurrent
                      ? 'border-[var(--accent)] bg-[var(--accent)] text-[var(--on-accent)] font-medium'
                      : reached
                        ? 'border-[var(--ink)]/35 bg-[var(--surface)] text-[var(--ink)] hover:border-[var(--accent)]'
                        : 'border-[var(--rule)] bg-transparent text-[var(--ink-muted)] hover:border-[var(--ink)]/40'
                  }`}
                >
                  <span>0{idx + 1}</span>
                  <span className="hidden xl:inline">{font.name}</span>
                </button>
              );
            })}
          </div>

          <div className="font-mono-tech text-xs text-[var(--ink-muted)]">
            <span className="text-[var(--ink)] font-medium">
              0{activeIdx + 1} / 0{items.length}
            </span>
          </div>
        </div>

        {/* Stage: Overlapping Horizontal Deck on Desktop, Sticky Vertical Stacking Deck on Mobile/Tablet */}
        <div className="relative flex flex-col gap-6 lg:block lg:flex-1 lg:min-h-[430px] lg:max-h-[540px] lg:my-auto">
          {/* Subtle Architectural Watermark Index behind cards (Desktop) */}
          <div
            aria-hidden="true"
            className="hidden lg:flex pointer-events-none select-none absolute inset-0 items-center justify-center overflow-hidden"
          >
            <span className="font-serif-display italic text-[18rem] leading-none text-[var(--ink)]/[0.035] tracking-tight">
              0{activeIdx + 1}
            </span>
          </div>

          {items.map((font, idx) => {
            const slot = DECK_SLOTS[idx];
            const slug = getFontSlug(font);
            const previewUrl = resolvePreviewUrl(font.preview_images?.[0], font?.metadata?.preview_version);
            const badge = getFontBadge(font);
            const stylesCount = Array.isArray(font.font_files) ? font.font_files.length : 1;

            // Only apply desktop absolute slot coordinates when >= 1024px;
            // on mobile/tablet use GPU-composited sticky vertical stacking with clean offset below navbar
            const cardStyle: React.CSSProperties = isDesktop
              ? {
                  left: `${slot.leftPct}%`,
                  top: `${slot.topPct}%`,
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
                key={font.id}
                ref={(el) => {
                  cardRefs.current[idx] = el;
                }}
                style={cardStyle}
                className="group sticky lg:absolute w-full lg:w-[32%] min-h-[340px] lg:min-h-[420px] border border-white/15 hover:border-[var(--accent)] bg-[#0f0f0e] text-[#f2f0ea] overflow-hidden flex flex-col justify-between lg:will-change-transform transition-[border-color] duration-300 lg:shadow-[0_24px_60px_-24px_rgba(0,0,0,0.65)]"
              >
                {/* Top Accent Bar on Hover */}
                <span
                  aria-hidden="true"
                  className="absolute inset-x-0 top-0 h-[3px] z-20 bg-[var(--accent)] transition-transform duration-300 origin-left scale-x-0 [@media(hover:hover)]:group-hover:scale-x-100"
                />

                {/* Full-bleed Preview Artwork with Hover Zoom & Subtle Blur (desktop hover only to prevent mobile scroll flicker) */}
                {previewUrl && (
                  <img
                    src={previewUrl}
                    alt={font.name}
                    loading="lazy"
                    className="absolute inset-0 w-full h-full object-cover transition-transform duration-700 ease-out [@media(hover:hover)]:group-hover:scale-105 [@media(hover:hover)]:group-hover:blur-[2.5px]"
                  />
                )}

                {/* Permanent Protective Dark Transparent Scrim (always legible at rest; hover only adds blur/zoom) */}
                <div className="absolute inset-0 bg-black/52 bg-gradient-to-t from-black/95 via-black/62 to-black/45 group-hover:bg-black/58 transition-colors duration-300" />

                {/* Top Meta Row */}
                <div className="relative z-10 p-5 sm:p-6 flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="font-mono-tech text-[10px] uppercase tracking-wider px-2 py-0.5 bg-black/85 lg:bg-black/75 lg:backdrop-blur-sm border border-white/20 text-white">
                      0{idx + 1} · {stylesCount} {stylesCount === 1 ? 'Style' : 'Styles'}
                    </span>
                    {badge && (
                      <span className="font-mono-tech text-[10px] uppercase tracking-wider px-2 py-0.5 bg-[var(--accent)] text-[var(--on-accent)] font-medium">
                        {badge}
                      </span>
                    )}
                  </div>
                  <span className="font-mono-tech text-[11px] px-2.5 py-0.5 bg-black/85 lg:bg-black/75 lg:backdrop-blur-sm border border-white/20 text-white shrink-0">
                    From ${font.price || 29}
                  </span>
                </div>

                {/* Bottom Title (SlotRollText) + Actions */}
                <div className="relative z-10 p-5 sm:p-6 mt-auto flex flex-col gap-4">
                  <Link to={`/font/${slug}`} className="block min-w-0">
                    <h3 className="text-2xl sm:text-3xl font-medium tracking-[-0.03em] leading-[1.1] text-white truncate drop-shadow-sm">
                      <SlotRollText text={font.name} />
                    </h3>
                    {font.tags?.length > 0 && (
                      <p className="mt-1.5 font-mono-tech text-[10px] uppercase tracking-wider text-white/80 truncate">
                        {font.tags.slice(0, 3).join(' · ')}
                      </p>
                    )}
                  </Link>

                  <div className="flex items-center gap-2">
                    <Link
                      to={`/font/${slug}`}
                      className="flex-1 h-9 px-3.5 bg-white text-[#111110] hover:bg-[var(--accent)] hover:text-white font-mono-tech text-[11px] font-medium uppercase tracking-wider inline-flex items-center justify-center gap-1.5 transition-colors"
                    >
                      <SlotRollText text="Explore" />
                      <ArrowUpRight size={13} />
                    </Link>
                    <button
                      type="button"
                      onClick={() => onTryFree(font)}
                      className="h-9 px-3.5 border border-white/45 bg-black/80 lg:bg-black/65 lg:backdrop-blur-sm text-white hover:bg-white hover:text-[#111110] font-mono-tech text-[11px] font-medium uppercase tracking-wider inline-flex items-center justify-center transition-colors cursor-pointer"
                    >
                      <SlotRollText text="Try Free" />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        {/* Bottom Subtle Telemetry (Desktop) */}
        <div className="hidden lg:flex items-center justify-between pt-4 font-mono-tech text-[11px] text-[var(--ink-muted)]">
          <span>Hover any release to bring forward</span>
          <span>{items.length} Handpicked Releases</span>
        </div>
      </div>
    </div>
  );
};
