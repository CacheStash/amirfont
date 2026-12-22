import React, { useEffect, useMemo, useState } from 'react';
import { Search } from 'lucide-react';
import { supabase } from '../lib/supabase';
import { setCachedFonts } from '../utils/fontCache';
import { FoundryProofSheet } from '../components/editorial/FoundryProofSheet';
import { TryFreeModal } from '../components/editorial/TryFreeModal';

/**
 * Fonts Catalog Page — Clean Foundry Proof Sheet (NO Live Tester; Live Tester lives on /font/:slug)
 * Shows 4 rows (20 cards in 5-col grid) per page before auto-pagination.
 */
const Fonts: React.FC = () => {
  const [fonts, setFonts] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [activeTag, setActiveTag] = useState<string>('ALL');
  const [sortBy, setSortBy] = useState<'newest' | 'price_asc' | 'price_desc' | 'name'>('newest');
  const [tryFreeFont, setTryFreeFont] = useState<any | null>(null);

  useEffect(() => {
    const loadFonts = async () => {
      try {
        const { data } = await supabase
          .from('fonts')
          .select('*')
          .order('display_order', { ascending: true })
          .order('created_at', { ascending: false });
        if (data) {
          const publicFonts = data.filter((f: any) => !f.metadata?.is_draft);
          setFonts(publicFonts);
          setCachedFonts(publicFonts);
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
        (Array.isArray(f.tags) &&
          f.tags.some((t: string) => t.trim().toLowerCase() === activeTag.toLowerCase()));
      return matchQuery && matchTag;
    });

    if (sortBy === 'price_asc')
      return [...list].sort((a, b) => (Number(a.price) || 0) - (Number(b.price) || 0));
    if (sortBy === 'price_desc')
      return [...list].sort((a, b) => (Number(b.price) || 0) - (Number(a.price) || 0));
    if (sortBy === 'name')
      return [...list].sort((a, b) => String(a.name || '').localeCompare(String(b.name || '')));
    return list;
  }, [fonts, search, activeTag, sortBy]);

  return (
    <div className="bg-transparent text-[var(--ink)] min-h-screen relative">
      {/* HEADER */}
      <section className="border-b border-[var(--rule)]">
        <div className="w-full max-w-[1680px] mx-auto px-5 sm:px-8 lg:px-12 py-14 sm:py-20">
          <span className="font-mono-tech text-xs uppercase tracking-wider text-[var(--accent)] block mb-3">
            SUBQI STUDIO CATALOG
          </span>
          <h1 className="text-4xl sm:text-6xl font-medium tracking-[-0.03em] leading-[1.02]">
            All Commercial{' '}
            <span className="font-serif-display italic font-normal text-[var(--accent)]">
              Typefaces.
            </span>
          </h1>
          <p className="mt-4 max-w-2xl text-sm sm:text-base text-[var(--ink-secondary)] leading-relaxed">
            Hover any font card to preview sample text in the actual typeface, or open any font page to type your own text, test alternates and layers, and pick a commercial license.
          </p>

          {/* Search, Tag Filter & Sort Toolbar */}
          <div className="mt-8 flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-4">
            <div className="relative flex-1 max-w-md">
              <Search
                size={15}
                className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[var(--ink-muted)]"
              />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search typefaces, styles, or tags..."
                className="w-full h-11 pl-10 pr-4 border border-[var(--rule)] bg-[var(--surface-opaque)] backdrop-blur-sm text-sm text-[var(--ink)] placeholder:text-[var(--ink-muted)] focus:outline-none focus:border-[var(--accent)] transition-colors"
              />
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <select
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as any)}
                aria-label="Sort typefaces"
                className="h-11 px-3.5 border border-[var(--rule)] bg-[var(--surface-opaque)] text-xs font-mono-tech text-[var(--ink)] focus:outline-none focus:border-[var(--accent)] cursor-pointer"
              >
                <option value="newest">Sort: Newest</option>
                <option value="name">Sort: A → Z</option>
                <option value="price_asc">Price: Low → High</option>
                <option value="price_desc">Price: High → Low</option>
              </select>
            </div>
          </div>

          {/* Tag Filter Strip */}
          {allTags.length > 1 && (
            <div className="mt-5 flex flex-wrap gap-1.5">
              {allTags.map((tag) => {
                const active = activeTag === tag;
                return (
                  <button
                    key={tag}
                    type="button"
                    onClick={() => setActiveTag(tag)}
                    className={`px-3 py-1.5 border font-mono-tech text-[10px] uppercase tracking-wider transition-colors cursor-pointer ${
                      active
                        ? 'border-[var(--accent)] bg-[var(--accent)] text-[var(--on-accent)] font-medium'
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

      {/* PROOF SHEET (4 rows x 5 cols = 20 cards per page + auto-pagination) */}
      <section className="w-full max-w-[1680px] mx-auto px-5 sm:px-8 lg:px-12 py-12 sm:py-16">
        <FoundryProofSheet
          fonts={filtered}
          perPage={20}
          loading={loading}
          onTryFree={setTryFreeFont}
          title="Subqi Studio Catalog"
        />
      </section>

      {tryFreeFont && (
        <TryFreeModal font={tryFreeFont} onClose={() => setTryFreeFont(null)} />
      )}
    </div>
  );
};

export default Fonts;
