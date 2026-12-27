import React, { useState, useEffect, useMemo } from 'react';
import { useParams, Link, useNavigate, useLocation } from 'react-router-dom';
import { supabase } from '../lib/supabase';
import { getCanvasUrlWithSession } from '../lib/canvasSession';
import TypeTester from '../components/TypeTester';
import { useCart } from '../context/CartContext';
import { getCachedFontByIdOrSlug, getCachedPromos, getFontSlug } from '../utils/fontCache';
import { ChevronLeft, ChevronDown } from 'lucide-react';
import { InlineLicenseConfigurator } from '../components/editorial/InlineLicenseConfigurator';
import { TryFreeModal } from '../components/editorial/TryFreeModal';
import { SlotRollText } from '../components/editorial/SlotRollText';
import { PreviewCardDeck } from '../components/editorial/PreviewCardDeck';
import { FontDetailSmartShowcase } from '../components/editorial/FontDetailSmartShowcase';
import { SubqiPolygonalLoader } from '../components/SubqiPolygonalLoader';
import { PerspectiveShowcase } from '../components/editorial/PerspectiveShowcase';

const resolvePreviewUrl = (filename: string, version?: number | string) => {
  if (!filename) return null;
  if (filename.startsWith('http')) return filename;
  const v = version ? `?v=${version}` : '';
  return `/api/images/${filename}${v}`;
};

