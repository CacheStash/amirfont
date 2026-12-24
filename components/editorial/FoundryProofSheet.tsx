import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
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

let sharedMeasureCtx: CanvasRenderingContext2D | null = null;
const getMeasureCtx = () => {
  if (sharedMeasureCtx || typeof document === 'undefined') return sharedMeasureCtx;
  sharedMeasureCtx = document.createElement('canvas').getContext('2d');
  return sharedMeasureCtx;
};

const AutoFitSpecimen: React.FC<{
  text: string;
  fontFamily: string;
  baseSizePx?: number;
}> = ({ text, fontFamily, baseSizePx = 84 }) => {
  const hostRef = useRef<HTMLDivElement | null>(null);
  const [fit, setFit] = useState({
    fontSize: baseSizePx,
    padLeft: 0,
    padBottom: 6,
    padTop: 0,
  });

  useLayoutEffect(() => {
    const el = hostRef.current;
    if (!el) return;

    const recompute = () => {
      const ctx = getMeasureCtx();
      const rect = el.getBoundingClientRect();
      if (!ctx || rect.width <= 0 || rect.height <= 0) return;

      const base = rect.width >= 250 ? baseSizePx : Math.round(baseSizePx * 0.88);
      ctx.font = `${base}px ${fontFamily}`;
      const m = ctx.measureText(text);

      const leftOverhang = Math.max(0, m.actualBoundingBoxLeft ?? 0);
      const rightExtent = Math.max(m.width, m.actualBoundingBoxRight ?? m.width);
      const inkW = Math.max(1, leftOverhang + rightExtent);

      const ascent = m.actualBoundingBoxAscent ?? base * 0.78;
      const descent = Math.max(0, m.actualBoundingBoxDescent ?? base * 0.22);
      const inkH = Math.max(1, ascent + descent);

      const availW = Math.max(80, rect.width - 10);
      const availH = Math.max(72, rect.height - 14);

      const scale = Math.min(1, availW / inkW, availH / inkH);
      const fittedSize = Math.max(36, Math.floor(base * scale));

      const padLeft = Math.ceil(leftOverhang * scale) + 2;
      const padBottom = Math.ceil(Math.max(4, descent * scale - fittedSize * 0.12 + 4));
      const padTop = Math.ceil(Math.max(0, ascent * scale - fittedSize * 0.85 + 2));

      setFit((prev) =>
        prev.fontSize === fittedSize &&
        prev.padLeft === padLeft &&
        prev.padBottom === padBottom &&
        prev.padTop === padTop
          ? prev
          : { fontSize: fittedSize, padLeft, padBottom, padTop }
      );
    };

    recompute();
    const ro = new ResizeObserver(recompute);
    ro.observe(el);
    return () => ro.disconnect();
  }, [text, fontFamily, baseSizePx]);

  return (
    <div ref={hostRef} className="w-full h-full flex items-end min-w-0">
      <div
        style={{
          fontFamily,
          fontSize: `${fit.fontSize}px`,
          lineHeight: 1.05,
          paddingLeft: `${fit.padLeft}px`,
          paddingBottom: `${fit.padBottom}px`,
          paddingTop: `${fit.padTop}px`,
        }}
        className="tracking-[-0.02em] whitespace-nowrap transition-all duration-300 group-hover:opacity-0 group-hover:translate-y-3"
      >
        {text}
      </div>
    </div>
  );
};

const DEFAULT_PANGRAMS = [
  'Sphinx of black quartz.',
  'Pack my box with five jugs.',
  'The quick brown fox jumps.',
  'How quickly daft zebras jump.',
  'Bright vixens jump at dawn.',
  'Waltz, nymph, quick jigs vex.',
];

