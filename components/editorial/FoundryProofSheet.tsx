import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowUpRight, ChevronLeft, ChevronRight, LayoutGrid, Rows3 } from 'lucide-react';
import { getFontSlug } from '../../utils/fontCache';
import {
  appendMetricProjectionParam,
  loadProtectedFontFace,
  projectDisplayText,
} from '../../utils/secureFontLoader';
import { SlotRollText } from './SlotRollText';

interface FoundryProofSheetProps {
  fonts: any[];
  perPage: number;
  loading?: boolean;
  onTryFree: (font: any) => void;
  title?: string;
}

const DEFAULT_PANGRAMS = [
  'Sphinx of black quartz, judge my vow 1926.',
  'Pack my box with five dozen liquor jugs.',
  'The quick brown fox jumps over a lazy dog.',
  'How vexingly quick daft zebras jump.',
  'Bright vixens jump; dozy fowl quack.',
  'Waltz, bad nymph, for quick jigs vex.',
];

const getPrimaryFontFile = (font: any): string | null => {
  if (Array.isArray(font?.font_files) && font.font_files.length > 0 && font.font_files[0]) {
    return font.font_files[0];
  }
  if (font?.file_url) return font.file_url;
  return null;
};

const getFontBadge = (font: any): string | null => {
  const explicit = font?.metadata?.badge;
  if (explicit && String(explicit).trim() && String(explicit).toUpperCase() !== 'NONE') {
    return String(explicit).trim().toUpperCase();
  }
  return null;
};

const getPangramForFont = (font: any, index: number): string => {
  if (font?.random_text && String(font.random_text).trim().length > 8) {
    return String(font.random_text).trim();
  }
  return DEFAULT_PANGRAMS[index % DEFAULT_PANGRAMS.length];
};

/**
 * Editorial Foundry Proof Sheet matching the exact typographic Card View
 * (resting giant "Aa" in real typeface -> dark #0d0d0c hover inversion with live Pangram)
 * and List View (full-width AaBbCc... alphabet strip) — without Live Tester mode
 * (full interactive TypeTester lives on /font/:slug).
 */
