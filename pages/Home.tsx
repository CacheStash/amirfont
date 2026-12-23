import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowUpRight,
  Check,
  Copy,
  ShieldCheck,
  Sparkles,
  Download,
  Layers,
} from 'lucide-react';
import { supabase } from '../lib/supabase';
import { getFontSlug, setCachedFonts, setCachedPromos } from '../utils/fontCache';
import { useElementScrollProgress, useInViewOnce } from '../hooks/useScrollProgress';
import { HeroHeadline } from '../components/editorial/HeroHeadline';
import { ReactiveMarquee } from '../components/editorial/ReactiveMarquee';
import { HandpickedCardDeck } from '../components/editorial/HandpickedCardDeck';
import { PerspectiveShowcase } from '../components/editorial/PerspectiveShowcase';
import { FoundryProofSheet } from '../components/editorial/FoundryProofSheet';
import { VariableRoyalGrandeSection } from '../components/editorial/VariableRoyalGrandeSection';
import { LayeredRottenBanquetSection } from '../components/editorial/LayeredRottenBanquetSection';
import { BezierSpecimen } from '../components/editorial/BezierSpecimen';
import { VectorTraceSlider } from '../components/editorial/VectorTraceSlider';
import { KerningLab } from '../components/editorial/KerningLab';
import { TryFreeModal } from '../components/editorial/TryFreeModal';
import { SlotRollText } from '../components/editorial/SlotRollText';
import { ScrollManifesto } from '../components/editorial/ScrollManifesto';
import HomePromoSection from '../components/HomePromoSection';

const CONTACT_EMAIL = 'subqistudio@gmail.com';

const LICENSING_PILLARS = [
  {
    icon: ShieldCheck,
    code: '01 · DIRECT LICENSE',
    title: 'Direct Foundry Licensing',
    body: 'License straight from the type designer with transparent usage tiers across Desktop, Web, Social, App, Broadcast, Logo, and Corporate deployments.',
  },
  {
    icon: Sparkles,
    code: '02 · FULL OPENTYPE',
    title: 'Complete Glyph & Feature Sets',
    body: 'Every release ships with full Latin Pro support, stylistic alternates, ligatures, ornaments, and carefully spaced kerning pairs — never stripped down.',
  },
  {
    icon: Layers,
    code: '03 · MODERN FORMATS',
    title: 'Variable & Chromatic Systems',
    body: 'Engineered for contemporary art direction with smooth variable axes and multi-layer chromatic cuts that align cleanly out of the box.',
  },
  {
    icon: Download,
    code: '04 · INSTANT DELIVERY',
    title: 'Immediate Files & Canvas Access',
    body: 'Download OTF/TTF binaries and your commercial EULA certificate immediately after checkout, plus permanent 24/7 library re-downloads and FontCanvas VIP.',
  },
];

const PURCHASE_FLOW = [
  {
    step: '01',
    tag: 'DISCOVER',
    title: 'Explore & Evaluate Live',
    summary:
      'Browse the foundry catalog, inspect specimen sheets, and test full OpenType alternates, ligatures, chromatic layers, and variable axes directly on each typeface page.',
  },
  {
    step: '02',
    tag: 'PITCH',
    title: 'Try Free on Real Layouts',
    summary:
      'Unlock an instant personal trial ZIP with just your email to test the typeface inside client mockups, brand decks, and pitch presentations before committing.',
  },
  {
    step: '03',
    tag: 'LICENSE',
    title: 'Configure Exact Usage Scale',
    summary:
      'Pick Full Family or individual styles, then match your exact Print, Web, Social, App, Broadcast, or Logo scale in one screen — with transparent live pricing and store-wide promo savings.',
  },
  {
    step: '04',
    tag: 'DELIVER',
    title: 'Instant Download & Canvas VIP',
    summary:
      'Receive immediate OTF/TTF downloads, an official commercial license certificate, permanent 24/7 library access in your User Dashboard, and VIP access to FontCanvas Studio.',
  },
];

