import React, { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { ArrowUpRight } from 'lucide-react';
import { supabase } from '../lib/supabase';
import { setCachedFonts } from '../utils/fontCache';
import { applySeoMeta } from '../utils/seo';
import { FontPreviewBrowser } from '../components/editorial/FontPreviewBrowser';
import { TryFreeModal } from '../components/editorial/TryFreeModal';

const Freebies: React.FC = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const [fonts, setFonts] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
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

  const clearCuratedFilter = () => {
    const next = new URLSearchParams(searchParams);
    next.delete('fonts');
    next.delete('tag');
    next.delete('q');
    setSearchParams(next, { replace: true });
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
        </div>
      </section>

      {/* FREEBIES BROWSER (With Pagination — 9 per page) */}
      <section className="w-full max-w-[1680px] mx-auto px-5 sm:px-8 lg:px-12 py-12 sm:py-16">
        <FontPreviewBrowser
          fonts={fonts}
          loading={loading}
          onTryFree={setTryFreeFont}
          perPage={9}
          searchPlaceholder="Search free* trial fonts by name, style, or tag..."
          badgeLabel="Trial · Personal*"
          metaLabel="limited_glyphs"
          primaryActionLabel="Download*"
          filterSlugs={filterSlugs}
          onClearCuratedFilter={clearCuratedFilter}
          initialSearch={searchParams.get('q') || ''}
          initialTag={searchParams.get('tag') || 'ALL'}
        />
      </section>

      {/* Reuse existing TryFreeModal to preserve ALL subscribe rules & trial ZIP security */}
      <TryFreeModal font={tryFreeFont} onClose={() => setTryFreeFont(null)} />
    </div>
  );
};

export default Freebies;