export const FoundryProofSheet: React.FC<FoundryProofSheetProps> = ({
  fonts,
  perPage,
  loading = false,
  onTryFree,
  title = 'Subqi Studio Catalog',
}) => {
  const navigate = useNavigate();
  const sheetRef = useRef<HTMLDivElement | null>(null);
  const [mode, setMode] = useState<'cards' | 'list'>('cards');
  const [page, setPage] = useState(1);
  const [readyMap, setReadyMap] = useState<Record<string, boolean>>({});

  const goToPage = (nextPage: number) => {
    setPage(nextPage);
    requestAnimationFrame(() => {
      const el = sheetRef.current;
      if (!el) return;
      const targetTop = el.getBoundingClientRect().top + window.scrollY - 124;
      window.scrollTo({ top: Math.max(0, targetTop), behavior: 'smooth' });
    });
  };

  const totalPages = Math.max(1, Math.ceil(fonts.length / perPage));
  const safePage = Math.min(page, totalPages);

  useEffect(() => {
    setPage(1);
  }, [fonts.length, perPage]);

  const paginated = useMemo(() => {
    const start = (safePage - 1) * perPage;
    return fonts.slice(start, start + perPage);
  }, [fonts, safePage, perPage]);

  // Lazily load ONLY the current page's fonts through Subqi Shield v1 + PUA metric projection
  useEffect(() => {
    let cancelled = false;
    paginated.forEach((font) => {
      const id = String(font.id);
      if (readyMap[id]) return;
      const file = getPrimaryFontFile(font);
      if (!file) return;

      const version = new Date(font.updated_at || font.created_at || Date.now()).getTime();
      const baseUrl =
        file.startsWith('http') || file.startsWith('/')
          ? file
          : `/api/fonts/${file}?v=s4_${version}`;
      const projectedUrl = appendMetricProjectionParam(baseUrl, file);
      const familyName = `sq-proof-${id}`;

      loadProtectedFontFace(familyName, projectedUrl)
        .then(() => {
          if (!cancelled) {
            setReadyMap((prev) => (prev[id] ? prev : { ...prev, [id]: true }));
          }
        })
        .catch(() => {
          // Graceful fallback to UI sans if font binary unavailable
        });
    });

    return () => {
      cancelled = true;
    };
  }, [paginated]);

  return (
    <div ref={sheetRef} className="border border-[var(--rule)] bg-[var(--surface)] shadow-[0_30px_90px_-30px_rgba(0,0,0,0.35)]">
      {/* Top Workbench Header & View Mode Switcher (Card View | List View) */}
      <div className="flex flex-wrap items-center justify-between gap-3 px-4 sm:px-6 py-3.5 border-b border-[var(--rule)] bg-[var(--surface-subtle)]">
        <div className="flex items-center gap-3 flex-wrap">
          <div className="inline-flex border border-[var(--rule)] bg-[var(--canvas)] p-0.5">
            <button
              type="button"
              onClick={() => setMode('cards')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 font-mono-tech text-[11px] transition-colors cursor-pointer ${
                mode === 'cards'
                  ? 'bg-[var(--ink)] text-[var(--canvas)] font-medium'
                  : 'text-[var(--ink-secondary)] hover:text-[var(--ink)]'
              }`}
            >
              <LayoutGrid className="w-3.5 h-3.5" />
              <span>Card View</span>
            </button>
            <button
              type="button"
              onClick={() => setMode('list')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 font-mono-tech text-[11px] transition-colors cursor-pointer ${
                mode === 'list'
                  ? 'bg-[var(--ink)] text-[var(--canvas)] font-medium'
                  : 'text-[var(--ink-secondary)] hover:text-[var(--ink)]'
              }`}
            >
              <Rows3 className="w-3.5 h-3.5" />
              <span>List View</span>
            </button>
          </div>

          <span className="font-mono-tech text-[11px] text-[var(--ink-muted)] hidden md:inline">
            {title} · {fonts.length} {fonts.length === 1 ? 'Font' : 'Fonts'}
          </span>
        </div>

        <span className="font-mono-tech text-[11px] text-[var(--ink-muted)]">
          {mode === 'cards'
            ? 'Hover any card to preview sample text'
            : 'Full alphabet preview · Click any font to test & license'}
        </span>
      </div>

      {/* Loading Skeleton */}
      {loading ? (
        <div className="p-4 sm:p-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 bg-[var(--canvas-soft)]">
          {Array.from({ length: Math.min(perPage, 10) }).map((_, i) => (
            <div
              key={i}
              className="min-h-[300px] sm:min-h-[325px] bg-[var(--surface-subtle)] border border-[var(--rule)] animate-pulse"
            />
          ))}
        </div>
      ) : paginated.length === 0 ? (
        <div className="py-20 text-center font-mono-tech text-xs text-[var(--ink-muted)]">
          No typefaces match your current filter.
        </div>
      ) : mode === 'cards' ? (
        /* MODE 1: Exact "asli" Aa -> Pangram Dark Hover Inversion Card Grid (5 cols) */
        <div className="p-4 sm:p-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 bg-[var(--canvas-soft)]">
          {paginated.map((font, idx) => {
            const id = String(font.id);
            const slug = getFontSlug(font);
            const file = getPrimaryFontFile(font);
            const loaded = Boolean(readyMap[id]);
            const family = `sq-proof-${id}`;
            const stylesCount = Array.isArray(font.font_files) ? font.font_files.length : 1;
            const badge = getFontBadge(font);
            const pangram = getPangramForFont(font, (safePage - 1) * perPage + idx);
            const displayAa = loaded && file ? projectDisplayText('Aa', file) : 'Aa';
            const displayPangram = loaded && file ? projectDisplayText(pangram, file) : pangram;

            return (
              <div
                key={id}
                onClick={() => navigate(`/font/${slug}`)}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    navigate(`/font/${slug}`);
                  }
                }}
                className="group relative min-h-[300px] sm:min-h-[325px] p-5 flex flex-col justify-between bg-[#f2f0ea] text-[#111110] border border-black/12 hover:bg-[#0d0d0c] hover:text-[#f2f0ea] hover:border-[var(--accent)] transition-colors duration-300 cursor-pointer overflow-hidden select-none"
              >
                {/* Top Header Metadata + Status Pill (Blue / Monochrome only) */}
                <div className="relative z-10 flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="text-sm font-semibold tracking-tight leading-snug truncate">
                      {font.name}
                    </div>
                    <div className="font-mono-tech text-[11px] text-[#57554f] group-hover:text-[#a5a298] mt-0.5 transition-colors">
                      {stylesCount} {stylesCount === 1 ? 'Style' : 'Styles'} · From ${font.price || 29}
                    </div>
                    <div className="font-mono-tech text-[10px] text-[#76736b] group-hover:text-[#7d7a72] mt-0.5 transition-colors truncate">
                      {Array.isArray(font.tags) && font.tags.length > 0
                        ? font.tags.slice(0, 2).join(' · ')
                        : 'Subqi Studio'}
                    </div>
                  </div>

                  {badge && (
                    <span className="shrink-0 font-mono-tech text-[10px] px-2 py-0.5 border border-[var(--accent)]/35 bg-[var(--accent)] text-white transition-colors">
                      {badge}
                    </span>
                  )}
                </div>

                {/* Middle / Bottom Stage: Resting Giant "Aa" <-> Hover Multi-Line Pangram */}
                <div className="relative flex-1 flex items-end mt-4">
                  {/* Resting State: Giant Aa in Real Typeface */}
                  <div
                    style={{
                      fontFamily: loaded
                        ? `'${family}', 'Plus Jakarta Sans', sans-serif`
                        : `'Plus Jakarta Sans', sans-serif`,
                      opacity: loaded ? undefined : 0.45,
                    }}
                    className="text-[5.2rem] xl:text-[5.8rem] leading-[0.88] tracking-[-0.02em] transition-all duration-300 group-hover:opacity-0 group-hover:translate-y-3"
                  >
                    {displayAa}
                  </div>

                  {/* Hover State: Live Pangram + Explore / Try Free Bar */}
                  <div className="absolute inset-0 flex flex-col justify-between opacity-0 translate-y-2 group-hover:opacity-100 group-hover:translate-y-0 transition-all duration-300">
                    <p
                      style={{
                        fontFamily: loaded
                          ? `'${family}', 'Plus Jakarta Sans', sans-serif`
                          : `'Plus Jakarta Sans', sans-serif`,
                      }}
                      className="text-[1.4rem] xl:text-[1.55rem] leading-[1.18] tracking-[-0.01em] text-[#f2f0ea] mt-3 line-clamp-4"
                    >
                      {displayPangram}
                    </p>

                    <div className="flex items-center gap-2 pt-3">
                      <Link
                        to={`/font/${slug}`}
                        onClick={(e) => e.stopPropagation()}
                        className="flex-1 inline-flex items-center justify-center gap-1 h-8 px-2.5 bg-white text-[#0d0d0c] hover:bg-[var(--accent)] hover:text-white font-mono-tech text-[11px] font-medium transition-colors"
                      >
                        <SlotRollText text="Explore" />
                        <ArrowUpRight className="w-3 h-3" />
                      </Link>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onTryFree(font);
                        }}
                        className="inline-flex items-center justify-center h-8 px-2.5 border border-white/25 text-white hover:border-[var(--accent)] hover:bg-[var(--accent)] font-mono-tech text-[10px] uppercase tracking-wider transition-colors cursor-pointer"
                      >
                        Try
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        /* MODE 2: Exact "asli" List View with Full-Width Alphabet Strips */
        <div className="divide-y divide-black/10 bg-[#f2f0ea] text-[#111110]">
          {paginated.map((font) => {
            const id = String(font.id);
            const slug = getFontSlug(font);
            const file = getPrimaryFontFile(font);
            const loaded = Boolean(readyMap[id]);
            const family = `sq-proof-${id}`;
            const stylesCount = Array.isArray(font.font_files) ? font.font_files.length : 1;
            const badge = getFontBadge(font);
            const stripRaw = 'AaBbCcDdEeFfGgHhIiJjKkLlMmNnOoPpQqRrSsTt';
            const displayStrip = loaded && file ? projectDisplayText(stripRaw, file) : stripRaw;

            return (
              <div
                key={id}
                onClick={() => navigate(`/font/${slug}`)}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    navigate(`/font/${slug}`);
                  }
                }}
                className="group px-5 sm:px-7 py-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4 hover:bg-[#0d0d0c] hover:text-[#f2f0ea] transition-colors duration-200 cursor-pointer overflow-hidden"
              >
                <div className="lg:w-[250px] shrink-0">
                  <div className="flex items-center gap-2">
                    <span className="text-base font-semibold tracking-tight">{font.name}</span>
                    {badge && (
                      <span className="font-mono-tech text-[10px] px-1.5 py-0.5 bg-[var(--accent)] text-white">
                        {badge}
                      </span>
                    )}
                  </div>
                  <div className="font-mono-tech text-[11px] text-[#57554f] group-hover:text-[#a5a298] mt-1">
                    {stylesCount} {stylesCount === 1 ? 'Style' : 'Styles'} · From ${font.price || 29}
                  </div>
                </div>

                <div
                  style={{
                    fontFamily: loaded
                      ? `'${family}', 'Plus Jakarta Sans', sans-serif`
                      : `'Plus Jakarta Sans', sans-serif`,
                    opacity: loaded ? 1 : 0.45,
                  }}
                  className="flex-1 text-3xl sm:text-4xl leading-none truncate py-1"
                >
                  {displayStrip}
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onTryFree(font);
                    }}
                    className="inline-flex items-center h-8 px-3 border border-black/20 bg-white text-[#111110] group-hover:border-white/30 group-hover:bg-transparent group-hover:text-white hover:!bg-white hover:!text-[#111110] font-mono-tech text-[11px] font-medium transition-colors cursor-pointer"
                  >
                    Try Free
                  </button>
                  <Link
                    to={`/font/${slug}`}
                    onClick={(e) => e.stopPropagation()}
                    className="inline-flex items-center gap-1 h-8 px-3 bg-[#111110] text-white group-hover:bg-[var(--accent)] group-hover:text-white font-mono-tech text-[11px] font-medium transition-colors"
                  >
                    <SlotRollText text="Explore" />
                    <ArrowUpRight className="w-3.5 h-3.5" />
                  </Link>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Auto-Pagination Bar (appears automatically when fonts.length > perPage) */}
      {totalPages > 1 && (
        <div className="flex items-center justify-between px-4 sm:px-6 py-3.5 border-t border-[var(--rule)] bg-[var(--surface-subtle)]">
          <span className="font-mono-tech text-[11px] text-[var(--ink-muted)]">
            Showing {(safePage - 1) * perPage + 1}–{Math.min(safePage * perPage, fonts.length)} of{' '}
            {fonts.length} typefaces
          </span>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => goToPage(Math.max(1, safePage - 1))}
              disabled={safePage === 1}
              className="h-8 px-2.5 border border-[var(--rule)] bg-[var(--canvas)] text-[var(--ink)] font-mono-tech text-[11px] inline-flex items-center gap-1 disabled:opacity-40 hover:border-[var(--accent)] cursor-pointer disabled:cursor-not-allowed"
            >
              <ChevronLeft size={13} /> Prev
            </button>
            {Array.from({ length: totalPages }).map((_, idx) => {
              const p = idx + 1;
              return (
                <button
                  key={p}
                  type="button"
                  onClick={() => goToPage(p)}
                  className={`w-8 h-8 border font-mono-tech text-[11px] transition-colors cursor-pointer ${
                    p === safePage
                      ? 'border-[var(--accent)] bg-[var(--accent)] text-[var(--on-accent)] font-medium'
                      : 'border-[var(--rule)] bg-[var(--canvas)] text-[var(--ink-secondary)] hover:border-[var(--ink)]'
                  }`}
                >
                  {p}
                </button>
              );
            })}
            <button
              type="button"
              onClick={() => goToPage(Math.min(totalPages, safePage + 1))}
              disabled={safePage === totalPages}
              className="h-8 px-2.5 border border-[var(--rule)] bg-[var(--canvas)] text-[var(--ink)] font-mono-tech text-[11px] inline-flex items-center gap-1 disabled:opacity-40 hover:border-[var(--accent)] cursor-pointer disabled:cursor-not-allowed"
            >
              Next <ChevronRight size={13} />
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
