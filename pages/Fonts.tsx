import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowUpRight, ChevronLeft, ChevronRight, Grid2x2, List, Search } from 'lucide-react';
import { supabase } from '../lib/supabase';
import { setCachedFonts, getFontSlug } from '../utils/fontCache';
import { TryFreeModal } from '../components/editorial/TryFreeModal';
import { SlotRollText } from '../components/editorial/SlotRollText';

const resolvePreviewUrl = (filename?: string) => {
  if (!filename) return null;
  if (filename.startsWith('http')) return filename;
  return `/api/images/${filename}`;
};

const getFontBadge = (font: any): string | null => {
  const explicit = font?.metadata?.badge;
  if (explicit && String(explicit).trim() && String(explicit).toUpperCase() !== 'NONE') {
    return String(explicit).trim().toUpperCase();
  }
  return null;
};

const badgeTone = (badge: string) => {
  switch (badge) {
    case 'NEW':
      return 'bg-[var(--accent)] text-[var(--on-accent)]';
    case 'HOT':
      return 'bg-[#FF5C00] text-black';
    case 'UPDATED':
    case 'UPDATE':
      return 'bg-amber-400 text-black';
    case 'LAYERED':
    case 'VARIABLE':
      return 'bg-[var(--ink)] text-[var(--canvas)]';
    default:
      return 'bg-[var(--surface-subtle)] text-[var(--ink)] border border-[var(--rule)]';
  }
};

/**
 * Fonts Catalog Page — Clean Foundry Proof Sheet (NO Live Tester; Live Tester lives on /font/:id)
 * Shows 4 rows (16 cards) per page before auto-pagination.
 */
