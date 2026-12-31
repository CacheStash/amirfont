import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowUpRight, ChevronLeft, ChevronRight, Download, Search, X } from 'lucide-react';
import { getFontSlug } from '../../utils/fontCache';
import {
  appendMetricProjectionParam,
  loadProtectedFontFace,
  projectDisplayText,
} from '../../utils/secureFontLoader';

export const DEFAULT_PANGRAM = 'Sphinx of black quartz, judge my vow.';

export const QUICK_STYLE_TAGS = [
  'ALL',
  'Horror',
  'Vintage',
  'Blackletter',
  'Variable',
  'Script',
  'Brush',
  'Serif',
  'Sans',
  'Duo',
];

const resolvePreviewUrl = (filename?: string | null): string | null => {
  if (!filename) return null;
  if (filename.startsWith('http')) return filename;
  return `/api/images/${filename}`;
};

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

/**
 * Lightweight single-line protected pangram tester (NO alternates pop-out, NO heavy controls).
 * Lazy-loads the font face via IntersectionObserver and preserves Subqi Shield v1 projection.
 */
const SingleLinePangram: React.FC<{ font: any; globalText: string }> = ({ font, globalText }) => {
  const hostRef = useRef<HTMLDivElement | null>(null);
  const [inView, setInView] = useState(false);
  const [ready, setReady] = useState(false);
  const [localText, setLocalText] = useState<string | null>(null);

  const primaryFile = useMemo(() => getPrimaryFontFile(font), [font]);
  const familyName = useMemo(
    () => `sq-prev-${font?.id || getFontSlug(font)}`.replace(/[^a-z0-9_-]/gi, '_'),
    [font]
  );
  const version = useMemo(
    () => new Date(font?.updated_at || font?.created_at || 0).getTime() || 1,
    [font?.updated_at, font?.created_at]
  );
  const { fontUrl, isProjected } = useMemo(() => {
    if (!primaryFile) return { fontUrl: '', isProjected: false };
    const baseUrl =
      primaryFile.startsWith('http') || primaryFile.startsWith('/')
        ? primaryFile
        : `/api/fonts/${primaryFile}?v=s4_${version}`;
    const projected = appendMetricProjectionParam(baseUrl, primaryFile);
    return { fontUrl: projected, isProjected: projected !== baseUrl };
  }, [primaryFile, version]);

  const activeText = (localText !== null ? localText : globalText) || DEFAULT_PANGRAM;
  const renderedText =
    isProjected && ready ? projectDisplayText(activeText, primaryFile || undefined) : activeText;

  useEffect(() => {
    const el = hostRef.current;
    if (!el || inView) return;
    const io = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          setInView(true);
          io.disconnect();
        }
      },
      { rootMargin: '160px' }
    );
    io.observe(el);
    return () => io.disconnect();
  }, [inView]);

  useEffect(() => {
    if (!inView || !fontUrl) return;
    let cancelled = false;

    loadProtectedFontFace(familyName, fontUrl)
      .then(() => {
        if (!cancelled) setReady(true);
      })
      .catch(() => {
        if (!cancelled) setReady(false);
      });

    return () => {
      cancelled = true;
    };
  }, [inView, fontUrl, familyName]);

  return (
    <div
      ref={hostRef}
      className="relative h-14 px-3.5 border border-[var(--rule)] bg-[var(--canvas)] flex items-center overflow-hidden focus-within:border-[var(--accent)] transition-colors"
      title="Type to preview a single line in this typeface"
    >
      <span
        aria-hidden="true"
        style={{ fontFamily: ready ? `"${familyName}", sans-serif` : 'inherit' }}
        className={`block w-full truncate whitespace-nowrap text-2xl leading-[1.35] select-none pointer-events-none transition-opacity duration-200 ${
          ready ? 'text-[var(--ink)] opacity-100' : 'text-[var(--ink-muted)] opacity-60'
        }`}
      >
        {renderedText}
      </span>
      <input
        type="text"
        aria-label={`Preview text in ${font.name}`}
        value={localText !== null ? localText : globalText}
        onChange={(e) => setLocalText(e.target.value)}
        placeholder={DEFAULT_PANGRAM}
        spellCheck={false}
        autoComplete="off"
        className="absolute inset-0 w-full h-full px-3.5 bg-transparent text-transparent caret-[var(--accent)] focus:outline-none text-2xl"
      />
    </div>
  );
};

