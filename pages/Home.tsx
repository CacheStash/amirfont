import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ArrowUpRight,
  ChevronLeft,
  ChevronRight,
  Grid2x2,
  List,
  ShieldCheck,
  Sparkles,
  Download,
  Layers,
} from 'lucide-react';
import { supabase } from '../lib/supabase';
import { setCachedFonts, setCachedPromos, getFontSlug } from '../utils/fontCache';
import { useElementScrollProgress } from '../hooks/useScrollProgress';
import { HeroHeadline } from '../components/editorial/HeroHeadline';
import { ReactiveMarquee } from '../components/editorial/ReactiveMarquee';
import { VariableRoyalGrandeSection } from '../components/editorial/VariableRoyalGrandeSection';
import { LayeredRottenBanquetSection } from '../components/editorial/LayeredRottenBanquetSection';
import { BezierSpecimen } from '../components/editorial/BezierSpecimen';
import { VectorTraceSlider } from '../components/editorial/VectorTraceSlider';
import { KerningLab } from '../components/editorial/KerningLab';
import { TryFreeModal } from '../components/editorial/TryFreeModal';
import { SlotRollText } from '../components/editorial/SlotRollText';
import { ScrollManifesto } from '../components/editorial/ScrollManifesto';
import HomePromoSection from '../components/HomePromoSection';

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
  const navigate = useNavigate();
  const [fonts, setFonts] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [proofView, setProofView] = useState<'card' | 'list'>('card');
  const [proofPage, setProofPage] = useState(1);
  const [tryFreeFont, setTryFreeFont] = useState<any | null>(null);

  const flowRef = useRef<HTMLDivElement | null>(null);
  const flowProgress = useElementScrollProgress(flowRef, 0);

  const PROOF_PER_PAGE = 10; // Max 10 cards (2 rows of 5) before auto-pagination

  useEffect(() => {
    const loadCatalog = async () => {
      try {
        const [fontsRes, promosRes] = await Promise.all([
          supabase.from('fonts').select('*').order('created_at', { ascending: false }),
          supabase.from('promotions').select('*').eq('is_active', true),
        ]);
        if (fontsRes.data) {
          setFonts(fontsRes.data);
          setCachedFonts(fontsRes.data);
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

  // Second hero capsule: Rotten Banquet preview image from Subqi's catalog
  const rottenBanquetCapsule = useMemo(() => {
    const rb = fonts.find((f) => String(f.name || '').toLowerCase().includes('rotten'));
    const img = rb?.preview_images?.[0];
    return img ? resolvePreviewUrl(img) || undefined : undefined;
  }, [fonts]);

  // Dynamic marquee names from Subqi's real catalog
  const marqueeNames = useMemo(() => {
    return fonts.map((f) => String(f.name || '').toUpperCase()).filter(Boolean);
  }, [fonts]);

  // Handpicked fonts (admin-selected via metadata.is_handpicked, fallback to top 4 flagship fonts)
  const handpickedFonts = useMemo(() => {
    const tagged = fonts.filter((f) => Boolean(f.metadata?.is_handpicked));
    if (tagged.length > 0) return tagged.slice(0, 6);
    const preferredOrder = ['rotten banquet', 'royal grande', 'kovanov', 'bilgosia'];
    const prioritized = preferredOrder
      .map((name) => fonts.find((f) => String(f.name || '').toLowerCase().includes(name)))
      .filter(Boolean);
    if (prioritized.length >= 4) return prioritized.slice(0, 4);
    const seen = new Set(prioritized.map((f: any) => f.id));
    const rest = fonts.filter((f) => !seen.has(f.id));
    return [...prioritized, ...rest].slice(0, 4);
  }, [fonts]);

  const totalProofPages = Math.max(1, Math.ceil(fonts.length / PROOF_PER_PAGE));
  const paginatedProofFonts = useMemo(() => {
    const start = (proofPage - 1) * PROOF_PER_PAGE;
    return fonts.slice(start, start + PROOF_PER_PAGE);
  }, [fonts, proofPage]);

  return (
    <div className="bg-[var(--canvas)] text-[var(--ink)] relative">
      {/* 1. EDITORIAL HERO (with signature architectural grid-bg) */}
      <section className="relative border-b border-[var(--rule)] overflow-x-clip grid-bg">
        <div className="max-w-[1440px] mx-auto px-5 sm:px-8 lg:px-12 pt-16 sm:pt-24 pb-16 sm:pb-24">
          <div className="flex flex-wrap items-center justify-between gap-4 mb-10 font-mono-tech text-xs text-[var(--ink-muted)] uppercase tracking-wider">
            <span className="inline-flex items-center gap-2">
              <span className="w-2 h-2 rounded-full bg-[var(--accent)]" />
              Subqi Studio · Independent Type Foundry
            </span>
            <span>{fonts.length > 0 ? `${fonts.length} Commercial Families` : 'Display · Editorial · Variable'}</span>
          </div>

          <HeroHeadline secondCapsuleSrc={rottenBanquetCapsule} />

          <div className="mt-12 pt-8 border-t border-[var(--rule)] flex flex-col md:flex-row md:items-end justify-between gap-8">
            <p className="text-base sm:text-lg text-[var(--ink-secondary)] max-w-2xl leading-relaxed">
              Distinctive display, editorial, layered chromatic, and variable typefaces engineered for brand identities, packaging, and digital products — licensed directly from the foundry with full OpenType features.
            </p>

            <div className="flex flex-wrap items-center gap-3 shrink-0">
              <Link
                to="/fonts"
                className="group h-12 px-6 bg-[var(--accent)] text-[var(--on-accent)] hover:bg-[var(--accent-hover)] font-mono-tech text-xs font-semibold uppercase tracking-wider inline-flex items-center gap-2 transition-colors"
              >
                <SlotRollText text="Explore All Fonts" />
                <ArrowUpRight size={15} />
              </Link>
              <a
                href="#handpicked"
                className="group h-12 px-6 border border-[var(--rule)] bg-[var(--surface)] hover:border-[var(--ink)] text-[var(--ink)] font-mono-tech text-xs uppercase tracking-wider inline-flex items-center gap-2 transition-colors"
              >
                <SlotRollText text="Handpicked" hoverColorClass="text-[var(--accent)]" />
              </a>
            </div>
          </div>
        </div>
      </section>

      {/* 2. DYNAMIC FONT NAME MARQUEE */}
      <ReactiveMarquee items={marqueeNames} />

      {/* 3. HANDPICKED FONTS (PANGRAM-STYLE CARDS WITH HOVER ZOOM + BLUR + SLOT-ROLL TITLE) */}
      <section id="handpicked" className="border-b border-[var(--rule)] scroll-mt-20">
        <div className="max-w-[1440px] mx-auto px-5 sm:px-8 lg:px-12 py-20 sm:py-28">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-10 border-b border-[var(--rule)]">
            <div>
              <span className="font-mono-tech text-xs uppercase tracking-wider text-[var(--accent)] block mb-2">
                Curated Selection
              </span>
              <h2 className="text-3xl sm:text-5xl font-medium tracking-[-0.03em] leading-[1.05]">
                Handpicked{' '}
                <span className="font-serif-display italic font-normal text-[var(--accent)]">Fonts</span>
              </h2>
            </div>
            <Link
              to="/fonts"
              className="group font-mono-tech text-xs uppercase tracking-wider text-[var(--ink-secondary)] hover:text-[var(--ink)] inline-flex items-center gap-1.5"
            >
              <SlotRollText text="View Complete Catalog" hoverColorClass="text-[var(--accent)]" />
              <ArrowUpRight size={14} />
            </Link>
          </div>

          {loading ? (
            <div className="mt-10 grid grid-cols-1 md:grid-cols-2 gap-6">
              {[0, 1, 2, 3].map((n) => (
                <div key={n} className="aspect-[16/10] bg-[var(--surface)] border border-[var(--rule)] animate-pulse" />
              ))}
            </div>
          ) : (
            <div className="mt-10 grid grid-cols-1 md:grid-cols-2 gap-6">
              {handpickedFonts.map((font) => {
                const imgUrl = resolvePreviewUrl(font.preview_images?.[0]);
                const slug = getFontSlug(font);
                const badge = getFontBadge(font);
                const styleCount = Array.isArray(font.font_files) ? font.font_files.length : 1;

                return (
                  <div
                    key={font.id}
                    className="group relative aspect-[16/10] overflow-hidden border border-[var(--rule)] bg-[#111110] flex flex-col justify-between p-6 sm:p-8"
                  >
                    {/* Preview Background Image with Hover Zoom + Blur */}
                    {imgUrl && (
                      <img
                        src={imgUrl}
                        alt={`${font.name} specimen`}
                        loading="lazy"
                        className="absolute inset-0 w-full h-full object-cover transition-all duration-700 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:scale-105 group-hover:blur-[2px]"
                      />
                    )}
                    {/* Dark Scrim for High-Contrast Text Readability */}
                    <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/45 to-black/30 group-hover:from-black/90 group-hover:via-black/55 transition-colors duration-500" />

                    {/* Top Row: Badge + Style Count + Starting Price */}
                    <div className="relative z-10 flex items-center justify-between gap-3">
                      <div className="flex items-center gap-2">
                        {badge && (
                          <span className={`px-2.5 py-0.5 font-mono-tech text-[10px] font-semibold uppercase tracking-widest ${badgeTone(badge)}`}>
                            {badge}
                          </span>
                        )}
                        <span className="px-2.5 py-0.5 bg-black/55 backdrop-blur-sm border border-white/20 text-white/90 font-mono-tech text-[10px] uppercase tracking-wider">
                          {styleCount} {styleCount === 1 ? 'Style' : 'Styles'}
                        </span>
                      </div>
                      <span className="px-2.5 py-0.5 bg-black/55 backdrop-blur-sm border border-white/20 text-white font-mono-tech text-[11px]">
                        From ${font.price || 22}
                      </span>
                    </div>

                    {/* Bottom Row: Kinetic Slot-Roll Font Title + Explore / Try Free */}
                    <div className="relative z-10 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
                      <Link to={`/font/${slug}`} className="min-w-0 max-w-full overflow-hidden">
                        <h3 className="text-2xl sm:text-3xl xl:text-4xl font-medium tracking-[-0.03em] text-white leading-none capitalize">
                          <SlotRollText text={font.name} hoverColorClass="text-[#6c9eff]" />
                        </h3>
                      </Link>

                      <div className="flex items-center gap-2 shrink-0">
                        <Link
                          to={`/font/${slug}`}
                          className="group/btn h-10 px-4 bg-white text-[#0d0d0c] hover:bg-[#4d88ff] hover:text-white font-mono-tech text-[11px] font-semibold uppercase tracking-wider inline-flex items-center gap-1.5 transition-colors"
                        >
                          <SlotRollText text="Explore" />
                          <ArrowUpRight size={13} />
                        </Link>
                        <button
                          type="button"
                          onClick={() => setTryFreeFont(font)}
                          className="group/btn h-10 px-4 border border-white/45 bg-black/45 backdrop-blur-sm text-white hover:bg-white hover:text-[#0d0d0c] font-mono-tech text-[11px] uppercase tracking-wider inline-flex items-center gap-1.5 transition-colors cursor-pointer"
                        >
                          <SlotRollText text="Try Free" />
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </section>

      {/* 4. FOUNDRY PROOF SHEET (CARD VIEW / LIST VIEW — NO LIVE TESTER, MAX 10 CARDS / 2 ROWS + AUTO PAGINATION) */}
      <section id="catalog" className="border-b border-[var(--rule)] scroll-mt-20">
        <div className="max-w-[1440px] mx-auto px-5 sm:px-8 lg:px-12 py-20 sm:py-28">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 pb-8 border-b border-[var(--rule)]">
            <div>
              <span className="font-mono-tech text-xs uppercase tracking-wider text-[var(--accent)] block mb-2">
                Foundry Proof Sheet
              </span>
              <h2 className="text-3xl sm:text-5xl font-medium tracking-[-0.03em] leading-[1.05]">
                Complete{' '}
                <span className="font-serif-display italic font-normal text-[var(--accent)]">Archive</span>
              </h2>
            </div>

            <div className="flex items-center gap-2">
              <div className="inline-flex border border-[var(--rule)] bg-[var(--surface)] p-0.5">
                <button
                  type="button"
                  onClick={() => setProofView('card')}
                  className={`h-9 px-3.5 font-mono-tech text-xs uppercase tracking-wider inline-flex items-center gap-1.5 transition-colors cursor-pointer ${
                    proofView === 'card'
                      ? 'bg-[var(--ink)] text-[var(--canvas)]'
                      : 'text-[var(--ink-secondary)] hover:text-[var(--ink)]'
                  }`}
                >
                  <Grid2x2 size={13} /> Card
                </button>
                <button
                  type="button"
                  onClick={() => setProofView('list')}
                  className={`h-9 px-3.5 font-mono-tech text-xs uppercase tracking-wider inline-flex items-center gap-1.5 transition-colors cursor-pointer ${
                    proofView === 'list'
                      ? 'bg-[var(--ink)] text-[var(--canvas)]'
                      : 'text-[var(--ink-secondary)] hover:text-[var(--ink)]'
                  }`}
                >
                  <List size={13} /> List
                </button>
              </div>
            </div>
          </div>

          {proofView === 'card' ? (
            <div className="mt-8 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
              {paginatedProofFonts.map((font) => {
                const imgUrl = resolvePreviewUrl(font.preview_images?.[0]);
                const slug = getFontSlug(font);
                const badge = getFontBadge(font);
                const styleCount = Array.isArray(font.font_files) ? font.font_files.length : 1;

                return (
                  <div
                    key={font.id}
                    className="group border border-[var(--rule)] bg-[var(--surface)] hover:border-[var(--ink)] transition-colors flex flex-col justify-between overflow-hidden"
                  >
                    <Link to={`/font/${slug}`} className="block relative aspect-[4/3] bg-[var(--surface-subtle)] overflow-hidden border-b border-[var(--rule)]">
                      {imgUrl ? (
                        <img
                          src={imgUrl}
                          alt={font.name}
                          loading="lazy"
                          className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
                        />
                      ) : (
                        <div className="w-full h-full flex items-center justify-center font-medium text-xl text-[var(--ink-muted)]">
                          {font.name}
                        </div>
                      )}
                      {badge && (
                        <span className={`absolute top-2.5 left-2.5 px-2 py-0.5 font-mono-tech text-[9px] font-semibold uppercase tracking-widest ${badgeTone(badge)}`}>
                          {badge}
                        </span>
                      )}
                    </Link>

                    <div className="p-4 flex flex-col justify-between flex-1 gap-4">
                      <div>
                        <div className="flex items-start justify-between gap-2">
                          <Link to={`/font/${slug}`} className="text-base font-medium text-[var(--ink)] hover:text-[var(--accent)] transition-colors leading-snug">
                            {font.name}
                          </Link>
                          <span className="font-mono-tech text-xs text-[var(--ink-secondary)] shrink-0">
                            ${font.price || 22}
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
                          className="h-9 px-2.5 border border-[var(--rule)] hover:border-[var(--ink)] font-mono-tech text-[10px] uppercase text-[var(--ink-secondary)] hover:text-[var(--ink)] transition-colors cursor-pointer"
                          title="Try Free Personal Demo"
                        >
                          Try
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="mt-8 border border-[var(--rule)] bg-[var(--surface)] divide-y divide-[var(--rule)]">
              {paginatedProofFonts.map((font) => {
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

          {/* AUTO-PAGINATION (ONLY WHEN > 10 FONTS) */}
          {fonts.length > PROOF_PER_PAGE && (
            <div className="mt-8 flex flex-wrap items-center justify-between gap-4 pt-6 border-t border-[var(--rule)]">
              <span className="font-mono-tech text-xs text-[var(--ink-muted)]">
                Showing {(proofPage - 1) * PROOF_PER_PAGE + 1}–{Math.min(proofPage * PROOF_PER_PAGE, fonts.length)} of {fonts.length} typefaces
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={proofPage === 1}
                  onClick={() => setProofPage((p) => Math.max(1, p - 1))}
                  className="h-9 px-3 border border-[var(--rule)] bg-[var(--surface)] hover:border-[var(--ink)] disabled:opacity-30 inline-flex items-center gap-1 font-mono-tech text-xs cursor-pointer"
                >
                  <ChevronLeft size={14} /> Prev
                </button>
                <span className="font-mono-tech text-xs px-2 text-[var(--ink-secondary)]">
                  {proofPage} / {totalProofPages}
                </span>
                <button
                  type="button"
                  disabled={proofPage === totalProofPages}
                  onClick={() => setProofPage((p) => Math.min(totalProofPages, p + 1))}
                  className="h-9 px-3 border border-[var(--rule)] bg-[var(--surface)] hover:border-[var(--ink)] disabled:opacity-30 inline-flex items-center gap-1 font-mono-tech text-xs cursor-pointer"
                >
                  Next <ChevronRight size={14} />
                </button>
              </div>
            </div>
          )}
        </div>
      </section>

      {/* 5. DIRECT FOUNDRY LICENSING ADVANTAGES (ZERO EXTERNAL MARKETPLACE NAMES) */}
      <section className="border-b border-[var(--rule)] bg-[var(--surface)]">
        <div className="max-w-[1440px] mx-auto px-5 sm:px-8 lg:px-12 py-16">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {[
              {
                icon: ShieldCheck,
                title: 'Direct Commercial Licensing',
                desc: 'Clear additive tiers for Print, Web, Social, App, Broadcast, Logo, and Corporate with an official PDF/TXT certificate.',
              },
              {
                icon: Layers,
                title: 'Full OpenType & Alternates',
                desc: 'Every commercial family ships complete with ligatures, stylistic sets, multilingual Latin support, and clean vector curves.',
              },
              {
                icon: Sparkles,
                title: 'VIP FontCanvas Studio Access',
                desc: 'Every paid order automatically unlocks your licensed typefaces and pro export features inside Subqi FontCanvas Studio.',
              },
              {
                icon: Download,
                title: 'Instant Worldwide Delivery',
                desc: 'Immediate browser ZIP download upon checkout plus permanent 24/7 re-download access from your User Dashboard.',
              },
            ].map((item) => {
              const Icon = item.icon;
              return (
                <div key={item.title} className="p-5 border border-[var(--rule)] bg-[var(--canvas)] space-y-2.5">
                  <Icon size={18} className="text-[var(--accent)]" />
                  <h3 className="text-sm font-semibold text-[var(--ink)]">{item.title}</h3>
                  <p className="text-xs text-[var(--ink-secondary)] leading-relaxed">{item.desc}</p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* 6. ROYAL GRANDE VARIABLE SHOWCASE */}
      <VariableRoyalGrandeSection />

      {/* 7. ROTTEN BANQUET 7-LAYER 3D PERSPECTIVE SHOWCASE */}
      <LayeredRottenBanquetSection />

      {/* 7B. SCROLL-REVEALING SUBQI PRODUCT MANIFESTO */}
      <ScrollManifesto />

      {/* 8. CONTOUR PRECISION & OPTICAL CRAFT */}
      <section id="craft" className="border-b border-[var(--rule)] scroll-mt-16">
        <div className="max-w-[1440px] mx-auto px-5 sm:px-8 lg:px-12 py-20 sm:py-28 space-y-12">
          <div className="pb-8 border-b border-[var(--rule)] max-w-3xl">
            <span className="font-mono-tech text-xs uppercase tracking-wider text-[var(--accent)] block mb-2">
              Vector Engineering
            </span>
            <h2 className="text-3xl sm:text-5xl font-medium tracking-[-0.03em] leading-[1.05]">
              Contour Precision &amp;{' '}
              <span className="font-serif-display italic font-normal text-[var(--accent)]">Optical Craft</span>
            </h2>
            <p className="mt-4 text-sm sm:text-base text-[var(--ink-secondary)] leading-relaxed">
              Every Subqi Studio release is engineered with strict extrema points, smooth cubic Bezier transitions, and hand-tuned OpenType kerning tables built for both micro UI sizes and monumental print.
            </p>
          </div>

          <BezierSpecimen />

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <VectorTraceSlider />
            <KerningLab />
          </div>
        </div>
      </section>

      {/* 9. LICENSING WORKFLOW (REPLACING CV / TRAJECTORY) */}
      <section id="workflow" className="border-b border-[var(--rule)] scroll-mt-16">
        <div className="max-w-[1440px] mx-auto px-5 sm:px-8 lg:px-12 py-20 sm:py-28">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-12">
            <div className="lg:col-span-5 lg:sticky lg:top-28 lg:self-start space-y-5">
              <span className="font-mono-tech text-xs uppercase tracking-wider text-[var(--accent)] block">
                How Licensing Works
              </span>
              <h2 className="text-3xl sm:text-5xl font-medium tracking-[-0.03em] leading-[1.05]">
                From first pitch to{' '}
                <span className="font-serif-display italic font-normal text-[var(--accent)]">final release.</span>
              </h2>
              <p className="text-sm sm:text-base text-[var(--ink-secondary)] leading-relaxed">
                Whether you are prototyping a brand identity or deploying across global broadcast and apps, licensing from Subqi Studio takes under two minutes.
              </p>
              <div className="pt-2 flex flex-wrap gap-3">
                <button
                  type="button"
                  onClick={() => navigate('/fonts')}
                  className="group h-11 px-5 bg-[var(--ink)] text-[var(--canvas)] hover:bg-[var(--accent)] hover:text-[var(--on-accent)] font-mono-tech text-xs font-semibold uppercase tracking-wider inline-flex items-center gap-2 transition-colors cursor-pointer"
                >
                  <SlotRollText text="Browse Typefaces" />
                  <ArrowUpRight size={14} />
                </button>
                <Link
                  to="/license"
                  className="group h-11 px-5 border border-[var(--rule)] bg-[var(--surface)] hover:border-[var(--ink)] font-mono-tech text-xs uppercase tracking-wider inline-flex items-center gap-2 transition-colors"
                >
                  <SlotRollText text="Read License Terms" hoverColorClass="text-[var(--accent)]" />
                </Link>
              </div>
            </div>

            <div
              ref={flowRef}
              className="lg:col-span-7 divide-y divide-[var(--rule)] border-t lg:border-t-0 lg:border-l border-[var(--rule)] lg:pl-12 relative"
            >
              <div
                aria-hidden="true"
                style={{ height: `${Math.min(100, Math.round(flowProgress * 115))}%` }}
                className="hidden lg:block absolute top-0 left-[-1px] w-[2px] bg-[var(--accent)] transition-[height] duration-150 ease-out"
              />

              {PURCHASE_FLOW.map((item, idx) => {
                const lit = flowProgress >= idx * 0.22;
                return (
                  <article
                    key={item.step}
                    className={`py-8 first:pt-0 transition-all duration-500 ${
                      lit ? 'opacity-100 translate-x-0' : 'opacity-45 translate-x-2'
                    }`}
                  >
                    <div className="flex items-baseline justify-between gap-2">
                      <span className="font-mono-tech text-base font-medium text-[var(--accent)]">
                        {item.step}
                      </span>
                      <span className="font-mono-tech text-xs text-[var(--ink-muted)] uppercase tracking-wider">
                        {item.tag}
                      </span>
                    </div>
                    <h3 className="mt-3 text-2xl font-medium tracking-tight text-[var(--ink)]">
                      {item.title}
                    </h3>
                    <p className="mt-3 text-sm sm:text-base text-[var(--ink-secondary)] leading-relaxed">
                      {item.summary}
                    </p>
                  </article>
                );
              })}
            </div>
          </div>
        </div>
      </section>

      {/* 10. PROMO SECTION ABOVE FOOTER (AUTO-COLLAPSES TOP NAVBAR PROMO BAR) */}
      <HomePromoSection />

      {/* 1-FIELD EMAIL GATE TRY FREE MODAL */}
      <TryFreeModal font={tryFreeFont} onClose={() => setTryFreeFont(null)} />
    </div>
  );
};

export default Home;