const getPrimaryFontFile = (font: any): string | null => {
  if (Array.isArray(font?.font_files) && font.font_files.length > 0) {
    const rawIdx = Number(font?.metadata?.primary_font_index);
    const safeIdx =
      Number.isInteger(rawIdx) && rawIdx >= 0 && rawIdx < font.font_files.length ? rawIdx : 0;
    if (font.font_files[safeIdx]) return font.font_files[safeIdx];
    if (font.font_files[0]) return font.font_files[0];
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

const resolvePreviewUrl = (filename?: string, version?: number | string): string | null => {
  if (!filename) return null;
  if (filename.startsWith('http')) return filename;
  const v = version ? `?v=${version}` : '';
  return `/api/images/${filename}${v}`;
};

/**
 * Keeps hover sample phrase concise (~26-34 chars at word boundary) so every typeface—from tall scripts
 * to wide displays—renders cleanly without clipping or colliding with bottom buttons.
 */
const getConciseSample = (font: any, index: number): string => {
  const raw =
    font?.random_text && String(font.random_text).trim().length > 8
      ? String(font.random_text).trim()
      : DEFAULT_PANGRAMS[index % DEFAULT_PANGRAMS.length];
  if (raw.length <= 34) return raw;
  const cut = raw.slice(0, 34);
  const lastSpace = cut.lastIndexOf(' ');
  return (lastSpace > 16 ? cut.slice(0, lastSpace) : cut).replace(/[.,;:!?]+$/, '') + '.';
};

interface ProofCardProps {
  font: any;
  index: number;
  loaded: boolean;
  onTryFree: (font: any) => void;
}

const ProofCard: React.FC<ProofCardProps> = ({ font, index, loaded, onTryFree }) => {
  const navigate = useNavigate();
  const id = String(font.id);
  const slug = getFontSlug(font);
  const file = getPrimaryFontFile(font);
  const family = `sq-proof-${id}`;
  const stylesCount = Array.isArray(font.font_files) ? font.font_files.length : 1;
  const badge = getFontBadge(font);
  const coverUrl = resolvePreviewUrl(font.preview_images?.[0], font?.metadata?.preview_version);

  const sampleRaw = getConciseSample(font, index);
  const displayAa = loaded && file ? projectDisplayText('Aa', file) : 'Aa';
  const displaySample = loaded && file ? projectDisplayText(sampleRaw, file) : sampleRaw;

  const fontStyle = loaded
    ? `'${family}', 'Plus Jakarta Sans', sans-serif`
    : `'Plus Jakarta Sans', sans-serif`;

  return (
    <div
      onClick={() => navigate(`/font/${slug}`)}
      role="button"
      tabIndex={0}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          navigate(`/font/${slug}`);
        }
      }}
      className="group relative min-h-[330px] sm:min-h-[350px] p-5 flex flex-col justify-between bg-[#f2f0ea] text-[#111110] border border-black/12 hover:bg-[#0d0d0c] hover:text-[#f2f0ea] hover:border-[var(--accent)] transition-colors duration-300 cursor-pointer overflow-hidden select-none"
    >
      {/* Subtle Cover Image Background on Hover (matching List View with protective dark transparent scrim) */}
      {coverUrl && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 opacity-0 group-hover:opacity-100 transition-opacity duration-500"
        >
          <img
            src={coverUrl}
            alt=""
            loading="lazy"
            className="w-full h-full object-cover scale-105 blur-[3px]"
          />
          <div
            className="absolute inset-0"
            style={{
              background:
                'linear-gradient(to bottom, rgba(13,13,12,0.74) 0%, rgba(13,13,12,0.58) 50%, rgba(13,13,12,0.86) 100%)',
            }}
          />
        </div>
      )}

      {/* Top Header Metadata + Status Pill */}
      <div className="relative z-20 flex items-start justify-between gap-2 shrink-0">
        <div className="min-w-0">
          <div className="text-sm font-semibold tracking-tight leading-snug truncate">
            {font.name}
          </div>
          <div className="font-mono-tech text-[11px] text-[#57554f] group-hover:text-[#d0cdc4] mt-0.5 transition-colors">
            {stylesCount} {stylesCount === 1 ? 'Style' : 'Styles'} · From ${font.price || 29}
          </div>
          <div className="font-mono-tech text-[10px] text-[#76736b] group-hover:text-[#a5a298] mt-0.5 transition-colors truncate">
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

      {/* Middle / Bottom Stage: Resting Giant "Aa" (bottom-left) <-> Hover Sample Text (top-aligned) */}
      <div className="relative z-10 flex-1 flex items-end mt-4 min-h-0">
        {/* Resting State: Giant Aa pinned bottom-left (with sleek editorial pulse loader before font binary decodes) */}
        {loaded ? (
          <AutoFitSpecimen text={displayAa} fontFamily={fontStyle} baseSizePx={84} />
        ) : (
          <div
            aria-hidden="true"
            className="w-full space-y-2.5 pb-1 transition-opacity duration-300 group-hover:opacity-0"
          >
            <div className="h-10 w-24 bg-black/[0.08] animate-pulse" />
            <div className="flex items-center gap-2 font-mono-tech text-[10px] uppercase tracking-[0.18em] text-[#76736b]">
              <span className="inline-block w-1.5 h-1.5 rounded-full bg-[var(--accent)] animate-ping" />
              <span>Loading specimen</span>
            </div>
          </div>
        )}

        {/* Hover State: Top-aligned Sample Text + Pinned Bottom Actions */}
        <div className="absolute inset-0 flex flex-col justify-between opacity-0 translate-y-2 group-hover:opacity-100 group-hover:translate-y-0 transition-all duration-300">
          <p
            style={{ fontFamily: fontStyle }}
            className="w-full text-[1.28rem] xl:text-[1.38rem] leading-[1.42] tracking-[-0.01em] text-[#f2f0ea] pt-2 break-words"
          >
            {displaySample}
          </p>

          <div className="flex items-center gap-2 pt-3 shrink-0 relative z-20">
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
              className="inline-flex items-center justify-center h-8 px-2.5 border border-white/35 bg-black/55 backdrop-blur-sm text-white hover:border-[var(--accent)] hover:bg-[var(--accent)] font-mono-tech text-[10px] uppercase tracking-wider transition-colors cursor-pointer"
            >
              Try
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

