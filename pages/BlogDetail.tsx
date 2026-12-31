import React, { useEffect, useMemo, useState } from 'react';
import { Link, Navigate, useParams } from 'react-router-dom';
import { ArrowLeft, ArrowRight, ArrowUpRight, Calendar, Clock, Download, ChevronDown } from 'lucide-react';
import { supabase } from '../lib/supabase';
import { getFontSlug, setCachedFonts } from '../utils/fontCache';
import { applySeoMeta } from '../utils/seo';
import { BLOG_POSTS, getBlogPostBySlug } from '../data/blogPosts';
import { TryFreeModal } from '../components/editorial/TryFreeModal';

const resolvePreviewUrl = (filename?: string | null): string | null => {
  if (!filename) return null;
  if (filename.startsWith('http')) return filename;
  return `/api/images/${filename}`;
};

const BlogDetail: React.FC = () => {
  const { slug } = useParams();
  const post = useMemo(() => getBlogPostBySlug(slug), [slug]);
  const [fonts, setFonts] = useState<any[]>([]);
  const [tryFreeFont, setTryFreeFont] = useState<any | null>(null);
  const [openFaq, setOpenFaq] = useState<number | null>(0);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const { data } = await supabase
          .from('fonts')
          .select('*')
          .order('display_order', { ascending: true });
        if (active && data) {
          const pub = data.filter((f: any) => !f?.metadata?.is_draft);
          setFonts(pub);
          setCachedFonts(pub);
        }
      } catch (err) {
        console.warn('BlogDetail fonts load warning:', err);
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  const fontBySlug = useMemo(() => {
    const map = new Map<string, any>();
    fonts.forEach((f) => map.set(getFontSlug(f), f));
    return map;
  }, [fonts]);

  useEffect(() => {
    if (!post) return;
    const absoluteOgImage = `https://subqi.com/blog-covers/${post.slug}.jpg`;

    const graph: Record<string, any>[] = [
      {
        '@type': 'BlogPosting',
        headline: post.title,
        description: post.excerpt,
        image: absoluteOgImage,
        datePublished: post.publishedAt,
        dateModified: post.updatedAt,
        author: {
          '@type': 'Person',
          name: 'Amir Subqi Setiaji',
          url: 'https://subqi.com',
        },
        publisher: {
          '@type': 'Organization',
          name: 'Subqi Studio Type Foundry',
          url: 'https://subqi.com',
        },
        mainEntityOfPage: `https://subqi.com/blog/${post.slug}`,
      },
      {
        '@type': 'BreadcrumbList',
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: 'Home', item: 'https://subqi.com/' },
          { '@type': 'ListItem', position: 2, name: 'Blog', item: 'https://subqi.com/blog' },
          { '@type': 'ListItem', position: 3, name: post.title, item: `https://subqi.com/blog/${post.slug}` },
        ],
      },
    ];

    if (post.faqs.length > 0) {
      graph.push({
        '@type': 'FAQPage',
        mainEntity: post.faqs.map((faq) => ({
          '@type': 'Question',
          name: faq.q,
          acceptedAnswer: { '@type': 'Answer', text: faq.a },
        })),
      });
    }

    applySeoMeta({
      title: post.seoTitle,
      description: post.excerpt,
      canonical: `/blog/${post.slug}`,
      ogType: 'article',
      ogImage: absoluteOgImage,
      keywords: post.tags.join(', '),
      jsonLd: { '@context': 'https://schema.org', '@graph': graph },
    });
  }, [post, fontBySlug]);

  if (!post) {
    return <Navigate to="/blog" replace />;
  }

  const featuredFontRecords = post.featuredFonts
    .map((s) => fontBySlug.get(s))
    .filter(Boolean);

  const relatedPosts = BLOG_POSTS.filter((p) => p.slug !== post.slug).slice(0, 3);

  const renderFontCard = (font: any, compact = false) => {
    const fSlug = getFontSlug(font);
    const imgUrl = resolvePreviewUrl(font?.preview_images?.[0]);
    const tags = Array.isArray(font?.tags) ? font.tags.slice(0, 3) : [];

    return (
      <div
        key={font.id || fSlug}
        className={`border border-[var(--rule)] bg-[var(--surface-opaque)] hover:border-[var(--accent)] transition-colors overflow-hidden ${
          compact ? 'flex flex-col' : 'grid grid-cols-1 md:grid-cols-12'
        }`}
      >
        <Link
          to={`/font/${fSlug}`}
          className={`${compact ? 'aspect-[16/10] border-b' : 'md:col-span-5 aspect-[16/10] md:aspect-auto border-b md:border-b-0 md:border-r'} border-[var(--rule)] bg-[var(--canvas)] block overflow-hidden`}
        >
          {imgUrl ? (
            <img
              src={imgUrl}
              alt={`${font.name} display font preview`}
              loading="lazy"
              className="w-full h-full object-cover transition-transform duration-500 hover:scale-[1.03]"
            />
          ) : (
            <div className="w-full h-full flex items-center justify-center p-6 font-mono-tech text-xs text-[var(--ink-muted)]">
              {font.name}
            </div>
          )}
        </Link>

        <div className={`${compact ? 'p-4' : 'md:col-span-7 p-5 sm:p-6'} flex flex-col justify-between gap-4`}>
          <div>
            <div className="flex items-start justify-between gap-3">
              <h3 className={`${compact ? 'text-base' : 'text-xl'} font-medium tracking-[-0.02em] uppercase`}>
                <Link to={`/font/${fSlug}`} className="hover:text-[var(--accent)] transition-colors">
                  {font.name}
                </Link>
              </h3>
              {font.price ? (
                <span className="font-mono-tech text-xs text-[var(--ink-muted)] shrink-0">
                  From ${font.price}
                </span>
              ) : null}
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

            {!compact && font.description && (
              <p className="mt-3 text-sm text-[var(--ink-secondary)] leading-relaxed line-clamp-3">
                {font.description}
              </p>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() => setTryFreeFont(font)}
              className="h-9 px-4 bg-[var(--accent)] text-[var(--on-accent)] hover:opacity-90 font-mono-tech text-[11px] font-semibold uppercase tracking-wider inline-flex items-center gap-1.5 cursor-pointer transition-opacity"
            >
              <Download size={12} />
              <span>Try Free*</span>
            </button>
            <Link
              to={`/font/${fSlug}`}
              className="h-9 px-4 border border-[var(--rule)] hover:border-[var(--ink)] font-mono-tech text-[11px] uppercase tracking-wider inline-flex items-center gap-1.5 transition-colors"
            >
              <span>Full Font Details</span>
              <ArrowUpRight size={12} />
            </Link>
          </div>
        </div>
      </div>
    );
  };

  return (
    <div className="bg-transparent text-[var(--ink)] min-h-screen relative">
      {/* HEADER */}
      <article>
        <header className="border-b border-[var(--rule)]">
          <div className="w-full max-w-[1680px] mx-auto px-5 sm:px-8 lg:px-12 py-12 sm:py-16">
            <nav aria-label="Breadcrumb" className="mb-8 flex flex-wrap items-center gap-2 font-mono-tech text-[11px] uppercase tracking-wider text-[var(--ink-muted)]">
              <Link to="/" className="hover:text-[var(--ink)]">Home</Link>
              <span>/</span>
              <Link to="/blog" className="hover:text-[var(--ink)]">Blog</Link>
              <span>/</span>
              <span className="text-[var(--accent)]">{post.category}</span>
            </nav>

            <h1 className="text-3xl sm:text-5xl lg:text-6xl font-medium tracking-[-0.03em] leading-[1.06] max-w-5xl">
              {post.title}
            </h1>

            <p className="mt-5 text-base sm:text-lg text-[var(--ink-secondary)] leading-relaxed max-w-4xl">
              {post.excerpt}
            </p>

            <div className="mt-7 flex flex-wrap items-center gap-x-6 gap-y-3 text-xs font-mono-tech uppercase tracking-wider text-[var(--ink-muted)]">
              <span className="inline-flex items-center gap-1.5">
                <Calendar size={13} /> Published {post.publishedAt}
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Clock size={13} /> {post.readTime}
              </span>
              <Link
                to={post.freebiesUrl}
                className="inline-flex items-center gap-1.5 text-[var(--accent)] hover:underline"
              >
                <Download size={13} /> {post.freebiesLabel}
              </Link>
            </div>
          </div>
        </header>

        {/* BODY */}
        <div className="w-full max-w-[1680px] mx-auto px-5 sm:px-8 lg:px-12 py-12 sm:py-16 space-y-12">
          {/* Custom Editorial Cover */}
          <div className="border border-[var(--rule)] bg-[var(--canvas)] overflow-hidden">
            <img
              src={`/blog-covers/${post.slug}.jpg`}
              alt={`${post.title} — Subqi Studio Editorial Cover`}
              className="w-full aspect-[16/10] max-h-[560px] object-cover"
            />
          </div>

          {/* Disclaimer bar */}
          <div className="border border-[var(--rule)] bg-[var(--surface-opaque)] px-5 py-3.5 text-xs font-mono-tech text-[var(--ink-secondary)] leading-relaxed">
            <strong className="text-[var(--ink)] uppercase tracking-wider mr-2">*Trial Notice:</strong>
            Free trial downloads are personal use only with a limited glyph set. Full character sets, OpenType alternates, and commercial licenses are available on each font&apos;s detail page.
          </div>

          {/* Sections */}
          <div className="space-y-12 w-full">
            {post.sections.map((section, idx) => {
              const sectionFont = section.fontSlug ? fontBySlug.get(section.fontSlug) : null;
              return (
                <section key={idx} className="space-y-5">
                  <h2 className="text-2xl sm:text-3xl font-medium tracking-[-0.02em] leading-tight">
                    {section.heading}
                  </h2>

                  {section.paragraphs.map((p, pIdx) => (
                    <p key={pIdx} className="text-base text-[var(--ink-secondary)] leading-relaxed">
                      {p}
                    </p>
                  ))}

                  {section.bullets && section.bullets.length > 0 && (
                    <ul className="space-y-2.5 pl-5 list-disc marker:text-[var(--accent)] text-base text-[var(--ink-secondary)] leading-relaxed">
                      {section.bullets.map((b, bIdx) => (
                        <li key={bIdx}>{b}</li>
                      ))}
                    </ul>
                  )}

                  {section.callout && (
                    <div className="border-l-2 border-[var(--accent)] bg-[var(--surface-opaque)] px-5 py-4 text-sm text-[var(--ink)] leading-relaxed">
                      {section.callout}
                    </div>
                  )}

                  {sectionFont && <div className="pt-2">{renderFontCard(sectionFont, false)}</div>}
                </section>
              );
            })}
          </div>

          {/* DIRECT FILTERED FREEBIES CTA */}
          <div className="border border-[var(--accent)] bg-[var(--surface-opaque)] p-7 sm:p-10 flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
            <div className="max-w-2xl">
              <span className="font-mono-tech text-[11px] uppercase tracking-wider text-[var(--accent)] block mb-2">
                TEST THEM LIVE — FREE* PERSONAL TRIAL
              </span>
              <h2 className="text-2xl sm:text-3xl font-medium tracking-[-0.02em]">
                {post.freebiesLabel}
              </h2>
              <p className="mt-2 text-sm text-[var(--ink-secondary)] leading-relaxed">
                Open a clean, filtered Freebies view showing only the typefaces featured in this article — complete with a single-line pangram tester and instant email-gated trial ZIP download.
              </p>
            </div>
            <Link
              to={post.freebiesUrl}
              className="shrink-0 h-12 px-6 bg-[var(--accent)] text-[var(--on-accent)] hover:opacity-90 font-mono-tech text-xs font-semibold uppercase tracking-wider inline-flex items-center gap-2 transition-opacity"
            >
              <Download size={14} />
              <span>Open Filtered Freebies</span>
            </Link>
          </div>

          {/* FEATURED FONTS GRID */}
          {featuredFontRecords.length > 0 && (
            <section className="space-y-6 pt-4">
              <div className="flex items-end justify-between gap-4 border-b border-[var(--rule)] pb-4">
                <h2 className="text-xl sm:text-2xl font-medium tracking-[-0.02em]">
                  Typefaces Mentioned in This Guide
                </h2>
                <Link
                  to={post.freebiesUrl}
                  className="font-mono-tech text-xs uppercase tracking-wider text-[var(--accent)] hover:underline shrink-0"
                >
                  See All in Freebies →
                </Link>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
                {featuredFontRecords.map((f) => renderFontCard(f, true))}
              </div>
            </section>
          )}

          {/* FAQ SECTION */}
          {post.faqs.length > 0 && (
            <section className="space-y-5 pt-4 w-full">
              <h2 className="text-2xl font-medium tracking-[-0.02em] border-b border-[var(--rule)] pb-3">
                Frequently Asked Questions
              </h2>
              <div className="border-t border-[var(--rule)]">
                {post.faqs.map((faq, idx) => {
                  const isOpen = openFaq === idx;
                  return (
                    <div key={idx} className="border-b border-[var(--rule)]">
                      <button
                        type="button"
                        onClick={() => setOpenFaq(isOpen ? null : idx)}
                        className="w-full py-4 flex items-center justify-between gap-4 text-left cursor-pointer group"
                      >
                        <span className="text-base font-medium group-hover:text-[var(--accent)] transition-colors">
                          {faq.q}
                        </span>
                        <ChevronDown
                          size={16}
                          className={`shrink-0 text-[var(--ink-muted)] transition-transform ${isOpen ? 'rotate-180 text-[var(--accent)]' : ''}`}
                        />
                      </button>
                      {isOpen && (
                        <p className="pb-5 text-sm text-[var(--ink-secondary)] leading-relaxed">
                          {faq.a}
                        </p>
                      )}
                    </div>
                  );
                })}
              </div>
            </section>
          )}

          {/* RELATED POSTS */}
          <section className="pt-8 border-t border-[var(--rule)] space-y-6">
            <div className="flex items-center justify-between gap-4">
              <h2 className="text-xl font-medium tracking-[-0.02em]">More From the Blog</h2>
              <Link
                to="/blog"
                className="inline-flex items-center gap-1.5 font-mono-tech text-xs uppercase tracking-wider text-[var(--ink-muted)] hover:text-[var(--accent)]"
              >
                <ArrowLeft size={13} /> All Articles
              </Link>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
              {relatedPosts.map((rp) => (
                <Link
                  key={rp.slug}
                  to={`/blog/${rp.slug}`}
                  className="group border border-[var(--rule)] bg-[var(--surface-opaque)] hover:border-[var(--accent)] p-5 flex flex-col justify-between gap-4 transition-colors"
                >
                  <div>
                    <span className="font-mono-tech text-[10px] uppercase tracking-wider text-[var(--accent)] block mb-2">
                      {rp.category}
                    </span>
                    <h3 className="text-base font-medium leading-snug group-hover:text-[var(--accent)] transition-colors">
                      {rp.title}
                    </h3>
                  </div>
                  <span className="inline-flex items-center gap-1.5 font-mono-tech text-[11px] uppercase tracking-wider text-[var(--ink-muted)] group-hover:text-[var(--ink)]">
                    Read Guide <ArrowRight size={12} />
                  </span>
                </Link>
              ))}
            </div>
          </section>
        </div>
      </article>

      <TryFreeModal font={tryFreeFont} onClose={() => setTryFreeFont(null)} />
    </div>
  );
};

export default BlogDetail;
