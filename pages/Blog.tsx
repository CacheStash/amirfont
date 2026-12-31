import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, ArrowUpRight, Clock, Download } from 'lucide-react';
import { supabase } from '../lib/supabase';
import { getFontSlug, setCachedFonts } from '../utils/fontCache';
import { applySeoMeta } from '../utils/seo';
import { BLOG_CATEGORIES, BLOG_POSTS } from '../data/blogPosts';

const resolvePreviewUrl = (filename?: string | null): string | null => {
  if (!filename) return null;
  if (filename.startsWith('http')) return filename;
  return `/api/images/${filename}`;
};

const Blog: React.FC = () => {
  const [fonts, setFonts] = useState<any[]>([]);
  const [activeCategory, setActiveCategory] = useState<string>('All');

  useEffect(() => {
    applySeoMeta({
      title: 'Blog — Type Guides, Layered Tutorials & Free* Trial Fonts',
      description:
        'Explore typography guides, horror & vintage font roundups, layered chromatic tutorials, variable font deep dives, and curated free* personal-use trial fonts from Subqi Studio.',
      canonical: '/blog',
      keywords:
        'horror fonts, vintage fonts, layered fonts tutorial, variable fonts, font pairings, free trial display fonts, subqi studio blog',
      jsonLd: {
        '@context': 'https://schema.org',
        '@type': 'Blog',
        name: 'Subqi Studio Blog',
        url: 'https://subqi.com/blog',
        description:
          'Typography guides, layered font tutorials, variable font showcases, and curated free* trial collections.',
        publisher: {
          '@type': 'Organization',
          name: 'Subqi Studio Type Foundry',
          url: 'https://subqi.com',
        },
        blogPost: BLOG_POSTS.map((p) => ({
          '@type': 'BlogPosting',
          headline: p.title,
          url: `https://subqi.com/blog/${p.slug}`,
          datePublished: p.publishedAt,
          dateModified: p.updatedAt,
          description: p.excerpt,
        })),
      },
    });
  }, []);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const { data } = await supabase
          .from('fonts')
          .select('id,name,preview_images,tags,price,metadata')
          .order('display_order', { ascending: true });
        if (active && data) {
          const pub = data.filter((f: any) => !f?.metadata?.is_draft);
          setFonts(pub);
          setCachedFonts(pub);
        }
      } catch (err) {
        console.warn('Blog fonts preload warning:', err);
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  const fontBySlug = useMemo(() => {
    const map = new Map<string, any>();
    fonts.forEach((f) => {
      map.set(getFontSlug(f), f);
    });
    return map;
  }, [fonts]);

  const filteredPosts = useMemo(() => {
    if (activeCategory === 'All') return BLOG_POSTS;
    return BLOG_POSTS.filter((p) => p.category === activeCategory);
  }, [activeCategory]);

  return (
    <div className="bg-transparent text-[var(--ink)] min-h-screen relative">
      {/* HEADER */}
      <section className="border-b border-[var(--rule)]">
        <div className="w-full max-w-[1680px] mx-auto px-5 sm:px-8 lg:px-12 py-14 sm:py-20">
          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-8">
            <div className="max-w-3xl">
              <span className="font-mono-tech text-xs uppercase tracking-wider text-[var(--accent)] block mb-3">
                SUBQI STUDIO JOURNAL
              </span>
              <h1 className="text-4xl sm:text-6xl font-medium tracking-[-0.03em] leading-[1.02]">
                Type Guides,{' '}
                <span className="font-serif-display italic font-normal text-[var(--accent)]">
                  Tutorials
                </span>{' '}
                &amp; Free* Picks.
              </h1>
              <p className="mt-4 text-sm sm:text-base text-[var(--ink-secondary)] leading-relaxed max-w-2xl">
                Practical articles built around real display typefaces — compare horror, vintage, layered chromatic, brush, and variable fonts, then test any featured font with a free* personal-use trial.
              </p>
            </div>

            <Link
              to="/freebies"
              className="group shrink-0 h-12 px-6 border border-[var(--rule)] bg-[var(--surface-opaque)] hover:border-[var(--accent)] inline-flex items-center gap-3 font-mono-tech text-xs font-semibold uppercase tracking-wider transition-colors"
            >
              <Download size={14} className="text-[var(--accent)]" />
              <span>Browse Free* Trials</span>
              <ArrowUpRight size={14} className="transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
            </Link>
          </div>

          {/* Category Filter Pills */}
          <div className="mt-8 flex flex-wrap gap-2">
            {BLOG_CATEGORIES.map((cat) => {
              const active = activeCategory === cat;
              return (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setActiveCategory(cat)}
                  className={`px-3.5 py-2 border text-xs font-mono-tech uppercase tracking-wider transition-colors cursor-pointer ${
                    active
                      ? 'border-[var(--accent)] bg-[var(--accent)] text-[var(--on-accent)]'
                      : 'border-[var(--rule)] bg-[var(--surface-opaque)] text-[var(--ink-secondary)] hover:border-[var(--ink)] hover:text-[var(--ink)]'
                  }`}
                >
                  {cat}
                </button>
              );
            })}
          </div>
        </div>
      </section>

      {/* ARTICLE GRID */}
      <section className="w-full max-w-[1680px] mx-auto px-5 sm:px-8 lg:px-12 py-12 sm:py-16">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {filteredPosts.map((post) => {
            const leadFont = fontBySlug.get(post.featuredFonts[0]);
            const thumbUrl = resolvePreviewUrl(leadFont?.preview_images?.[0]);

            return (
              <article
                key={post.slug}
                className="group border border-[var(--rule)] bg-[var(--surface-opaque)] hover:border-[var(--accent)] transition-colors flex flex-col overflow-hidden"
              >
                <Link to={`/blog/${post.slug}`} className="block aspect-[16/10] bg-[var(--canvas)] border-b border-[var(--rule)] overflow-hidden relative">
                  {thumbUrl ? (
                    <img
                      src={thumbUrl}
                      alt={`${post.title} — ${leadFont?.name || 'Subqi Studio'}`}
                      loading="lazy"
                      className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-[1.03]"
                    />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center p-6 text-center">
                      <span className="font-mono-tech text-xs uppercase tracking-widest text-[var(--ink-muted)]">
                        {post.category}
                      </span>
                    </div>
                  )}
                  <span className="absolute top-3 left-3 px-2.5 py-1 bg-[var(--canvas)]/90 border border-[var(--rule)] font-mono-tech text-[10px] uppercase tracking-wider text-[var(--ink)]">
                    {post.category}
                  </span>
                </Link>

                <div className="p-6 flex flex-col flex-1">
                  <div className="flex items-center gap-4 text-[11px] font-mono-tech text-[var(--ink-muted)] uppercase tracking-wider mb-3">
                    <span>{post.publishedAt}</span>
                    <span className="inline-flex items-center gap-1">
                      <Clock size={12} /> {post.readTime}
                    </span>
                  </div>

                  <h2 className="text-xl font-medium tracking-[-0.02em] leading-snug mb-3 group-hover:text-[var(--accent)] transition-colors">
                    <Link to={`/blog/${post.slug}`}>{post.title}</Link>
                  </h2>

                  <p className="text-sm text-[var(--ink-secondary)] leading-relaxed flex-1">
                    {post.excerpt}
                  </p>

                  <div className="mt-6 pt-4 border-t border-[var(--rule)] flex items-center justify-between gap-3">
                    <Link
                      to={`/blog/${post.slug}`}
                      className="inline-flex items-center gap-2 font-mono-tech text-xs font-semibold uppercase tracking-wider text-[var(--ink)] group-hover:text-[var(--accent)] transition-colors"
                    >
                      <span>Read Guide</span>
                      <ArrowRight size={14} className="transition-transform group-hover:translate-x-1" />
                    </Link>

                    <Link
                      to={post.freebiesUrl}
                      className="font-mono-tech text-[11px] uppercase tracking-wider text-[var(--ink-muted)] hover:text-[var(--accent)] transition-colors"
                    >
                      Free* Trials
                    </Link>
                  </div>
                </div>
              </article>
            );
          })}
        </div>

        {/* BOTTOM FREEBIES BANNER */}
        <div className="mt-14 border border-[var(--rule)] bg-[var(--surface-opaque)] p-7 sm:p-10 flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
          <div className="max-w-2xl">
            <span className="font-mono-tech text-[11px] uppercase tracking-wider text-[var(--accent)] block mb-2">
              FREE* PERSONAL USE TRIALS
            </span>
            <h2 className="text-2xl sm:text-3xl font-medium tracking-[-0.02em]">
              Want to test every typeface in your own layout?
            </h2>
            <p className="mt-2 text-sm text-[var(--ink-secondary)] leading-relaxed">
              Every Subqi Studio font includes a free* trial version (personal use only, limited glyph set). Preview a single-line pangram and unlock the trial ZIP straight from our Freebies page.
            </p>
          </div>
          <Link
            to="/freebies"
            className="shrink-0 h-12 px-6 bg-[var(--accent)] text-[var(--on-accent)] hover:opacity-90 inline-flex items-center gap-2.5 font-mono-tech text-xs font-semibold uppercase tracking-wider transition-opacity"
          >
            <Download size={14} />
            <span>Open Freebies Page</span>
          </Link>
        </div>
      </section>
    </div>
  );
};

export default Blog;
