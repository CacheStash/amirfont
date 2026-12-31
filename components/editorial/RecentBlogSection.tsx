import React, { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, ArrowUpRight, Clock } from 'lucide-react';
import { BLOG_POSTS } from '../../data/blogPosts';
import { getFontSlug } from '../../utils/fontCache';
import { SlotRollText } from './SlotRollText';

interface RecentBlogSectionProps {
  fonts: any[];
}

const resolvePreviewUrl = (filename?: string | null): string | null => {
  if (!filename) return null;
  if (filename.startsWith('http')) return filename;
  return `/api/images/${filename}`;
};

export const RecentBlogSection: React.FC<RecentBlogSectionProps> = ({ fonts }) => {
  const fontBySlug = useMemo(() => {
    const map = new Map<string, any>();
    fonts.forEach((f) => map.set(getFontSlug(f), f));
    return map;
  }, [fonts]);

  const recentPosts = useMemo(() => {
    return [...BLOG_POSTS]
      .sort((a, b) => new Date(b.publishedAt).getTime() - new Date(a.publishedAt).getTime())
      .slice(0, 3);
  }, []);

  return (
    <section id="blog" className="border-b border-[var(--rule)]">
      <div className="w-full max-w-[1680px] mx-auto px-5 sm:px-8 lg:px-12 py-16 sm:py-24">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-12">
          <div className="max-w-2xl">
            <span className="font-mono-tech text-xs uppercase tracking-wider text-[var(--accent)] block mb-3">
              03 / FROM THE BLOG
            </span>
            <h2 className="text-3xl sm:text-5xl font-medium tracking-[-0.03em] leading-[1.06]">
              Recent type guides &amp;{' '}
              <span className="font-serif-display italic font-normal text-[var(--accent)]">
                articles.
              </span>
            </h2>
          </div>

          <Link
            to="/blog"
            className="group inline-flex items-center gap-2 font-mono-tech text-xs uppercase tracking-wider text-[var(--ink-secondary)] hover:text-[var(--accent)] transition-colors shrink-0"
          >
            <SlotRollText text="View All Articles" />
            <ArrowUpRight size={14} />
          </Link>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {recentPosts.map((post) => {
            const leadFont = fontBySlug.get(post.featuredFonts[0]);
            const thumbUrl = resolvePreviewUrl(leadFont?.preview_images?.[0]);

            return (
              <article
                key={post.slug}
                className="group border border-[var(--rule)] bg-[var(--surface-opaque)] hover:border-[var(--accent)] transition-colors flex flex-col overflow-hidden"
              >
                <Link
                  to={`/blog/${post.slug}`}
                  className="block aspect-[16/10] bg-[var(--canvas)] border-b border-[var(--rule)] overflow-hidden relative"
                >
                  {thumbUrl ? (
                    <img
                      src={thumbUrl}
                      alt={`${post.title} — ${leadFont?.name || 'Subqi Studio'}`}
                      loading="lazy"
                      className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-[1.03]"
                    />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center p-6 font-mono-tech text-xs uppercase tracking-widest text-[var(--ink-muted)]">
                      {post.category}
                    </div>
                  )}
                  <span className="absolute top-3 left-3 px-2.5 py-1 bg-black/65 backdrop-blur-md border border-white/20 font-mono-tech text-[10px] uppercase tracking-wider text-white">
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

                  <h3 className="text-xl font-medium tracking-[-0.02em] leading-snug mb-3 group-hover:text-[var(--accent)] transition-colors">
                    <Link to={`/blog/${post.slug}`}>{post.title}</Link>
                  </h3>

                  <p className="text-sm text-[var(--ink-secondary)] leading-relaxed flex-1 line-clamp-3">
                    {post.excerpt}
                  </p>

                  <div className="mt-6 pt-4 border-t border-[var(--rule)] flex items-center justify-between gap-3">
                    <Link
                      to={`/blog/${post.slug}`}
                      className="inline-flex items-center gap-2 font-mono-tech text-xs font-semibold uppercase tracking-wider text-[var(--ink)] group-hover:text-[var(--accent)] transition-colors"
                    >
                      <span>Read Guide</span>
                      <ArrowRight
                        size={14}
                        className="transition-transform group-hover:translate-x-1"
                      />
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
      </div>
    </section>
  );
};
