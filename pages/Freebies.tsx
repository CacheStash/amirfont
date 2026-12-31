import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { ArrowUpRight, Download, Search, X } from 'lucide-react';
import { supabase } from '../lib/supabase';
import { getFontSlug, setCachedFonts } from '../utils/fontCache';
import { applySeoMeta } from '../utils/seo';
import {
  appendMetricProjectionParam,
  loadProtectedFontFace,
  projectDisplayText,
} from '../utils/secureFontLoader';
import { TryFreeModal } from '../components/editorial/TryFreeModal';

const DEFAULT_PANGRAM = 'Sphinx of black quartz, judge my vow.';

const QUICK_TAGS = [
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
  const familyName = useMemo(() => `sq-free-${font?.id || getFontSlug(font)}`.replace(/[^a-z0-9_-]/gi, '_'), [font]);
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
  const renderedText = isProjected && ready ? projectDisplayText(activeText, primaryFile || undefined) : activeText;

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

const Freebies: React.FC = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const [fonts, setFonts] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState(() => searchParams.get('q') || '');
  const [activeTag, setActiveTag] = useState(() => searchParams.get('tag') || 'ALL');
  const [sampleText, setSampleText] = useState(DEFAULT_PANGRAM);
  const [tryFreeFont, setTryFreeFont] = useState<any | null>(null);

  const filterSlugs = useMemo(() => {
    const raw = searchParams.get('fonts') || '';
    return raw
      .split(',')
      .map((s) => s.trim().toLowerCase())
      .filter(Boolean);
  }, [searchParams]);

  useEffect(() => {
    const hasFilter = filterSlugs.length > 0;
    applySeoMeta({
      title: hasFilter
        ? `Curated Free* Trial Fonts (${filterSlugs.length} Selected) | Subqi Studio`
        : 'Freebies — Free* Trial Display Font Downloads | Subqi Studio',
      description:
        'Download free* personal-use trial fonts from Subqi Studio. Preview a single-line pangram live, unlock the trial ZIP via email, or view the full commercial font page. *Personal use only, limited glyph set.',
      canonical: '/freebies',
      keywords:
        'free trial fonts, freebies fonts, personal use fonts, horror free trial font, vintage free trial font, layered font trial, subqi studio freebies',
      jsonLd: {
        '@context': 'https://schema.org',
        '@type': 'CollectionPage',
        name: 'Subqi Studio Freebies — Free* Trial Fonts',
        url: 'https://subqi.com/freebies',
        description:
          'Direct free* personal-use trial downloads for Subqi Studio display typefaces with limited glyph sets.',
      },
    });
  }, [filterSlugs]);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const { data } = await supabase
          .from('fonts')
          .select('*')
          .order('display_order', { ascending: true })
          .order('created_at', { ascending: false });
        if (active && data) {
          const pub = data.filter((f: any) => !f?.metadata?.is_draft);
          setFonts(pub);
          setCachedFonts(pub);
        }
      } catch (err) {
        console.error('Failed to load freebies catalog:', err);
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  const filteredFonts = useMemo(() => {
    const q = search.trim().toLowerCase();
    const tagLower = activeTag.trim().toLowerCase();

    return fonts.filter((f) => {
      const slug = getFontSlug(f);
      if (filterSlugs.length > 0 && !filterSlugs.includes(slug)) {
        return false;
      }

      if (tagLower && tagLower !== 'all') {
        const tagsArr = Array.isArray(f.tags) ? f.tags.map((t: string) => String(t).toLowerCase()) : [];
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

  const clearCuratedFilter = () => {
    const next = new URLSearchParams(searchParams);
    next.delete('fonts');
    next.delete('tag');
    next.delete('q');
    setSearchParams(next, { replace: true });
    setActiveTag('ALL');
    setSearch('');
  };

  return (
    <div className="bg-transparent text-[var(--ink)] min-h-screen relative">
      {/* HEADER */}
      <section className="border-b border-[var(--rule)]">
        <div className="w-full max-w-[1680px] mx-auto px-5 sm:px-8 lg:px-12 py-14 sm:py-20">
          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6">
            <div className="max-w-3xl">
              <span className="font-mono-tech text-xs uppercase tracking-wider text-[var(--accent)] block mb-3">
                FREE* PERSONAL-USE TRIALS
              </span>
              <h1 className="text-4xl sm:text-6xl font-medium tracking-[-0.03em] leading-[1.02]">
                Freebies &amp;{' '}
                <span className="font-serif-display italic font-normal text-[var(--accent)]">
                  Free* Trials.
                </span>
              </h1>
              <p className="mt-4 text-sm sm:text-base text-[var(--ink-secondary)] leading-relaxed max-w-2xl">
                Every typeface in Subqi Studio includes a free* trial version. Test any font below with a quick single-line pangram, grab the trial ZIP directly via our subscribe gate, or open the full font page when you are ready for a commercial license.
              </p>
            </div>

            <Link
              to="/blog"
              className="shrink-0 h-11 px-5 border border-[var(--rule)] bg-[var(--surface-opaque)] hover:border-[var(--accent)] inline-flex items-center gap-2 font-mono-tech text-xs uppercase tracking-wider transition-colors"
            >
              <span>Read Font Guides</span>
              <ArrowUpRight size={14} />
            </Link>
          </div>

          {/* CLEAR *PERSONAL USE DISCLAIMER */}
          <div className="mt-7 border border-[var(--rule)] bg-[var(--surface-opaque)] px-5 py-3.5 text-xs font-mono-tech text-[var(--ink-secondary)] leading-relaxed">
            <strong className="text-[var(--ink)] uppercase tracking-wider mr-2">*Terms:</strong>
            Free trial files are for <strong className="text-[var(--ink)]">personal use only</strong> and include a <strong className="text-[var(--ink)]">limited glyph set</strong> (demo version). Full glyphs, alternates, swashes, ornaments, and commercial licenses are available on each font&apos;s full detail page.
          </div>

          {/* CURATED FILTER BANNER (e.g. linked from /blog/:slug) */}
          {filterSlugs.length > 0 && (
            <div className="mt-4 border border-[var(--accent)] bg-[var(--surface-opaque)] px-5 py-3 flex flex-wrap items-center justify-between gap-3">
              <p className="font-mono-tech text-xs text-[var(--ink)]">
                Showing curated selection of <strong>{filteredFonts.length}</strong> free* trial font{filteredFonts.length === 1 ? '' : 's'} linked from our guide.
              </p>
              <button
                type="button"
                onClick={clearCuratedFilter}
                className="inline-flex items-center gap-1.5 font-mono-tech text-[11px] uppercase tracking-wider text-[var(--accent)] hover:underline cursor-pointer"
              >
                <X size={13} />
                <span>Show All Free* Trials</span>
              </button>
            </div>
          )}

          {/* CONTROLS: Search + Global Single-Line Preview Input */}
          <div className="mt-7 grid grid-cols-1 lg:grid-cols-12 gap-3">
            <div className="lg:col-span-5 relative">
              <Search size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[var(--ink-muted)]" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search free* trial fonts by name or style..."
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
            <div className="mt-5 flex flex-wrap gap-2">
              {QUICK_TAGS.map((tag) => {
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
          )}
        </div>
      </section>

      {/* FREEBIES GRID */}
      <section className="w-full max-w-[1680px] mx-auto px-5 sm:px-8 lg:px-12 py-12 sm:py-16">
        {loading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6">
            {Array.from({ length: 6 }).map((_, i) => (
              <div key={i} className="border border-[var(--rule)] bg-[var(--surface-opaque)] h-[380px] animate-pulse" />
            ))}
          </div>
        ) : filteredFonts.length === 0 ? (
          <div className="border border-[var(--rule)] bg-[var(--surface-opaque)] p-12 text-center space-y-4">
            <p className="font-mono-tech text-xs uppercase tracking-wider text-[var(--ink-muted)]">
              No free* trial fonts match your current filter.
            </p>
            <button
              type="button"
              onClick={clearCuratedFilter}
              className="h-10 px-5 bg-[var(--accent)] text-[var(--on-accent)] font-mono-tech text-xs font-semibold uppercase tracking-wider cursor-pointer"
            >
              Show All Free* Trials
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6">
            {filteredFonts.map((font) => {
              const slug = getFontSlug(font);
              const imgUrl = resolvePreviewUrl(font?.preview_images?.[0]);
              const tags = Array.isArray(font?.tags) ? font.tags.slice(0, 3) : [];

              return (
                <article
                  key={font.id || slug}
                  className="group border border-[var(--rule)] bg-[var(--surface-opaque)] hover:border-[var(--accent)] transition-colors flex flex-col overflow-hidden"
                >
                  {/* Default Thumbnail */}
                  <div className="aspect-[16/10] bg-[var(--canvas)] border-b border-[var(--rule)] overflow-hidden relative">
                    {imgUrl ? (
                      <img
                        src={imgUrl}
                        alt={`${font.name} — free* personal trial preview`}
                        loading="lazy"
                        className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-[1.03]"
                      />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center p-6 font-mono-tech text-xs text-[var(--ink-muted)] uppercase">
                        {font.name}
                      </div>
                    )}
                    <span className="absolute top-3 left-3 px-2.5 py-1 bg-black/65 backdrop-blur-md border border-white/20 font-mono-tech text-[10px] uppercase tracking-wider text-white">
                      Trial · Personal*
                    </span>
                  </div>

                  {/* Body */}
                  <div className="p-5 flex flex-col gap-4 flex-1">
                    <div>
                      <div className="flex items-start justify-between gap-2">
                        <h2 className="text-lg font-medium tracking-[-0.02em] uppercase">
                          {font.name}
                        </h2>
                        <span className="font-mono-tech text-[10px] uppercase tracking-wider text-[var(--ink-muted)] shrink-0 mt-1">
                          Limited Glyphs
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

                    {/* Actions: Direct Trial Modal + Full Font Detail Link */}
                    <div className="mt-auto grid grid-cols-2 gap-2.5 pt-1">
                      <button
                        type="button"
                        onClick={() => setTryFreeFont(font)}
                        className="h-10 px-3 bg-[var(--accent)] text-[var(--on-accent)] hover:opacity-90 font-mono-tech text-[11px] font-semibold uppercase tracking-wider inline-flex items-center justify-center gap-1.5 cursor-pointer transition-opacity"
                      >
                        <Download size={13} />
                        <span>Download*</span>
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
      </section>

      {/* Reuse existing TryFreeModal to preserve ALL subscribe rules & trial ZIP security */}
      <TryFreeModal font={tryFreeFont} onClose={() => setTryFreeFont(null)} />
    </div>
  );
};

export default Freebies;