const Fonts: React.FC = () => {
  const [fonts, setFonts] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [viewMode, setViewMode] = useState<'card' | 'list'>('card');
  const [search, setSearch] = useState('');
  const [activeTag, setActiveTag] = useState<string>('ALL');
  const [sortBy, setSortBy] = useState<'newest' | 'price_asc' | 'price_desc' | 'name'>('newest');
  const [page, setPage] = useState(1);
  const [tryFreeFont, setTryFreeFont] = useState<any | null>(null);

  const PER_PAGE = 16; // 4 rows x 4 columns

  useEffect(() => {
    const loadFonts = async () => {
      try {
        const { data } = await supabase.from('fonts').select('*').order('created_at', { ascending: false });
        if (data) {
          setFonts(data);
          setCachedFonts(data);
        }
      } catch (err) {
        console.error('Failed to load fonts:', err);
      } finally {
        setLoading(false);
      }
    };
    loadFonts();
  }, []);

  const allTags = useMemo(() => {
    const set = new Set<string>();
    fonts.forEach((f) => {
      if (Array.isArray(f.tags)) {
        f.tags.forEach((t: string) => {
          if (t && t.trim()) set.add(t.trim());
        });
      }
    });
    return ['ALL', ...Array.from(set).slice(0, 12)];
  }, [fonts]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = fonts.filter((f) => {
      const matchQuery =
        !q ||
        String(f.name || '').toLowerCase().includes(q) ||
        String(f.description || '').toLowerCase().includes(q) ||
        (Array.isArray(f.tags) && f.tags.some((t: string) => t.toLowerCase().includes(q)));
      const matchTag =
        activeTag === 'ALL' ||
        (Array.isArray(f.tags) && f.tags.some((t: string) => t.trim().toLowerCase() === activeTag.toLowerCase()));
      return matchQuery && matchTag;
    });

    if (sortBy === 'price_asc') return [...list].sort((a, b) => (Number(a.price) || 0) - (Number(b.price) || 0));
    if (sortBy === 'price_desc') return [...list].sort((a, b) => (Number(b.price) || 0) - (Number(a.price) || 0));
    if (sortBy === 'name') return [...list].sort((a, b) => String(a.name || '').localeCompare(String(b.name || '')));
    return list;
  }, [fonts, search, activeTag, sortBy]);

  useEffect(() => {
    setPage(1);
  }, [search, activeTag, sortBy]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PER_PAGE));
  const paginated = useMemo(() => {
    const start = (page - 1) * PER_PAGE;
    return filtered.slice(start, start + PER_PAGE);
  }, [filtered, page]);

  return (
    <div className="bg-[var(--canvas)] text-[var(--ink)] min-h-screen">
      {/* HEADER */}
      <section className="border-b border-[var(--rule)]">
        <div className="max-w-[1440px] mx-auto px-5 sm:px-8 lg:px-12 py-14 sm:py-20">
          <span className="font-mono-tech text-xs uppercase tracking-wider text-[var(--accent)] block mb-3">
            Foundry Catalog · {filtered.length} Typefaces
          </span>
          <h1 className="text-4xl sm:text-6xl font-medium tracking-[-0.035em] leading-[1.02]">
            All Commercial{' '}
            <span className="font-serif-display italic font-normal text-[var(--accent)]">Fonts</span>
          </h1>
          <p className="mt-4 text-sm sm:text-base text-[var(--ink-secondary)] max-w-2xl leading-relaxed">
            Explore our complete collection of display, editorial, layered, and variable families. Open any typeface to launch the full interactive TypeTester and single-screen license configurator.
          </p>

          {/* FILTER & TOOLBAR */}
          <div className="mt-10 flex flex-col lg:flex-row lg:items-center justify-between gap-4 pt-6 border-t border-[var(--rule)]">
            <div className="relative flex-1 max-w-md">
              <Search size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[var(--ink-muted)]" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search typefaces or styles..."
                className="w-full h-10 pl-10 pr-4 bg-[var(--surface)] border border-[var(--rule)] focus:border-[var(--accent)] text-xs font-mono-tech text-[var(--ink)] placeholder:text-[var(--ink-muted)] outline-none"
              />
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <select
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as any)}
                className="h-10 px-3 bg-[var(--surface)] border border-[var(--rule)] text-xs font-mono-tech uppercase text-[var(--ink)] outline-none cursor-pointer"
              >
                <option value="newest">Sort: Newest</option>
                <option value="name">Sort: A–Z</option>
                <option value="price_asc">Price: Low to High</option>
                <option value="price_desc">Price: High to Low</option>
              </select>

              <div className="inline-flex border border-[var(--rule)] bg-[var(--surface)] p-0.5">
                <button
                  type="button"
                  onClick={() => setViewMode('card')}
                  className={`h-9 px-3 font-mono-tech text-xs uppercase inline-flex items-center gap-1.5 cursor-pointer ${
                    viewMode === 'card' ? 'bg-[var(--ink)] text-[var(--canvas)]' : 'text-[var(--ink-secondary)]'
                  }`}
                >
                  <Grid2x2 size={13} /> Card
                </button>
                <button
                  type="button"
                  onClick={() => setViewMode('list')}
                  className={`h-9 px-3 font-mono-tech text-xs uppercase inline-flex items-center gap-1.5 cursor-pointer ${
                    viewMode === 'list' ? 'bg-[var(--ink)] text-[var(--canvas)]' : 'text-[var(--ink-secondary)]'
                  }`}
                >
                  <List size={13} /> List
                </button>
              </div>
            </div>
          </div>

          {/* TAG PILLS */}
          {allTags.length > 1 && (
            <div className="mt-4 flex flex-wrap gap-1.5">
              {allTags.map((tag) => (
                <button
                  key={tag}
                  type="button"
                  onClick={() => setActiveTag(tag)}
                  className={`px-3 py-1 font-mono-tech text-[10px] uppercase tracking-wider border transition-colors cursor-pointer ${
                    activeTag === tag
                      ? 'bg-[var(--accent)] text-[var(--on-accent)] border-[var(--accent)]'
                      : 'bg-[var(--surface)] text-[var(--ink-secondary)] border-[var(--rule)] hover:border-[var(--ink)] hover:text-[var(--ink)]'
                  }`}
                >
                  {tag}
                </button>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* CATALOG GRID / LIST */}
      <section className="max-w-[1440px] mx-auto px-5 sm:px-8 lg:px-12 py-12 sm:py-16">
        {loading ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {Array.from({ length: 8 }).map((_, i) => (
              <div key={i} className="aspect-[4/3] bg-[var(--surface)] border border-[var(--rule)] animate-pulse" />
            ))}
          </div>
        ) : paginated.length === 0 ? (
          <div className="p-16 border border-[var(--rule)] bg-[var(--surface)] text-center space-y-3">
            <p className="font-mono-tech text-xs uppercase text-[var(--ink-muted)]">No matching typefaces found.</p>
            <button
              type="button"
              onClick={() => {
                setSearch('');
                setActiveTag('ALL');
              }}
              className="px-4 py-2 bg-[var(--ink)] text-[var(--canvas)] font-mono-tech text-xs uppercase cursor-pointer"
            >
              Reset Filters
            </button>
          </div>
        ) : viewMode === 'card' ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {paginated.map((font) => {
              const imgUrl = resolvePreviewUrl(font.preview_images?.[0]);
              const slug = getFontSlug(font);
              const badge = getFontBadge(font);
              const styleCount = Array.isArray(font.font_files) ? font.font_files.length : 1;

              return (
                <div
                  key={font.id}
                  className="group border border-[var(--rule)] bg-[var(--surface)] hover:border-[var(--ink)] transition-colors flex flex-col justify-between overflow-hidden"
                >
                  <Link
                    to={`/font/${slug}`}
                    className="block relative aspect-[4/3] bg-[var(--surface-subtle)] overflow-hidden border-b border-[var(--rule)]"
                  >
                    {imgUrl ? (
                      <img
                        src={imgUrl}
                        alt={font.name}
                        loading="lazy"
                        className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
                      />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center font-medium text-2xl text-[var(--ink-muted)]">
                        {font.name}
                      </div>
                    )}
                    {badge && (
                      <span className={`absolute top-3 left-3 px-2 py-0.5 font-mono-tech text-[9px] font-semibold uppercase tracking-widest ${badgeTone(badge)}`}>
                        {badge}
                      </span>
                    )}
                  </Link>

                  <div className="p-5 flex flex-col justify-between flex-1 gap-4">
                    <div>
                      <div className="flex items-start justify-between gap-2">
                        <Link
                          to={`/font/${slug}`}
                          className="text-lg font-medium text-[var(--ink)] hover:text-[var(--accent)] transition-colors leading-snug"
                        >
                          {font.name}
                        </Link>
                        <span className="font-mono-tech text-xs text-[var(--ink-secondary)] shrink-0">
                          From ${font.price || 22}
                        </span>
                      </div>
                      <span className="font-mono-tech text-[10px] text-[var(--ink-muted)] uppercase block mt-1">
                        {styleCount} {styleCount === 1 ? 'Style' : 'Styles'}
                      </span>
                    </div>

                    <div className="flex items-center gap-2">
                      <Link
                        to={`/font/${slug}`}
                        className="group/btn flex-1 h-9 bg-[var(--ink)] text-[var(--canvas)] hover:bg-[var(--accent)] hover:text-[var(--on-accent)] font-mono-tech text-[10px] font-semibold uppercase tracking-wider inline-flex items-center justify-center gap-1 transition-colors"
                      >
                        <SlotRollText text="Explore" />
                        <ArrowUpRight size={12} />
                      </Link>
                      <button
                        type="button"
                        onClick={() => setTryFreeFont(font)}
                        className="h-9 px-3 border border-[var(--rule)] hover:border-[var(--ink)] font-mono-tech text-[10px] uppercase text-[var(--ink-secondary)] hover:text-[var(--ink)] transition-colors cursor-pointer"
                      >
                        Try Free
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          <div className="border border-[var(--rule)] bg-[var(--surface)] divide-y divide-[var(--rule)]">
            {paginated.map((font) => {
              const slug = getFontSlug(font);
              const badge = getFontBadge(font);
              const styleCount = Array.isArray(font.font_files) ? font.font_files.length : 1;

              return (
                <div
                  key={font.id}
                  className="group px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4 hover:bg-[var(--surface-subtle)] transition-colors"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <Link
                      to={`/font/${slug}`}
                      className="text-xl sm:text-2xl font-medium tracking-tight text-[var(--ink)] hover:text-[var(--accent)] transition-colors truncate"
                    >
                      {font.name}
                    </Link>
                    {badge && (
                      <span className={`px-2 py-0.5 font-mono-tech text-[9px] font-semibold uppercase tracking-widest shrink-0 ${badgeTone(badge)}`}>
                        {badge}
                      </span>
                    )}
                  </div>

                  <div className="flex items-center gap-4 shrink-0">
                    <span className="font-mono-tech text-xs text-[var(--ink-muted)]">
                      {styleCount} {styleCount === 1 ? 'Style' : 'Styles'}
                    </span>
                    <span className="font-mono-tech text-xs text-[var(--ink)] font-medium">
                      From ${font.price || 22}
                    </span>
                    <button
                      type="button"
                      onClick={() => setTryFreeFont(font)}
                      className="h-9 px-3 border border-[var(--rule)] hover:border-[var(--ink)] font-mono-tech text-[10px] uppercase tracking-wider text-[var(--ink-secondary)] hover:text-[var(--ink)] cursor-pointer"
                    >
                      Try Free
                    </button>
                    <Link
                      to={`/font/${slug}`}
                      className="group/btn h-9 px-4 bg-[var(--ink)] text-[var(--canvas)] hover:bg-[var(--accent)] hover:text-[var(--on-accent)] font-mono-tech text-[10px] font-semibold uppercase tracking-wider inline-flex items-center gap-1 transition-colors"
                    >
                      <SlotRollText text="Explore" />
                      <ArrowUpRight size={12} />
                    </Link>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* AUTO-PAGINATION (ONLY WHEN > 16 FONTS / 4 ROWS) */}
        {filtered.length > PER_PAGE && (
          <div className="mt-10 flex flex-wrap items-center justify-between gap-4 pt-6 border-t border-[var(--rule)]">
            <span className="font-mono-tech text-xs text-[var(--ink-muted)]">
              Showing {(page - 1) * PER_PAGE + 1}–{Math.min(page * PER_PAGE, filtered.length)} of {filtered.length} typefaces
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={page === 1}
                onClick={() => {
                  setPage((p) => Math.max(1, p - 1));
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                }}
                className="h-9 px-3 border border-[var(--rule)] bg-[var(--surface)] hover:border-[var(--ink)] disabled:opacity-30 inline-flex items-center gap-1 font-mono-tech text-xs cursor-pointer"
              >
                <ChevronLeft size={14} /> Prev
              </button>
              <span className="font-mono-tech text-xs px-2 text-[var(--ink-secondary)]">
                {page} / {totalPages}
              </span>
              <button
                type="button"
                disabled={page === totalPages}
                onClick={() => {
                  setPage((p) => Math.min(totalPages, p + 1));
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                }}
                className="h-9 px-3 border border-[var(--rule)] bg-[var(--surface)] hover:border-[var(--ink)] disabled:opacity-30 inline-flex items-center gap-1 font-mono-tech text-xs cursor-pointer"
              >
                Next <ChevronRight size={14} />
              </button>
            </div>
          </div>
        )}
      </section>

      <TryFreeModal font={tryFreeFont} onClose={() => setTryFreeFont(null)} />
    </div>
  );
};

export default Fonts;