const FontDetail: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const initialCachedFont = useMemo(() => getCachedFontByIdOrSlug(id || ''), [id]);
  const [font, setFont] = useState<any>(initialCachedFont);
  const navigate = useNavigate();
  const location = useLocation();
  const { openConfigurator } = useCart(); 
  const [promos, setPromos] = useState<any[]>(() => getCachedPromos());
  const [loading, setLoading] = useState(!initialCachedFont);
  const [isAdmin, setIsAdmin] = useState(false);
  const [affiliateCode, setAffiliateCode] = useState('');
  const [affiliateCopied, setAffiliateCopied] = useState(false);
  const [showTryFree, setShowTryFree] = useState(false);
  const [testingMode, setTestingMode] = useState<'trial' | 'paid' | null>(null);

  const handleAdminTestDownload = async (mode: 'trial' | 'paid') => {
    if (!font?.id || testingMode) return;
    setTestingMode(mode);
    try {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session?.access_token) {
        alert('Admin session expired. Please sign in again.');
        return;
      }
      const res = await fetch(`/api/admin/download-font-zip?id=${encodeURIComponent(font.id)}&mode=${mode}`, {
        headers: { Authorization: `Bearer ${session.access_token}` }
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({} as any));
        alert(`Test ${mode.toUpperCase()} download failed: ${err?.message || err?.error || `HTTP ${res.status}`}`);
        return;
      }
      const source = res.headers.get('X-Test-Source') || 'r2-zip';
      const blob = await res.blob();
      const dlUrl = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = dlUrl;
      const slug = String(font.name || 'Font').trim().replace(/\s+/g, '_');
      a.download = `SQ_${slug}_${mode === 'trial' ? 'Trial' : 'Paid'}_TEST.zip`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(dlUrl);
      console.log(`[Admin Godmode] ${mode} download OK (${source}, ${blob.size} bytes)`);
    } catch (e: any) {
      alert(`Test ${mode.toUpperCase()} download error: ${e?.message || e}`);
    } finally {
      setTestingMode(null);
    }
  };

  // Always start at the top of FontDetail on navigation (prevents mobile scroll-anchoring into #buy)
  useEffect(() => {
    if (!location.hash) {
      window.scrollTo({ top: 0, left: 0, behavior: 'instant' as ScrollBehavior });
      document.documentElement.scrollTop = 0;
    }
  }, [id, font?.id, location.hash]);

  useEffect(() => {
    if (initialCachedFont) {
      setFont(initialCachedFont);
      setLoading(false);
    } else {
      setFont(null);
      setLoading(true);
    }
    fetchData();
  }, [id]);

  // Canonical URL Enforcer: Automatically upgrade /font/[uuid] to SEO-friendly /font/[slug] in address bar
  useEffect(() => {
    if (font && font.name) {
      const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id || '');
      if (isUuid && font.id === id) {
        const slug = getFontSlug(font);
        if (slug) {
          navigate(`/font/${slug}${location.search}`, { replace: true });
        }
      }
    }
  }, [font, id, navigate, location.search]);

  const fetchData = async () => {
    if (!initialCachedFont && !font) {
      setLoading(true);
    }
    const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id || '');
    let fontQuery = supabase.from('fonts').select('*');
    if (isUuid) {
      fontQuery = fontQuery.eq('id', id);
    } else {
      const cleanName = (id || '').replace(/-/g, ' ').trim();
      fontQuery = fontQuery.ilike('name', cleanName);
    }

    const [fontRes, promosRes, { data: { session } }] = await Promise.all([
      fontQuery.maybeSingle(),
      supabase.from('promotions').select('*').eq('is_active', true),
      supabase.auth.getSession()
    ]);
    
    if (fontRes.data) setFont(fontRes.data);
    if (promosRes.data) setPromos(promosRes.data);

    if (session?.user) {
      const [{ data: adminCheck }, { data: affData }] = await Promise.all([
        supabase.from('fontadmin').select('id').eq('id', session.user.id).maybeSingle(),
        supabase.from('affiliates').select('affiliate_code').eq('user_id', session.user.id).maybeSingle()
      ]);
      if (adminCheck) setIsAdmin(true);
      if (affData) setAffiliateCode(affData.affiliate_code);
    }

    setLoading(false);
  };

  const activePromo = useMemo(() => {
    if (!font) return null;
    const now = new Date();
    return promos.find(p => {
      const start = new Date(p.start_date);
      const end = new Date(p.end_date);
      const fontIds = typeof p.font_ids === 'string' ? JSON.parse(p.font_ids) : (p.font_ids || []);
      return now >= start && now <= end && (p.type === 'global' || fontIds.includes(font.id));
    });
  }, [font, promos]);

  const calculateDaysLeft = (endDate: string) => {
    const diff = new Date(endDate).getTime() - new Date().getTime();
    const days = Math.ceil(diff / (1000 * 3600 * 24));
    return days <= 0 ? "Ends today" : `${days} day${days > 1 ? 's' : ''} left`;
  };

  const basePrice = font?.price || 25;
  const styleCount = Array.isArray(font?.font_files) ? font.font_files.length : 1;
  const discountPrice = activePromo ? (basePrice * (1 - (activePromo.discount_percent / 100))).toFixed(0) : basePrice;
  const tags = Array.isArray(font?.tags) ? font.tags : (typeof font?.tags === 'string' ? font.tags.split(',') : []);
  const fontPreviews = Array.isArray(font?.preview_images) ? font.preview_images : [];

  // Dynamic SEO Title & Schema.org Product Structured Data injection (Must execute before any early returns to obey React hook rules)
  useEffect(() => {
    if (!font?.name) return;

    const originalTitle = document.title;
    const seoTagline = typeof font?.metadata?.seo_tagline === 'string' ? font.metadata.seo_tagline.trim() : '';
    document.title = seoTagline
      ? `${font.name} — ${seoTagline} | Subqi Studio`
      : `${font.name} Font Family — Official Commercial Typeface | Subqi Studio`;

    const scriptId = 'subqi-font-product-jsonld';
    let scriptTag = document.getElementById(scriptId) as HTMLScriptElement | null;
    if (!scriptTag) {
      scriptTag = document.createElement('script');
      scriptTag.id = scriptId;
      scriptTag.type = 'application/ld+json';
      document.head.appendChild(scriptTag);
    }

    const currentUrl = window.location.href.split('?')[0];
    const primaryImage = fontPreviews.length > 0 ? resolvePreviewUrl(fontPreviews[0], font?.metadata?.preview_version) : null;
    const absoluteImage = primaryImage?.startsWith('http') 
      ? primaryImage 
      : (primaryImage ? `${window.location.origin}${primaryImage}` : undefined);

    const productSchema = {
      "@context": "https://schema.org",
      "@type": "Product",
      "name": `${font.name} Typeface`,
      "description": font.description || (seoTagline ? `${font.name}: ${seoTagline}. Designed by Amir Subqi Setiaji.` : `${font.name} digital font family designed by Amir Subqi Setiaji.`),
      "image": absoluteImage,
      "brand": {
        "@type": "Brand",
        "name": "Subqi Studio"
      },
      "creator": {
        "@type": "Person",
        "name": "Amir Subqi Setiaji",
        "url": "https://subqi.com"
      },
      "offers": {
        "@type": "Offer",
        "price": discountPrice || basePrice,
        "priceCurrency": "USD",
        "priceValidUntil": "2027-12-31",
        "availability": "https://schema.org/InStock",
        "url": currentUrl,
        "seller": {
          "@type": "Organization",
          "name": "Subqi Studio Type Foundry",
          "url": "https://subqi.com"
        }
      },
      "category": "Digital Typography / Desktop & Web Font"
    };

    scriptTag.textContent = JSON.stringify(productSchema);

    return () => {
      document.title = originalTitle;
      const el = document.getElementById(scriptId);
      if (el) el.remove();
    };
  }, [font, basePrice, discountPrice, fontPreviews]);

  if (loading) return <SubqiPolygonalLoader label="Loading Font Details" />;
  if (!font || (font.metadata?.is_draft && !isAdmin)) return <div className="p-20 text-center uppercase font-bold">Font not found.</div>;

  return (
    <div className="relative z-10 text-[var(--ink)] font-sans min-h-screen bg-transparent overflow-x-clip">
      {isAdmin && (
        <div className={`w-full px-5 py-2.5 font-mono-tech text-[11px] font-bold uppercase tracking-widest border-b flex flex-wrap items-center justify-center gap-3 ${font.metadata?.is_draft ? 'bg-amber-500 text-black border-black' : 'bg-[var(--surface-subtle)] text-[var(--ink)] border-[var(--rule)]'}`}>
          <span>
            {font.metadata?.is_draft
              ? 'Draft Preview — Hidden from Public Catalog'
              : 'Admin Mode — Direct Download Verification'}
          </span>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={testingMode !== null}
              onClick={() => handleAdminTestDownload('trial')}
              className={`px-3 py-1 text-[10px] font-bold uppercase border cursor-pointer disabled:opacity-50 transition-colors ${font.metadata?.is_draft ? 'border-black bg-black text-white hover:bg-black/80' : 'border-[var(--rule)] bg-[var(--surface)] text-[var(--ink)] hover:border-[var(--accent)]'}`}
            >
              {testingMode === 'trial' ? 'Testing Trial...' : 'Test Trial ZIP (No Sub)'}
            </button>
            <button
              type="button"
              disabled={testingMode !== null}
              onClick={() => handleAdminTestDownload('paid')}
              className={`px-3 py-1 text-[10px] font-bold uppercase border cursor-pointer disabled:opacity-50 transition-colors ${font.metadata?.is_draft ? 'border-black bg-white text-black hover:bg-black/10' : 'border-[var(--accent)] bg-[var(--accent)] text-[var(--on-accent)] hover:opacity-90'}`}
            >
              {testingMode === 'paid' ? 'Testing Paid...' : 'Test Paid ZIP (No Pay)'}
            </button>
          </div>
        </div>
      )}
      {/* 1. CLEAN EDITORIAL HEADER (NO GRID-BG, PIXEL-ALIGNED WITH TYPETESTER CONTAINER) */}
      <header className="relative w-full border-b border-[var(--rule)] bg-transparent overflow-hidden">
        <div className="w-full max-w-[1680px] mx-auto px-5 sm:px-8 lg:px-12 grid grid-cols-1 lg:grid-cols-[1fr_340px] relative z-10">
          <div className="py-12 md:py-16 lg:pr-10 flex flex-col justify-center border-b lg:border-b-0 lg:border-r border-[var(--rule)] text-left">
            <span className="font-mono-tech text-xs text-[var(--accent)] uppercase tracking-[0.22em] block mb-4">
              Typeface Details · Subqi Studio
            </span>
            <h1 className="text-5xl sm:text-7xl lg:text-8xl font-medium tracking-[-0.04em] leading-[0.95] text-[var(--ink)] break-words">
              {font.name}
            </h1>
            {typeof font.metadata?.seo_tagline === 'string' && font.metadata.seo_tagline.trim() && (
              <p className="text-base sm:text-lg lg:text-xl font-normal text-[var(--ink-secondary)] mt-3 leading-snug max-w-2xl">
                {font.metadata.seo_tagline.trim()}
              </p>
            )}
            <span className="block font-mono-tech text-xs sm:text-sm uppercase tracking-widest mt-5 text-[var(--ink-secondary)]">
              {styleCount} {styleCount === 1 ? 'Style' : 'Styles'} Available
              {activePromo && ` · ${activePromo.name} (${activePromo.discount_percent}% OFF)`}
            </span>
          </div>

          <div className="flex flex-col justify-center py-8 lg:py-12 lg:pl-10 items-stretch lg:items-end gap-3">
            <button 
              onClick={() => {
                document.getElementById('buy')?.scrollIntoView({ behavior: 'smooth' });
              }}
              className="group w-full bg-[var(--accent)] text-[var(--on-accent)] px-6 py-4 text-xs font-mono-tech font-semibold uppercase tracking-widest border border-[var(--accent)] hover:bg-[var(--accent-hover)] transition-colors flex items-center justify-center gap-3 cursor-pointer"
            >
              <SlotRollText text="Buy License" />
              <span className="w-px h-3.5 bg-current opacity-35" aria-hidden="true" />
              <span className="opacity-95">From ${discountPrice || basePrice}</span>
            </button>
            <p className="w-full text-[10px] font-mono-tech text-[var(--ink-muted)] text-center leading-snug normal-case">
              Commercial License · VIP Canvas Studio Access
            </p>
            <button 
              onClick={() => setShowTryFree(true)}
              className="group w-full bg-[var(--surface-opaque)] text-[var(--ink)] border border-[var(--rule)] px-6 py-3.5 text-[11px] font-mono-tech font-medium uppercase tracking-widest hover:border-[var(--ink)] transition-colors flex items-center justify-center cursor-pointer"
            >
              <SlotRollText text="Try Free (Personal)" hoverColorClass="text-[var(--accent)]" />
            </button>

            <button 
              onClick={() => navigate(-1)} 
              className="group w-full bg-transparent text-[var(--ink-secondary)] border border-[var(--rule)] px-6 py-3 text-[11px] font-mono-tech uppercase tracking-widest hover:border-[var(--ink)] hover:text-[var(--ink)] transition-colors flex items-center justify-center gap-2 cursor-pointer"
            >
              <ChevronLeft size={14} /> <SlotRollText text="Back to Catalog" />
            </button>
          </div>
        </div>
      </header>

      {/* AFFILIATE BAR (Active Affiliate Session) */}
      {Boolean(affiliateCode) && (
        <div className="w-full border-b border-[var(--rule)] bg-[var(--surface)] px-6 py-3 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs font-mono-tech relative z-20">
          <div className="flex items-center gap-2">
            <span className="uppercase tracking-wider text-[var(--ink-muted)] text-[10px]">Partner Link:</span>
            <code className="font-semibold text-[var(--accent)]">{`${window.location.origin}/c/${affiliateCode}/${font.id}`}</code>
          </div>
          <button 
            onClick={() => {
              navigator.clipboard.writeText(`${window.location.origin}/c/${affiliateCode}/${font.id}`);
              setAffiliateCopied(true);
              setTimeout(() => setAffiliateCopied(false), 2000);
            }}
            className="bg-[var(--ink)] text-[var(--canvas)] px-3 py-1 text-[10px] font-semibold uppercase tracking-widest shrink-0 hover:bg-[var(--accent)] hover:text-[var(--on-accent)] transition-colors cursor-pointer"
          >
            {affiliateCopied ? 'COPIED' : 'COPY LINK'}
          </button>
        </div>
      )}

      {/* 2. SMART-AWARE VARIABLE / LAYERED SHOWCASE + FULL-WIDTH TYPE TESTER */}
      <main className="w-full">
        <FontDetailSmartShowcase font={font} />

        <section className="relative border-b border-[var(--rule)] bg-transparent">
          <div className="w-full max-w-[1680px] mx-auto px-5 sm:px-8 lg:px-12 py-10 sm:py-12">
            <div className="editorial-typetester relative z-10 border border-[var(--rule)] bg-[var(--surface-opaque)] backdrop-blur-sm text-[var(--ink)] overflow-hidden">
              <TypeTester
                key={font.id}
                config={{
                  ...font,
                  family: `"${font.name}"`,
                  styleCount: styleCount,
                  randomText: font.random_text || "One morning, when Gregor Samsa woke from troubled dreams, he found himself transformed in his bed into a horrible vermin."
                }} 
                isEven={true}
              />
            </div>
          </div>
        </section>

        {/* 3. SCROLL-AWARE PREVIEW IMAGES DECK (Horizontal Stacking Desktop / Vertical Mobile) */}
        <PreviewCardDeck images={fontPreviews} fontName={font.name} version={font?.metadata?.preview_version} />

        {/* 3.5 TYPEFACE OVERVIEW / DESCRIPTION */}
        {font.description && (
          <section className="relative z-20 w-full border-b border-[var(--rule)] bg-transparent py-12 sm:py-16">
            <div className="w-full max-w-[1680px] mx-auto px-5 sm:px-8 lg:px-12">
              <PerspectiveShowcase>
                <div className="border border-[var(--rule)] bg-[var(--surface-opaque)] backdrop-blur-sm p-6 sm:p-10 lg:p-12 text-[var(--ink)] grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-12 items-start">
                  <div className="lg:col-span-4">
                    <span className="font-mono-tech text-xs uppercase tracking-[0.22em] text-[var(--accent)] block mb-2">
                      About This Typeface
                    </span>
                    <h2 className="text-2xl sm:text-3xl font-medium tracking-[-0.03em] text-[var(--ink)]">
                      {font.name}{' '}
                      <span className="font-serif-display italic font-normal text-[var(--accent)]">Notes</span>
                    </h2>
                  </div>
                  <div className="lg:col-span-8">
                    <p className="text-sm sm:text-base leading-relaxed text-[var(--ink-secondary)] whitespace-pre-line">
                      {font.description}
                    </p>
                  </div>
                </div>
              </PerspectiveShowcase>
            </div>
          </section>
        )}

        {/* 4. DELIVERABLES, OPENTYPE FEATURES & DESIGN INFO (3D Perspective Showcase) */}
        <section className="relative z-20 w-full border-b border-[var(--rule)] bg-transparent py-14 sm:py-20 font-mono-tech">
          <div className="w-full max-w-[1680px] mx-auto px-5 sm:px-8 lg:px-12">
            <PerspectiveShowcase>
              <div className="border border-[var(--rule)] bg-[var(--surface-opaque)] backdrop-blur-sm p-6 sm:p-10 lg:p-12 text-[var(--ink)]">
                <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
                  <div>
                    <div className="text-xs font-semibold tracking-widest uppercase mb-3 text-[var(--accent)]">Deliverables</div>
                    <ul className="text-xs space-y-2 text-[var(--ink-secondary)]">
                      <li>• OpenType (.OTF) Font Files</li>
                      <li>• Official Commercial License Document (LICENSE.txt)</li>
                      <li>
                        • VIP Creator Account &amp; Access on{' '}
                        <a 
                          href={font?.name ? `https://canvas.subqi.com/?font=${encodeURIComponent(font.name)}&font_id=${encodeURIComponent(font.id || '')}&style=0` : 'https://canvas.subqi.com'} 
                          target="_blank" 
                          rel="noopener noreferrer" 
                          onClick={async (e) => {
                            e.preventDefault();
                            const rawUrl = font?.name 
                              ? `https://canvas.subqi.com/?font=${encodeURIComponent(font.name)}&font_id=${encodeURIComponent(font.id || '')}&style=0` 
                              : 'https://canvas.subqi.com';
                            const targetUrl = await getCanvasUrlWithSession(rawUrl);
                            window.open(targetUrl, '_blank', 'noopener,noreferrer');
                          }}
                          className="underline hover:text-[var(--accent)] font-semibold text-[var(--ink)]"
                          title={`Test ${font?.name || ''} in FontCanvas Studio`}
                        >
                          canvas.subqi.com
                        </a>
                      </li>
                    </ul>
                    <p className="mt-3 text-[11px] text-[var(--ink-muted)] leading-relaxed">
                      *License is included in your ZIP and also viewable online in your Buyer Dashboard.<br />
                      Need TTF or Webfonts (.WOFF / .WOFF2)? Convert instantly for free at{' '}
                      <a 
                        href="https://fontshift.subqi.com" 
                        target="_blank" 
                        rel="noopener noreferrer" 
                        className="underline hover:text-[var(--accent)] font-semibold text-[var(--ink)]"
                      >
                        fontshift.subqi.com
                      </a>.
                    </p>
                  </div>
                  <div>
                    <div className="text-xs font-semibold tracking-widest uppercase mb-3 text-[var(--accent)]">OPENTYPE FEATURES</div>
                    <div className="flex flex-wrap gap-1.5 mb-2.5">
                      {['liga', 'calt', 'ss01-ss20', 'swsh', 'dlig', 'PUA'].map((item) => (
                        <span key={item} className="border border-[var(--rule)] bg-[var(--canvas)] px-2.5 py-0.5 text-[10px] font-medium text-[var(--ink)]">
                          {item}
                        </span>
                      ))}
                    </div>
                    <p className="text-[11px] text-[var(--ink-muted)] leading-relaxed">
                      Works seamlessly across modern desktop design applications, web browsers, and operating systems.
                    </p>
                  </div>
                  <div>
                    <div className="text-xs font-semibold tracking-widest uppercase mb-3 text-[var(--accent)]">DESIGN &amp; FOUNDRY</div>
                    <p className="text-xs leading-relaxed text-[var(--ink-secondary)] mb-2">
                      Designed &amp; developed by <strong className="text-[var(--ink)]">Amir Subqi Setiaji</strong> for <strong className="text-[var(--ink)]">Subqi Studio</strong>.
                    </p>
                    <p className="text-[11px] text-[var(--ink-muted)] leading-relaxed">
                      Extensive Latin language coverage (Western, Central &amp; South-Eastern Europe).
                    </p>
                  </div>
                </div>

                {/* Dedicated Full-Width Typographic Tags & Classification Row */}
                {tags.length > 0 && (
                  <div className="mt-8 pt-6 border-t border-[var(--rule)]">
                    <div className="text-xs font-semibold tracking-widest uppercase mb-3 text-[var(--accent)]">
                      TYPOGRAPHIC TAGS &amp; CLASSIFICATION
                    </div>
                    <div className="flex flex-wrap gap-2">
                      {tags.map((tag: string) => (
                        <span key={tag} className="border border-[var(--rule)] bg-[var(--canvas)] px-3 py-1 text-[10px] font-medium uppercase text-[var(--ink-secondary)] hover:border-[var(--accent)] hover:text-[var(--accent)] transition-colors">
                          #{tag.trim()}
                        </span>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </PerspectiveShowcase>
          </div>
        </section>
        {/* 6. INLINE 1-SCREEN COMMERCIAL LICENSES SECTION (PANGRAM UX) */}
        <InlineLicenseConfigurator font={font} activeDiscount={activePromo?.discount_percent || 0} />

      </main>

      <TryFreeModal font={showTryFree ? font : null} onClose={() => setShowTryFree(false)} />
    </div>
  );
};

export default FontDetail;