const Home: React.FC = () => {
  const [fonts, setFonts] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [tryFreeFont, setTryFreeFont] = useState<any | null>(null);
  const [copiedEmail, setCopiedEmail] = useState(false);

  const pillarsRef = useRef<HTMLDivElement | null>(null);
  const pillarsVisible = useInViewOnce(pillarsRef, 0.35);

  const flowRef = useRef<HTMLDivElement | null>(null);
  const flowProgress = useElementScrollProgress(flowRef, 0);

  useEffect(() => {
    const loadCatalog = async () => {
      try {
        const [fontsRes, promosRes] = await Promise.all([
          supabase.from('fonts').select('*').order('display_order', { ascending: true }).order('created_at', { ascending: false }),
          supabase.from('promotions').select('*').eq('is_active', true),
        ]);
        if (fontsRes.data) {
          const publicFonts = fontsRes.data.filter((f: any) => !f.metadata?.is_draft);
          setFonts(publicFonts);
          setCachedFonts(publicFonts);
        }
        if (promosRes.data) {
          setCachedPromos(promosRes.data);
        }
      } catch (err) {
        console.error('Failed to load catalog:', err);
      } finally {
        setLoading(false);
      }
    };
    loadCatalog();
  }, []);

  const marqueeItems = useMemo(() => {
    const names = fonts.map((f) => String(f.name || '').trim()).filter(Boolean);
    if (names.length >= 6) return names.slice(0, 14);
    return [
      'Rotten Banquet',
      'Kovanov',
      'Royal Grande Variable',
      'Bilgosia',
      'Subqi Studio',
      'Commercial Typefaces',
      'Chromatic Layered Systems',
      'OpenType Pro',
    ];
  }, [fonts]);

  const handpickedFonts = useMemo(() => {
    const explicitlyPicked = fonts.filter((f) => Boolean(f?.metadata?.is_handpicked));
    if (explicitlyPicked.length >= 5) return explicitlyPicked.slice(0, 5);
    const remaining = fonts.filter((f) => !explicitlyPicked.some((e) => e.id === f.id));
    return [...explicitlyPicked, ...remaining].slice(0, 5);
  }, [fonts]);

  const royalGrandeFont = useMemo(
    () => fonts.find((f) => String(f.name || '').toLowerCase().includes('royal grande')) || null,
    [fonts]
  );

  const kovanovFont = useMemo(
    () => fonts.find((f) => String(f.name || '').toLowerCase().includes('kovanov')) || null,
    [fonts]
  );

  const rottenBanquetFont = useMemo(
    () => fonts.find((f) => String(f.name || '').toLowerCase().includes('rotten banquet')) || null,
    [fonts]
  );

  const recentCapsuleFonts = useMemo(() => {
    return [...fonts]
      .filter((f) => Array.isArray(f?.preview_images) && Boolean(f.preview_images[0]))
      .sort((a, b) => {
        const ta = a?.created_at ? new Date(a.created_at).getTime() : 0;
        const tb = b?.created_at ? new Date(b.created_at).getTime() : 0;
        return tb - ta;
      })
      .slice(0, 2);
  }, [fonts]);

  const resolveCapsuleSrc = (font?: any) => {
    const img = font?.preview_images?.[0];
    if (!img) return '';
    return img.startsWith('http') ? img : `/api/images/${img}`;
  };

  const copyContactEmail = async () => {
    try {
      await navigator.clipboard.writeText(CONTACT_EMAIL);
      setCopiedEmail(true);
      setTimeout(() => setCopiedEmail(false), 2200);
    } catch {
      window.location.href = `mailto:${CONTACT_EMAIL}`;
    }
  };

  return (
    <div id="top" className="bg-transparent text-[var(--ink)] relative overflow-x-clip">
      {/* 1. HERO SECTION — Exact 1:1 "asli" 12-col Grid (Left Headline + Right Interactive Bezier Glyph) */}
      <section className="relative border-b border-[var(--rule)]">
        <div className="w-full max-w-[1680px] mx-auto px-5 sm:px-8 lg:px-12 pt-28 sm:pt-20 pb-16 sm:pb-24">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-8 items-start">
            {/* Left Column (7 cols): HeroHeadline + Tagline + Primary Actions */}
            <div className="lg:col-span-7">
              <div className="inline-flex items-center gap-2.5 font-mono-tech text-xs text-[var(--ink-secondary)] mb-7">
                <span className="inline-block w-2 h-2 bg-[var(--accent)]" aria-hidden="true" />
                <span>SUBQI STUDIO · INDEPENDENT TYPE FOUNDRY</span>
              </div>

              <HeroHeadline
                firstCapsuleSrc={resolveCapsuleSrc(recentCapsuleFonts[0])}
                firstCapsuleAlt={
                  recentCapsuleFonts[0]?.name
                    ? `${recentCapsuleFonts[0].name} typeface preview by Subqi Studio`
                    : 'Latest typeface preview by Subqi Studio'
                }
                secondCapsuleSrc={resolveCapsuleSrc(recentCapsuleFonts[1])}
                secondCapsuleAlt={
                  recentCapsuleFonts[1]?.name
                    ? `${recentCapsuleFonts[1].name} typeface preview by Subqi Studio`
                    : 'Recent typeface preview by Subqi Studio'
                }
              />

              <p className="mt-8 max-w-2xl text-base sm:text-lg text-[var(--ink-secondary)] leading-relaxed">
                Original display, editorial, chromatic layered, and variable typefaces engineered for brand identities, packaging, and digital products — direct from the designer with full OpenType features.
              </p>

              <div className="mt-9 flex flex-wrap items-center gap-3">
                <Link
                  to="/fonts"
                  className="group h-12 px-6 bg-[var(--accent)] text-[var(--on-accent)] hover:bg-[var(--accent-hover)] font-mono-tech text-xs font-medium uppercase tracking-wider inline-flex items-center gap-2 transition-colors"
                >
                  <SlotRollText text="Explore Fonts" />
                  <ArrowUpRight size={15} />
                </Link>

                <button
                  type="button"
                  onClick={copyContactEmail}
                  className="group h-12 px-5 border border-[var(--rule)] bg-[var(--surface-opaque)] backdrop-blur-sm text-[var(--ink)] hover:border-[var(--accent)] font-mono-tech text-xs inline-flex items-center gap-2.5 transition-colors cursor-pointer"
                >
                  {copiedEmail ? (
                    <>
                      <Check size={14} className="text-[var(--accent)]" />
                      <SlotRollText text="Email Copied" />
                    </>
                  ) : (
                    <>
                      <Copy size={14} className="text-[var(--ink-muted)]" />
                      <SlotRollText text={CONTACT_EMAIL} />
                    </>
                  )}
                </button>
              </div>
            </div>

            {/* Right Column (5 cols): Interactive Bezier Glyph Specimen (Exact "asli" Placement) */}
            <div className="lg:col-span-5 lg:pt-4">
              <BezierSpecimen />
            </div>
          </div>
        </div>
      </section>

      {/* 2. SCROLL-REACTIVE FONT CATALOG MARQUEE */}
      <ReactiveMarquee items={marqueeItems} />

      {/* 3. HANDPICKED FONTS — Exact Pinned Scroll-Aware Sequential Card Deck */}
      <section id="handpicked" className="border-b border-[var(--rule)]">
        <div className="w-full max-w-[1680px] mx-auto px-5 sm:px-8 lg:px-12 py-16 sm:py-24">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-6">
            <div>
              <span className="font-mono-tech text-xs uppercase tracking-wider text-[var(--accent)] block mb-3">
                01 / CURATED SELECTION
              </span>
              <h2 className="text-3xl sm:text-5xl font-medium tracking-[-0.03em] leading-[1.04]">
                Handpicked{' '}
                <span className="font-serif-display italic font-normal text-[var(--accent)]">
                  Fonts.
                </span>
              </h2>
            </div>

            <Link
              to="/fonts"
              className="group inline-flex items-center gap-2 font-mono-tech text-xs uppercase tracking-wider text-[var(--ink-secondary)] hover:text-[var(--accent)] transition-colors"
            >
              <SlotRollText text="View Full Catalog" />
              <ArrowUpRight size={14} />
            </Link>
          </div>

          {loading ? (
            <div className="mt-10 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-5">
              {[0, 1, 2, 3].map((i) => (
                <div
                  key={i}
                  className="h-[380px] border border-[var(--rule)] bg-[var(--surface)] animate-pulse"
                />
              ))}
            </div>
          ) : (
            <HandpickedCardDeck fonts={handpickedFonts} onTryFree={setTryFreeFont} />
          )}
        </div>
      </section>

      {/* 3.5 DUPLICATE STORE PROMOTION BANNER (Below Handpicked Fonts, with Scramble + Sheen) */}
      <HomePromoSection />

      {/* 4. COMPLETE ARCHIVE / FOUNDRY PROOF SHEET — Wrapped in 3D PerspectiveShowcase */}
      <section id="catalog" className="border-b border-[var(--rule)]">
        <div className="w-full max-w-[1680px] mx-auto px-5 sm:px-8 lg:px-12 py-16 sm:py-24">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-10">
            <div>
              <span className="font-mono-tech text-xs uppercase tracking-wider text-[var(--accent)] block mb-3">
                02 / FONT CATALOG
              </span>
              <h2 className="text-3xl sm:text-5xl font-medium tracking-[-0.03em] leading-[1.04]">
                Browse All{' '}
                <span className="font-serif-display italic font-normal text-[var(--accent)]">
                  Fonts.
                </span>
              </h2>
            </div>

            <Link
              to="/fonts"
              className="group inline-flex items-center gap-2 font-mono-tech text-xs uppercase tracking-wider text-[var(--ink-secondary)] hover:text-[var(--accent)] transition-colors"
            >
              <SlotRollText text="Browse All Releases" />
              <ArrowUpRight size={14} />
            </Link>
          </div>

          <PerspectiveShowcase>
            <FoundryProofSheet
              fonts={fonts}
              perPage={10}
              loading={loading}
              onTryFree={setTryFreeFont}
              title="Subqi Studio Catalog"
            />
          </PerspectiveShowcase>
        </div>
      </section>

      {/* 5. DIRECT COMMERCIAL LICENSING — Fast 1-by-1 Scroll-Aware Stagger Reveal (4 Cards) */}
      <section className="border-b border-[var(--rule)]">
        <div ref={pillarsRef} className="w-full max-w-[1680px] mx-auto px-5 sm:px-8 lg:px-12 py-16 sm:py-24">
          <div className="max-w-2xl mb-12">
            <span className="font-mono-tech text-xs uppercase tracking-wider text-[var(--accent)] block mb-3">
              03 / DIRECT COMMERCIAL LICENSING
            </span>
            <h2 className="text-3xl sm:text-5xl font-medium tracking-[-0.03em] leading-[1.06]">
              Built for working studios,{' '}
              <span className="font-serif-display italic font-normal text-[var(--accent)]">
                licensed directly.
              </span>
            </h2>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {LICENSING_PILLARS.map((pillar, idx) => {
              const Icon = pillar.icon;
              return (
                <div
                  key={pillar.code}
                  style={{
                    transitionDelay: pillarsVisible ? `${idx * 220}ms` : '0ms',
                  }}
                  className={`border border-[var(--rule)] bg-[var(--surface-opaque)] backdrop-blur-sm p-6 sm:p-7 flex flex-col justify-between gap-6 hover:border-[var(--accent)] transition-all duration-700 ease-[cubic-bezier(0.22,1,0.36,1)] will-change-transform ${
                    pillarsVisible
                      ? 'opacity-100 translate-y-0 scale-100'
                      : 'opacity-0 translate-y-12 scale-[0.97]'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="font-mono-tech text-[10px] uppercase tracking-wider text-[var(--accent)]">
                      {pillar.code}
                    </span>
                    <div className="w-9 h-9 border border-[var(--rule)] bg-[var(--canvas)] flex items-center justify-center text-[var(--accent)]">
                      <Icon size={16} />
                    </div>
                  </div>
                  <div>
                    <h3 className="text-lg font-medium tracking-[-0.02em] text-[var(--ink)]">
                      {pillar.title}
                    </h3>
                    <p className="mt-2.5 text-sm text-[var(--ink-secondary)] leading-relaxed">
                      {pillar.body}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* 6. VARIABLE FONT SYSTEM SHOWCASE — Royal Grande Variable */}
      <VariableRoyalGrandeSection font={royalGrandeFont} />

      {/* 7. LAYERED CHROMATIC SYSTEM SHOWCASE — Rotten Banquet (7 Registered Cuts) */}
      <LayeredRottenBanquetSection font={rottenBanquetFont} />

      {/* 8. EDITORIAL SCROLL MANIFESTO */}
      <ScrollManifesto />

      {/* 9. CONTOUR PRECISION & OPTICAL CRAFT (VectorTraceSlider + KerningLab) */}
      <section id="craft" className="border-b border-[var(--rule)]">
        <div className="w-full max-w-[1680px] mx-auto px-5 sm:px-8 lg:px-12 py-16 sm:py-24">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-6 mb-12">
            <div className="max-w-2xl">
              <span className="font-mono-tech text-xs uppercase tracking-wider text-[var(--accent)] block mb-3">
                06 / FONT CRAFTSMANSHIP
              </span>
              <h2 className="text-3xl sm:text-5xl font-medium tracking-[-0.03em] leading-[1.06]">
                Clean vector curves &amp;{' '}
                <span className="font-serif-display italic font-normal text-[var(--accent)]">
                  balanced spacing.
                </span>
              </h2>
            </div>

            <div className="flex items-center gap-2.5 shrink-0">
              <Link
                to={kovanovFont ? `/font/${getFontSlug(kovanovFont)}` : '/fonts'}
                className="group h-10 px-5 bg-[var(--accent)] text-[var(--on-accent)] hover:bg-[var(--accent-hover)] font-mono-tech text-xs font-semibold uppercase tracking-wider inline-flex items-center gap-1.5 transition-colors"
              >
                <SlotRollText text="Explore Kovanov" />
                <ArrowUpRight size={14} />
              </Link>
              {kovanovFont && (
                <button
                  type="button"
                  onClick={() => setTryFreeFont(kovanovFont)}
                  className="group h-10 px-4 border border-[var(--rule)] bg-[var(--surface)] text-[var(--ink-secondary)] hover:border-[var(--ink)] hover:text-[var(--ink)] font-mono-tech text-xs font-semibold uppercase tracking-wider inline-flex items-center justify-center transition-colors cursor-pointer"
                >
                  <SlotRollText text="Try Free" />
                </button>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <VectorTraceSlider />
            <KerningLab />
          </div>
        </div>
      </section>

      {/* 10. LICENSING WORKFLOW (Scroll-linked 4-Step Flow) */}
      <section id="process" className="border-b border-[var(--rule)]">
        <div ref={flowRef} className="w-full max-w-[1680px] mx-auto px-5 sm:px-8 lg:px-12 py-16 sm:py-24">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10">
            <div className="lg:col-span-4 lg:sticky lg:top-28 self-start">
              <span className="font-mono-tech text-xs uppercase tracking-wider text-[var(--accent)] block mb-3">
                07 / HOW LICENSING WORKS
              </span>
              <h2 className="text-3xl sm:text-4xl font-medium tracking-[-0.03em] leading-[1.06]">
                From concept pitch to{' '}
                <span className="font-serif-display italic font-normal text-[var(--accent)]">
                  commercial release.
                </span>
              </h2>
              <p className="mt-4 text-sm text-[var(--ink-secondary)] leading-relaxed">
                A streamlined direct-from-foundry purchase flow built so agencies, studios, and independent designers can test, license, and deploy in minutes.
              </p>

              {/* Progress indicator */}
              <div className="mt-8 hidden lg:block">
                <div className="h-[2px] w-full bg-[var(--rule)] overflow-hidden">
                  <div
                    className="h-full bg-[var(--accent)] transition-all duration-150"
                    style={{ width: `${Math.max(12, Math.round(flowProgress * 100))}%` }}
                  />
                </div>
                <div className="mt-2 font-mono-tech text-[10px] uppercase tracking-wider text-[var(--ink-muted)]">
                  04 Steps · Instant Fulfillment
                </div>
              </div>
            </div>

            <div className="lg:col-span-8 divide-y divide-[var(--rule)] border-y border-[var(--rule)] bg-[var(--surface-opaque)] backdrop-blur-sm">
              {PURCHASE_FLOW.map((item) => (
                <div
                  key={item.step}
                  className="p-6 sm:p-8 flex flex-col sm:flex-row gap-4 sm:gap-8 hover:bg-[var(--surface-subtle-opaque)] transition-colors"
                >
                  <div className="sm:w-32 shrink-0 flex sm:flex-col items-baseline sm:items-start gap-3 sm:gap-1">
                    <span className="font-serif-display italic text-3xl text-[var(--accent)] leading-none">
                      {item.step}
                    </span>
                    <span className="font-mono-tech text-[10px] uppercase tracking-widest text-[var(--ink-muted)]">
                      {item.tag}
                    </span>
                  </div>
                  <div className="flex-1">
                    <h3 className="text-xl font-medium tracking-[-0.02em] text-[var(--ink)]">
                      {item.title}
                    </h3>
                    <p className="mt-2 text-sm text-[var(--ink-secondary)] leading-relaxed">
                      {item.summary}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* 11. STORE PROMOTION BANNER (Scroll-Aware Scramble + Sheen; triggers Navbar Promo Auto-Collapse) */}
      <HomePromoSection />

      {/* Try Free Email Gate Modal */}
      {tryFreeFont && (
        <TryFreeModal font={tryFreeFont} onClose={() => setTryFreeFont(null)} />
      )}
    </div>
  );
};

export default Home;