interface FontPreviewBrowserProps {
  fonts: any[];
  loading?: boolean;
  onTryFree: (font: any) => void;
  perPage?: number;
  searchPlaceholder?: string;
  badgeLabel?: string;
  metaLabel?: 'limited_glyphs' | 'price';
  primaryActionLabel?: string;
  filterSlugs?: string[];
  onClearCuratedFilter?: () => void;
  initialSearch?: string;
  initialTag?: string;
}

export const FontPreviewBrowser: React.FC<FontPreviewBrowserProps> = ({
  fonts,
  loading = false,
  onTryFree,
  perPage = 9,
  searchPlaceholder = 'Search fonts by name, style, or tag...',
  badgeLabel = 'Trial · Personal*',
  metaLabel = 'price',
  primaryActionLabel = 'Try Free*',
  filterSlugs = [],
  onClearCuratedFilter,
  initialSearch = '',
  initialTag = 'ALL',
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [search, setSearch] = useState(initialSearch);
  const [activeTag, setActiveTag] = useState(initialTag);
  const [sampleText, setSampleText] = useState(DEFAULT_PANGRAM);
  const [page, setPage] = useState(1);

  const filteredFonts = useMemo(() => {
    const q = search.trim().toLowerCase();
    const tagLower = activeTag.trim().toLowerCase();

    return fonts.filter((f) => {
      const slug = getFontSlug(f);
      if (filterSlugs.length > 0 && !filterSlugs.includes(slug)) {
        return false;
      }

      if (tagLower && tagLower !== 'all') {
        const tagsArr = Array.isArray(f.tags)
          ? f.tags.map((t: string) => String(t).toLowerCase())
          : [];
        const hay = `${f.name || ''} ${f.description || ''} ${tagsArr.join(' ')}`.toLowerCase();
        if (!hay.includes(tagLower)) return false;
      }

      if (q) {
        const tagsText = Array.isArray(f.tags) ? f.tags.join(' ') : '';
        const hay = `${f.name || ''} ${f.description || ''} ${tagsText}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }

      return true;
    });
  }, [fonts, filterSlugs, activeTag, search]);

  const totalPages = Math.max(1, Math.ceil(filteredFonts.length / perPage));
  const safePage = Math.min(page, totalPages);

  useEffect(() => {
    setPage(1);
  }, [search, activeTag, filterSlugs.join(',')]);

  const paginatedFonts = useMemo(() => {
    const start = (safePage - 1) * perPage;
    return filteredFonts.slice(start, start + perPage);
  }, [filteredFonts, safePage, perPage]);

  const goToPage = (nextPage: number) => {
    const clamped = Math.max(1, Math.min(totalPages, nextPage));
    setPage(clamped);
    if (containerRef.current) {
      const top = containerRef.current.getBoundingClientRect().top + window.scrollY - 96;
      window.scrollTo({ top: Math.max(0, top), behavior: 'smooth' });
    }
  };

  const resetFilters = () => {
    setSearch('');
    setActiveTag('ALL');
    setPage(1);
    onClearCuratedFilter?.();
  };

  const startIdx = filteredFonts.length === 0 ? 0 : (safePage - 1) * perPage + 1;
  const endIdx = Math.min(filteredFonts.length, safePage * perPage);

  return (
    <div ref={containerRef} className="space-y-6">
      {/* CURATED FILTER BANNER */}
      {filterSlugs.length > 0 && (
        <div className="border border-[var(--accent)] bg-[var(--surface-opaque)] px-5 py-3 flex flex-wrap items-center justify-between gap-3">
          <p className="font-mono-tech text-xs text-[var(--ink)]">
            Showing curated selection of <strong>{filteredFonts.length}</strong> font
            {filteredFonts.length === 1 ? '' : 's'} linked from our guide.
          </p>
          <button
            type="button"
            onClick={resetFilters}
            className="inline-flex items-center gap-1.5 font-mono-tech text-[11px] uppercase tracking-wider text-[var(--accent)] hover:underline cursor-pointer"
          >
            <X size={13} />
            <span>Show All Fonts</span>
          </button>
        </div>
      )}

      {/* SEARCH + GLOBAL SINGLE-LINE PREVIEW INPUT */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-3">
        <div className="lg:col-span-5 relative">
          <Search
            size={15}
            className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[var(--ink-muted)]"
          />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={searchPlaceholder}
            className="w-full h-11 pl-10 pr-4 border border-[var(--rule)] bg-[var(--surface-opaque)] text-sm text-[var(--ink)] placeholder:text-[var(--ink-muted)] focus:outline-none focus:border-[var(--accent)] transition-colors"
          />
        </div>

        <div className="lg:col-span-7">
          <input
            type="text"
            value={sampleText}
            onChange={(e) => setSampleText(e.target.value)}
            placeholder="Type one line to preview across all cards..."
            aria-label="Global single-line preview text"
            className="w-full h-11 px-4 border border-[var(--rule)] bg-[var(--surface-opaque)] text-sm text-[var(--ink)] placeholder:text-[var(--ink-muted)] focus:outline-none focus:border-[var(--accent)] transition-colors"
          />
        </div>
      </div>

      {/* QUICK STYLE TAGS */}
      {filterSlugs.length === 0 && (
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex flex-wrap gap-2">
            {QUICK_STYLE_TAGS.map((tag) => {
              const isActive = activeTag.toLowerCase() === tag.toLowerCase();
              return (
                <button
                  key={tag}
                  type="button"
                  onClick={() => setActiveTag(tag)}
                  className={`px-3 py-1.5 border text-[11px] font-mono-tech uppercase tracking-wider transition-colors cursor-pointer ${
                    isActive
                      ? 'border-[var(--accent)] bg-[var(--accent)] text-[var(--on-accent)]'
                      : 'border-[var(--rule)] bg-[var(--surface-opaque)] text-[var(--ink-secondary)] hover:border-[var(--ink)] hover:text-[var(--ink)]'
                  }`}
                >
                  {tag}
                </button>
              );
            })}
          </div>

          {!loading && filteredFonts.length > 0 && (
            <span className="font-mono-tech text-[11px] uppercase tracking-wider text-[var(--ink-muted)] shrink-0">
              Showing {startIdx}–{endIdx} of {filteredFonts.length}
            </span>
          )}
        </div>
      )}

      {/* GRID (Single Preview Mode — 9 per page, 3 columns on xl) */}
      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6">
          {Array.from({ length: Math.min(perPage, 9) }).map((_, i) => (
            <div
              key={i}
              className="border border-[var(--rule)] bg-[var(--surface-opaque)] h-[380px] animate-pulse"
            />
          ))}
        </div>
      ) : paginatedFonts.length === 0 ? (
        <div className="border border-[var(--rule)] bg-[var(--surface-opaque)] p-12 text-center space-y-4">
          <p className="font-mono-tech text-xs uppercase tracking-wider text-[var(--ink-muted)]">
            No typefaces match your current filter.
          </p>
          <button
            type="button"
            onClick={resetFilters}
            className="h-10 px-5 bg-[var(--accent)] text-[var(--on-accent)] font-mono-tech text-xs font-semibold uppercase tracking-wider cursor-pointer"
          >
            Show All Fonts
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6">
          {paginatedFonts.map((font) => {
            const slug = getFontSlug(font);
            const imgUrl = resolvePreviewUrl(font?.preview_images?.[0]);
            const tags = Array.isArray(font?.tags) ? font.tags.slice(0, 3) : [];
            const cardBadge =
              metaLabel === 'limited_glyphs'
                ? badgeLabel
                : font?.metadata?.badge && String(font.metadata.badge).toUpperCase() !== 'NONE'
                  ? String(font.metadata.badge).trim()
                  : null;

            return (
              <article
                key={font.id || slug}
                className="group border border-[var(--rule)] bg-[var(--surface-opaque)] hover:border-[var(--accent)] transition-colors flex flex-col overflow-hidden"
              >
                {/* Default Thumbnail */}
                <Link
                  to={`/font/${slug}`}
                  className="aspect-[16/10] bg-[var(--canvas)] border-b border-[var(--rule)] overflow-hidden relative block"
                >
                  {imgUrl ? (
                    <img
                      src={imgUrl}
                      alt={`${font.name} display font preview`}
                      loading="lazy"
                      className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-[1.03]"
                    />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center p-6 font-mono-tech text-xs text-[var(--ink-muted)] uppercase">
                      {font.name}
                    </div>
                  )}
                  {cardBadge && (
                    <span className="absolute top-3 left-3 px-2.5 py-1 bg-black/65 backdrop-blur-md border border-white/20 font-mono-tech text-[10px] uppercase tracking-wider text-white">
                      {cardBadge}
                    </span>
                  )}
                </Link>

                {/* Body */}
                <div className="p-5 flex flex-col gap-4 flex-1">
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <h3 className="text-lg font-medium tracking-[-0.02em] uppercase">
                        <Link
                          to={`/font/${slug}`}
                          className="hover:text-[var(--accent)] transition-colors"
                        >
                          {font.name}
                        </Link>
                      </h3>
                      <span className="font-mono-tech text-[10px] uppercase tracking-wider text-[var(--ink-muted)] shrink-0 mt-1">
                        {metaLabel === 'limited_glyphs'
                          ? 'Limited Glyphs'
                          : font.price
                            ? `From $${font.price}`
                            : 'Commercial'}
                      </span>
                    </div>

                    {tags.length > 0 && (
                      <div className="mt-2 flex flex-wrap gap-1.5">
                        {tags.map((t: string) => (
                          <span
                            key={t}
                            className="px-2 py-0.5 border border-[var(--rule)] font-mono-tech text-[10px] uppercase tracking-wider text-[var(--ink-muted)]"
                          >
                            {t}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* Single-Line Pangram Tester */}
                  <SingleLinePangram font={font} globalText={sampleText} />

                  {/* Actions */}
                  <div className="mt-auto grid grid-cols-2 gap-2.5 pt-1">
                    <button
                      type="button"
                      onClick={() => onTryFree(font)}
                      className="h-10 px-3 bg-[var(--accent)] text-[var(--on-accent)] hover:opacity-90 font-mono-tech text-[11px] font-semibold uppercase tracking-wider inline-flex items-center justify-center gap-1.5 cursor-pointer transition-opacity"
                    >
                      <Download size={13} />
                      <span>{primaryActionLabel}</span>
                    </button>

                    <Link
                      to={`/font/${slug}`}
                      className="h-10 px-3 border border-[var(--rule)] hover:border-[var(--ink)] font-mono-tech text-[11px] uppercase tracking-wider inline-flex items-center justify-center gap-1.5 transition-colors"
                    >
                      <span>Full Details</span>
                      <ArrowUpRight size={13} />
                    </Link>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* PAGINATION BAR */}
      {!loading && totalPages > 1 && (
        <div className="pt-4 border-t border-[var(--rule)] flex flex-col sm:flex-row items-center justify-between gap-4">
          <span className="font-mono-tech text-[11px] uppercase tracking-wider text-[var(--ink-muted)]">
            Page {safePage} of {totalPages} · {filteredFonts.length} Typefaces
          </span>

          <div className="flex flex-wrap items-center justify-center gap-1.5">
            <button
              type="button"
              onClick={() => goToPage(safePage - 1)}
              disabled={safePage <= 1}
              aria-label="Previous page"
              className="h-9 px-3 border border-[var(--rule)] bg-[var(--surface-opaque)] text-xs font-mono-tech uppercase tracking-wider inline-flex items-center gap-1 hover:border-[var(--ink)] disabled:opacity-35 disabled:cursor-not-allowed cursor-pointer transition-colors"
            >
              <ChevronLeft size={14} />
              <span>Prev</span>
            </button>

            {Array.from({ length: totalPages }).map((_, idx) => {
              const pNum = idx + 1;
              const isCurrent = pNum === safePage;
              return (
                <button
                  key={pNum}
                  type="button"
                  onClick={() => goToPage(pNum)}
                  aria-current={isCurrent ? 'page' : undefined}
                  className={`h-9 min-w-[36px] px-2.5 border text-xs font-mono-tech cursor-pointer transition-colors ${
                    isCurrent
                      ? 'border-[var(--accent)] bg-[var(--accent)] text-[var(--on-accent)] font-semibold'
                      : 'border-[var(--rule)] bg-[var(--surface-opaque)] text-[var(--ink-secondary)] hover:border-[var(--ink)] hover:text-[var(--ink)]'
                  }`}
                >
                  {pNum}
                </button>
              );
            })}

            <button
              type="button"
              onClick={() => goToPage(safePage + 1)}
              disabled={safePage >= totalPages}
              aria-label="Next page"
              className="h-9 px-3 border border-[var(--rule)] bg-[var(--surface-opaque)] text-xs font-mono-tech uppercase tracking-wider inline-flex items-center gap-1 hover:border-[var(--ink)] disabled:opacity-35 disabled:cursor-not-allowed cursor-pointer transition-colors"
            >
              <span>Next</span>
              <ChevronRight size={14} />
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