/**
 * Editorial Foundry Proof Sheet matching the Swiss-Editorial Card View
 * (resting bottom-left "Aa" -> hover shows sample text over subtle dark-scrimmed cover)
 * and List View (full-width AaBbCc... alphabet strip with subtle cover accent on hover).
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
              className="min-h-[330px] sm:min-h-[350px] bg-[var(--surface-subtle)] border border-[var(--rule)] animate-pulse"
            />
          ))}
        </div>
      ) : paginated.length === 0 ? (
        <div className="py-20 text-center font-mono-tech text-xs text-[var(--ink-muted)]">
          No typefaces match your current filter.
        </div>
      ) : mode === 'cards' ? (
        /* MODE 1: Card View Grid (5 cols) */
        <div className="p-4 sm:p-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 bg-[var(--canvas-soft)]">
          {paginated.map((font, idx) => (
            <ProofCard
              key={String(font.id)}
              font={font}
              index={(safePage - 1) * perPage + idx}
              loaded={Boolean(readyMap[String(font.id)])}
              onTryFree={onTryFree}
            />
          ))}
        </div>
      ) : (
        /* MODE 2: List View with Full-Width Alphabet Strips + Subtle Cover Accent on Hover */
        <div className="divide-y divide-black/10 bg-[#f2f0ea] text-[#111110]">
          {paginated.map((font) => {
            const id = String(font.id);
            const slug = getFontSlug(font);
            const file = getPrimaryFontFile(font);
            const loaded = Boolean(readyMap[id]);
            const family = `sq-proof-${id}`;
            const stylesCount = Array.isArray(font.font_files) ? font.font_files.length : 1;
            const badge = getFontBadge(font);
            const coverUrl = resolvePreviewUrl(font.preview_images?.[0], font?.metadata?.preview_version);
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
                className="group relative px-5 sm:px-7 py-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4 hover:bg-[#0d0d0c] hover:text-[#f2f0ea] transition-colors duration-300 cursor-pointer overflow-hidden"
              >
                {/* Subtle ambient cover image accent on hover (dark scrim keeps alphabet strip 100% crisp) */}
                {coverUrl && (
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-0 opacity-0 group-hover:opacity-100 transition-opacity duration-500"
                  >
                    <img
                      src={coverUrl}
                      alt=""
                      loading="lazy"
                      className="w-full h-full object-cover scale-105 blur-[1.5px]"
                    />
                    <div className="absolute inset-0 bg-[#0d0d0c]/[0.78] bg-gradient-to-r from-[#0d0d0c]/92 via-[#0d0d0c]/72 to-[#0d0d0c]/90" />
                  </div>
                )}

                <div className="relative z-10 lg:w-[250px] shrink-0">
                  <div className="flex items-center gap-2">
                    <span className="text-base font-semibold tracking-tight">{font.name}</span>
                    {badge && (
                      <span className="font-mono-tech text-[10px] px-1.5 py-0.5 bg-[var(--accent)] text-white">
                        {badge}
                      </span>
                    )}
                  </div>
                  <div className="font-mono-tech text-[11px] text-[#57554f] group-hover:text-[#c8c5bc] mt-1">
                    {stylesCount} {stylesCount === 1 ? 'Style' : 'Styles'} · From ${font.price || 29}
                  </div>
                </div>

                {loaded ? (
                  <div
                    style={{
                      fontFamily: `'${family}', 'Plus Jakarta Sans', sans-serif`,
                    }}
                    className="relative z-10 flex-1 min-w-0 text-[1.65rem] sm:text-[2.05rem] leading-[1.52] py-2.5 whitespace-nowrap overflow-x-clip overflow-y-visible"
                  >
                    {displayStrip}
                  </div>
                ) : (
                  <div className="relative z-10 flex-1 min-w-0 py-3 flex items-center gap-3">
                    <div className="h-5 w-48 sm:w-80 bg-black/[0.08] group-hover:bg-white/15 animate-pulse" />
                    <span className="inline-flex items-center gap-1.5 font-mono-tech text-[10px] uppercase tracking-[0.18em] text-[#76736b] group-hover:text-white/60">
                      <span className="w-1.5 h-1.5 rounded-full bg-[var(--accent)] animate-ping" />
                      Loading
                    </span>
                  </div>
                )}

                <div className="relative z-10 flex items-center gap-2 shrink-0">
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
