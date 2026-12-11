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

const resolvePreviewUrl = (filename: string) => {
  if (!filename) return null;
  if (filename.startsWith('http')) return filename;
  return `/api/images/${filename}`; 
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
    document.title = `${font.name} Font Family — Official Commercial Typeface | Subqi Studio`;

    const scriptId = 'subqi-font-product-jsonld';
    let scriptTag = document.getElementById(scriptId) as HTMLScriptElement | null;
    if (!scriptTag) {
      scriptTag = document.createElement('script');
      scriptTag.id = scriptId;
      scriptTag.type = 'application/ld+json';
      document.head.appendChild(scriptTag);
    }

    const currentUrl = window.location.href.split('?')[0];
    const primaryImage = fontPreviews.length > 0 ? resolvePreviewUrl(fontPreviews[0]) : null;
    const absoluteImage = primaryImage?.startsWith('http') 
      ? primaryImage 
      : (primaryImage ? `${window.location.origin}${primaryImage}` : undefined);

    const productSchema = {
      "@context": "https://schema.org",
      "@type": "Product",
      "name": `${font.name} Typeface`,
      "description": font.description || `${font.name} digital font family designed by Amir Subqi Setiaji.`,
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

  if (loading) return <div className="p-20 text-center uppercase font-bold animate-pulse tracking-widest">Loading Font Details...</div>;
  if (!font) return <div className="p-20 text-center uppercase font-bold">Font not found.</div>;

  return (
    <div className="relative z-10 text-[var(--ink)] font-sans min-h-screen bg-[var(--canvas)] overflow-x-hidden">
      {/* 1. EDITORIAL SPECIMEN HEADER (NO OLD ORBS) */}
      <header className="relative w-full border-b border-[var(--rule)] bg-[var(--canvas)] overflow-hidden grid-bg">
        <div className="w-full max-w-[1680px] mx-auto grid grid-cols-1 lg:grid-cols-[1fr_380px] relative z-10">
          <div className="px-5 sm:px-8 lg:px-12 py-12 md:py-16 flex flex-col justify-center border-b lg:border-b-0 lg:border-r border-[var(--rule)] text-left">
            <span className="font-mono-tech text-xs text-[var(--accent)] uppercase tracking-[0.22em] block mb-4">
              Specimen Details · Subqi Studio
            </span>
            <h1 className="text-5xl sm:text-7xl lg:text-8xl font-medium tracking-[-0.04em] leading-[0.95] text-[var(--ink)] break-words">
              {font.name}
            </h1>
            <span className="block font-mono-tech text-xs sm:text-sm uppercase tracking-widest mt-5 text-[var(--ink-secondary)]">
              {styleCount} {styleCount === 1 ? 'Style' : 'Styles'} Available
              {activePromo && ` · ${activePromo.name} (${activePromo.discount_percent}% OFF)`}
            </span>
          </div>

          <div className="flex flex-col justify-center p-6 md:p-8 items-stretch lg:items-end bg-[var(--surface)]/70 backdrop-blur-sm gap-3">
            <button 
              onClick={() => {
                document.getElementById('buy')?.scrollIntoView({ behavior: 'smooth' });
              }}
              className="group w-full md:w-64 bg-[var(--accent)] text-[var(--on-accent)] px-8 py-4 text-xs font-mono-tech font-semibold uppercase tracking-widest border border-[var(--accent)] hover:bg-[var(--accent-hover)] transition-colors flex items-center justify-center cursor-pointer"
            >
              <SlotRollText text="Buy License" />
            </button>
            <p className="w-full md:w-64 text-[10px] font-mono-tech text-[var(--ink-muted)] text-center leading-snug normal-case">
              Instant Download · Commercial License · VIP Canvas Studio Access
            </p>
            <button 
              onClick={() => setShowTryFree(true)}
              className="group w-full md:w-64 bg-[var(--canvas)] text-[var(--ink)] border border-[var(--rule)] px-8 py-3.5 text-[11px] font-mono-tech font-medium uppercase tracking-widest hover:border-[var(--ink)] transition-colors flex items-center justify-center cursor-pointer"
            >
              <SlotRollText text="Try Free (Personal)" hoverColorClass="text-[var(--accent)]" />
            </button>

            <button 
              onClick={() => navigate(-1)} 
              className="group w-full md:w-64 bg-transparent text-[var(--ink-secondary)] border border-[var(--rule)] px-8 py-3 text-[11px] font-mono-tech uppercase tracking-widest hover:border-[var(--ink)] hover:text-[var(--ink)] transition-colors flex items-center justify-center gap-2 cursor-pointer"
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

      {/* 2. MAIN CONTENT GRID (NO OLD ORBS) */}
      <main className="w-full">
        <section className="relative border-b border-[var(--rule)] grid grid-cols-1 lg:grid-cols-[400px_1fr] overflow-hidden bg-[var(--canvas)]">
          {/* COLUMN A: INFO */}
          <div className="relative z-10 p-6 lg:p-10 flex flex-col justify-between border-b lg:border-b-0 lg:border-r border-[var(--rule)] bg-[var(--surface)]">
            <div>
              <div className="mb-8">
                <div className="flex items-center gap-2 mb-4">
                  <span className="inline-block border border-[var(--rule)] px-3 py-1 font-mono-tech text-[11px] uppercase tracking-wider text-[var(--ink-secondary)]">Starting at</span>
                  {activePromo && (
                    <span className="inline-block bg-[var(--accent)] text-[var(--on-accent)] px-3 py-1 font-mono-tech font-semibold text-[11px] uppercase">
                      {activePromo.discount_percent}% OFF
                    </span>
                  )}
                </div>
                
                {activePromo ? (
                  <div className="flex flex-col items-start gap-2">
                    <span className="text-7xl md:text-8xl font-medium tracking-tighter leading-none text-[var(--ink)]">
                      ${(basePrice * (1 - (activePromo.discount_percent / 100))).toFixed(0)}
                    </span>
                    <div className="flex items-center gap-3 mt-1">
                      <span className="text-2xl font-mono-tech line-through text-[var(--ink-muted)]">${basePrice}</span>
                      <span className="inline-block border border-[var(--accent)] px-2.5 py-0.5 font-mono-tech text-[10px] uppercase text-[var(--accent)]">
                        {calculateDaysLeft(activePromo.end_date)}
                      </span>
                    </div>
                  </div>
                ) : (
                  <div className="text-7xl md:text-8xl font-medium tracking-tighter leading-none text-[var(--ink)]">${basePrice}</div>
                )}
              </div>
            </div>

            <div className="pb-4 lg:pb-0">
              <p className="text-[var(--ink-secondary)] text-sm leading-relaxed normal-case">{font.description}</p>
            </div>
          </div>

          {/* COLUMN C: FULL TYPE TESTER */}
          <div className="relative z-10 flex items-stretch bg-[#f3f1eb] text-[#111110] overflow-hidden">
            <TypeTester 
              config={{
                ...font,
                family: `"${font.name}"`,
                styleCount: styleCount,
                randomText: font.random_text || "One morning, when Gregor Samsa woke from troubled dreams, he found himself transformed in his bed into a horrible vermin."
              }} 
              isEven={true}
            />
          </div>
        </section>

        {/* 3. PREVIEW IMAGES GALLERY */}
        <section className="relative z-20 w-full grid grid-cols-1 lg:grid-cols-2 border-b border-[var(--rule)] bg-[var(--canvas)]">
          {fontPreviews.map((img: string, idx: number) => {
            const imageUrl = resolvePreviewUrl(img);
            if (!imageUrl) return null;
            return (
              <div key={idx} className="w-full border-b lg:even:border-l border-[var(--rule)] overflow-hidden bg-[var(--surface)]">
                <img 
                  src={imageUrl} 
                  alt={`${font.name} Preview ${idx + 1}`} 
                  loading="lazy"
                  decoding="async"
                  className="w-full h-auto block object-cover"
                />
              </div>
            );
          })}
        </section>

        {/* 5. SPECIFICATIONS (Editorial Dark/Light Tokens) */}
        <section className="relative z-20 w-full border-b border-[var(--rule)] bg-[var(--surface)] px-6 md:px-12 py-12 font-mono-tech">
          <div className="w-full max-w-[1680px] mx-auto grid grid-cols-1 md:grid-cols-3 gap-8 text-[var(--ink)]">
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
                    className="underline hover:text-[var(--accent)] font-bold"
                    title={`Test ${font?.name || ''} in FontCanvas Studio`}
                  >
                    canvas.subqi.com
                  </a>
                </li>
              </ul>
              <p className="mt-3 text-[11px] opacity-70 leading-relaxed">
                *License is included in your ZIP and also viewable online in your Buyer Dashboard.<br />
                Need TTF or Webfonts (.WOFF / .WOFF2)? Convert instantly for free with our official converter at{' '}
                <a 
                  href="https://fontshift.subqi.com" 
                  target="_blank" 
                  rel="noopener noreferrer" 
                  className="underline hover:text-[var(--accent)] font-bold"
                >
                  fontshift.subqi.com
                </a>.
              </p>
            </div>
            <div>
              <div className="text-xs font-black tracking-widest uppercase mb-3 text-[var(--accent)]">OPENTYPE FEATURES</div>
              <div className="flex flex-wrap gap-1.5 mb-2">
                {['liga', 'calt', 'ss01-ss20', 'swsh', 'dlig', 'PUA'].map((item) => (
                  <span key={item} className="border border-black px-2 py-0.5 text-[10px] font-bold">
                    {item}
                  </span>
                ))}
              </div>
              <p className="text-[11px] opacity-70">
                Accessible via Adobe Creative Cloud, Affinity, Corel, Figma, and Font Book.
              </p>
            </div>
            <div>
              <div className="text-xs font-black tracking-widest uppercase mb-3 text-[var(--accent)]">DESIGN &amp; FOUNDRY</div>
              <p className="text-xs leading-relaxed opacity-80 mb-2">
                Designed &amp; developed by <strong>Amir Subqi Setiaji</strong> for <strong>Subqi Studio</strong>.
              </p>
              <p className="text-[11px] opacity-70">
                Extensive Latin language coverage (Western, Central &amp; South-Eastern Europe).
              </p>
            </div>
          </div>

          {/* Dedicated Full-Width Typographic Tags & Classification Row */}
          {tags.length > 0 && (
            <div className="mt-8 pt-6 border-t border-black/10">
              <div className="text-xs font-black tracking-widest uppercase mb-3 text-[var(--accent)]">
                TYPOGRAPHIC TAGS &amp; CLASSIFICATION
              </div>
              <div className="flex flex-wrap gap-2">
                {tags.map((tag: string) => (
                  <span key={tag} className="border border-black px-3 py-1 rounded-full text-[10px] font-bold uppercase bg-transparent hover:bg-black hover:text-white transition-colors">
                    #{tag.trim()}
                  </span>
                ))}
              </div>
            </div>
          )}
        </section>
        {/* 6. INLINE 1-SCREEN COMMERCIAL LICENSES SECTION (PANGRAM UX) */}
        <InlineLicenseConfigurator font={font} activeDiscount={activePromo?.discount_percent || 0} />

      </main>

      <TryFreeModal font={showTryFree ? font : null} onClose={() => setShowTryFree(false)} />
    </div>
  );
};

export default FontDetail;