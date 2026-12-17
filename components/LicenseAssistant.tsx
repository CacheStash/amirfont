import React, { useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { MessageSquare, X, ArrowRight, RotateCcw, HelpCircle, CheckCircle2 } from 'lucide-react';

interface Recommendation {
  category: string;
  tier: string;
  summary: string;
  note: string;
}

const USE_CASES = [
  {
    id: 'desktop',
    label: 'Print, Packaging, Merch or Client Artwork',
    question: 'What is your estimated print / merchandise production volume?',
    options: [
      { label: 'Up to 1,000 or 10,000 copies / units', rec: { category: 'PRINT & MERCH LICENSE', tier: '1K / 10K COPIES', summary: 'Covers commercial print, packaging, posters, and merchandise runs. 1 PC/Mac device installation is included automatically.', note: 'Need more computers? Select Up to 3, 10, 30, 100, or Unlimited Devices in Step 02.' } },
      { label: 'Up to 50,000 or 250,000 copies / units', rec: { category: 'PRINT & MERCH LICENSE', tier: '50K / 250K COPIES', summary: 'Built for retail packaging, apparel drops, and medium-to-large commercial print campaigns.', note: '1 Device included; upgrade team installation seats in Step 02 if needed.' } },
      { label: 'Up to 1M or Unlimited Print & Merch', rec: { category: 'PRINT & MERCH LICENSE', tier: '1M / UNLIMITED PRINT', summary: 'High-volume global print, packaging, and commercial merchandise distribution.', note: 'For unlimited devices across all 6 media categories, choose Corporate All-In-One.' } },
    ]
  },
  {
    id: 'web',
    label: 'Website or Online Store (@font-face)',
    question: 'What is your estimated monthly website traffic?',
    options: [
      { label: 'Up to 10k or 50k Pageviews/Mo', rec: { category: 'WEB LICENSE', tier: '10K / 50K PAGEVIEWS', summary: 'Self-hosted CSS @font-face embedding for portfolios, landing pages, and boutique online stores.', note: 'One-time perpetual payment—no annual traffic renewals.' } },
      { label: 'Up to 250k or 500k Pageviews/Mo', rec: { category: 'WEB LICENSE', tier: '250K / 500K PAGEVIEWS', summary: 'Designed for growing commercial websites, SaaS marketing sites, and active e-commerce stores.', note: '1 Device (PC/Mac) installation is already included; add Print & Merch only for physical production.' } },
      { label: '2M or Unlimited Pageviews/Mo', rec: { category: 'WEB LICENSE', tier: '2M / UNLIMITED PAGEVIEWS', summary: 'High-traffic digital platforms, media publishers, and global web properties.', note: 'Bundle 3+ qualifying tiers ($250+ each) for up to 25% off.' } },
    ]
  },
  {
    id: 'social',
    label: 'Social Media Channels & Paid Ads',
    question: 'What is the total follower count across your channels?',
    options: [
      { label: 'Up to 10k, 50k, or 250k Followers', rec: { category: 'SOCIAL MEDIA LICENSE', tier: '10K / 50K / 250K FOLLOWERS', summary: 'Covers monetized creator channels, thumbnails, brand posts, and paid social graphics. 1 Device installation included.', note: 'Priced strictly by follower scale with zero recurring fees.' } },
      { label: 'Up to 1M, 5M, or 10M Followers', rec: { category: 'SOCIAL MEDIA LICENSE', tier: '1M / 5M / 10M FOLLOWERS', summary: 'Covers established creator brands, agencies, and high-reach social video campaigns.', note: 'Add Logo & Branding if used as your channel wordmark.' } },
      { label: 'Up to 50M or Unlimited Followers', rec: { category: 'SOCIAL MEDIA LICENSE', tier: '50M / UNLIMITED FOLLOWERS', summary: 'Mega-creator and global brand social media distribution worldwide.', note: 'Consider Corporate All-In-One if pairing with Web, Logo & Broadcast.' } },
    ]
  },
  {
    id: 'logo_branding',
    label: 'Logo, Wordmark or Brand Identity',
    question: 'What is the size of the brand / client organization?',
    options: [
      { label: 'Personal / Solo Brand', rec: { category: 'LOGO & BRANDING LICENSE', tier: 'PERSONAL / SOLO', summary: 'Covers permanent wordmarks and core visual identity for solo creators and freelancers. 1 Device installation included.', note: 'Add Print & Merch if you also produce commercial packaging or apparel.' } },
      { label: '1–10 or 11–50 Employees', rec: { category: 'LOGO & BRANDING LICENSE', tier: '1–10 / 11–50 EMPLOYEES', summary: 'Commercial trademarked logo and brand identity rights for small to mid-sized businesses.', note: 'Bundle 3+ qualifying tiers ($250+ each) for 15%–25% off.' } },
      { label: '51–250 or 251+ Employees', rec: { category: 'LOGO & BRANDING LICENSE', tier: '51–250 / 251+ EMPLOYEES', summary: 'Enterprise brand identity coverage for large organizations and retail rollouts.', note: 'Corporate All-In-One is often better value if you need all 6 categories.' } },
    ]
  },
  {
    id: 'app',
    label: 'Mobile App, Software or Game',
    question: 'How many monthly active users (MAU) does the app/game have?',
    options: [
      { label: 'Up to 10k or 50k Active Users/Mo', rec: { category: 'APP / GAME LICENSE', tier: '10K / 50K ACTIVE USERS', summary: 'Permits embedding the font binary inside compiled mobile apps, desktop software, or indie games.', note: 'One-time perpetual license based on monthly active users.' } },
      { label: 'Up to 250k or 1M Active Users/Mo', rec: { category: 'APP / GAME LICENSE', tier: '250K / 1M ACTIVE USERS', summary: 'Built for commercial apps, SaaS products, and multi-platform game releases.', note: 'Qualifies toward multi-tier bundle discounts (up to 25% off).' } },
      { label: 'Unlimited Active Users', rec: { category: 'APP / GAME LICENSE', tier: 'UNLIMITED ACTIVE USERS', summary: 'Global software and game embedding with no active user cap.', note: 'Consider Corporate All-In-One for full multi-channel rights.' } },
    ]
  },
  {
    id: 'broadcast',
    label: 'TV, Streaming, Cinema or Video Ads',
    question: 'What is the expected campaign impression reach?',
    options: [
      { label: 'Up to 100k or 1M Impressions', rec: { category: 'BROADCAST LICENSE', tier: '100K / 1M IMPRESSIONS', summary: 'Covers commercial video ads, streaming motion titles, and regional broadcast spots.', note: 'Perpetual commercial usage for your licensed impression tier.' } },
      { label: 'Up to 5M Impressions or Worldwide', rec: { category: 'BROADCAST LICENSE', tier: '5M / WORLDWIDE BROADCAST', summary: 'Covers national and international TV, cinema, streaming series, and global ad campaigns.', note: 'Corporate All-In-One unlocks Worldwide Broadcast plus all other 5 categories.' } },
    ]
  },
  {
    id: 'corporate',
    label: 'Full Company / All Media (Unlimited)',
    question: '',
    directRec: {
      category: 'CORPORATE ALL-IN-ONE PACKAGE',
      tier: 'UNLIMITED GLOBAL SUITE',
      summary: 'One flat license covering Unlimited Devices, Print & Merch, Web, Social Media, Logo & Branding, App/Game, and Worldwide Broadcast.',
      note: 'Best value for agencies, enterprise teams, and multi-channel brand rollouts.'
    }
  }
];

const QUICK_FAQS = [
  {
    q: 'How do Free Trial downloads work?',
    a: 'Click Try Free on any font and enter your email to go straight to Checkout Success with an instant .ZIP download. Standalone trials do not send email links—log into your User Dashboard anytime to re-download.'
  },
  {
    q: 'Can I buy a Single Style instead of the Full Family?',
    a: 'Yes. On multi-style families, Step 1 of the license configurator lets you choose either the Full Family (best value) or an Individual Single Style.'
  },
  {
    q: 'Is this a one-time payment or subscription?',
    a: 'All commercial licenses are one-time perpetual purchases with no recurring renewal fees, and include VIP access to canvas.subqi.com.'
  },
  {
    q: 'If I add Unlimited Devices to a smaller license (like Personal Logo or 10K Webviews), does it upgrade my usage rights?',
    a: 'No. Installation Devices strictly control how many internal computers belonging to your single organization may install the font files. Your commercial usage limits (Personal Logo scope, print units, web pageviews, social followers, etc.) remain governed by the Usage Tiers you selected, and font files cannot be shared with external clients or third parties.'
  },
  {
    q: 'Can I buy a license for a client, trademark a logo, or embed fonts in a SaaS / POD customizer?',
    a: 'Each license covers 1 brand or legal entity—enter your client\'s name in "Licensed To" at checkout (each client needs their own license). Logo & Branding allows trademarking finished outlined/vector logos. Embedding in SaaS editors or Print-on-Demand text customizers requires a Custom OEM License.'
  },
  {
    q: 'How do bundle & promo discounts work?',
    a: 'Combining 3+ qualifying tiers ($250+ each) automatically unlocks 15%–25% off, and you can also apply active storewide promo codes at checkout.'
  }
];

const HIDDEN_PREFIXES = ['/admin', '/backstage', '/checkout', '/cart', '/user'];

const LicenseAssistant: React.FC = () => {
  const { pathname } = useLocation();
  const [open, setOpen] = useState(false);
  const [tab, setTab] = useState<'guide' | 'faq'>('guide');
  const [selectedCaseId, setSelectedCaseId] = useState<string | null>(null);
  const [recommendation, setRecommendation] = useState<Recommendation | null>(null);

  React.useEffect(() => {
    const onOpen = () => {
      setTab('guide');
      setOpen(true);
    };
    window.addEventListener('open-license-assistant', onOpen);
    return () => window.removeEventListener('open-license-assistant', onOpen);
  }, []);

  if (HIDDEN_PREFIXES.some((prefix) => pathname.startsWith(prefix))) {
    return null;
  }

  const activeCase = USE_CASES.find((c) => c.id === selectedCaseId) || null;

  const handleSelectCase = (c: typeof USE_CASES[number]) => {
    setSelectedCaseId(c.id);
    if (c.directRec) {
      setRecommendation(c.directRec);
    } else {
      setRecommendation(null);
    }
  };

  const resetGuide = () => {
    setSelectedCaseId(null);
    setRecommendation(null);
  };

  return (
    <div className="fixed bottom-4 left-4 md:bottom-8 md:left-8 z-[990] font-sans">
      {open ? (
        <div className="w-[calc(100vw-2rem)] sm:w-[390px] bg-[var(--surface-opaque)] backdrop-blur-md border border-[var(--rule)] shadow-[0_24px_70px_-20px_rgba(0,0,0,0.7)] text-[var(--ink)] overflow-hidden flex flex-col max-h-[80vh]">
          {/* HEADER */}
          <div className="bg-[#0d0d0c] text-[#f2f0ea] px-5 py-4 border-b border-[var(--rule)] flex items-center justify-between">
            <div>
              <span className="font-mono-tech text-[10px] uppercase tracking-[0.22em] text-[#4d88ff] block">
                Foundry Concierge
              </span>
              <span className="text-sm font-semibold tracking-tight">License Assistant</span>
            </div>
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="p-1.5 text-[#a5a298] hover:text-white transition-colors cursor-pointer"
              aria-label="Close License Assistant"
            >
              <X size={16} />
            </button>
          </div>

          {/* TABS */}
          <div className="grid grid-cols-2 border-b border-[var(--rule)] font-mono-tech text-[10px] uppercase tracking-widest">
            <button
              type="button"
              onClick={() => setTab('guide')}
              className={`py-2.5 cursor-pointer transition-colors ${
                tab === 'guide'
                  ? 'bg-[var(--accent)] text-[var(--on-accent)] font-semibold'
                  : 'bg-[var(--surface-subtle)] text-[var(--ink-muted)] hover:text-[var(--ink)]'
              }`}
            >
              Find My License
            </button>
            <button
              type="button"
              onClick={() => setTab('faq')}
              className={`py-2.5 border-l border-[var(--rule)] cursor-pointer transition-colors ${
                tab === 'faq'
                  ? 'bg-[var(--accent)] text-[var(--on-accent)] font-semibold'
                  : 'bg-[var(--surface-subtle)] text-[var(--ink-muted)] hover:text-[var(--ink)]'
              }`}
            >
              Quick FAQ
            </button>
          </div>

          {/* BODY */}
          <div className="p-4 overflow-y-auto space-y-3 text-left">
            {tab === 'guide' ? (
              recommendation ? (
                <div className="space-y-4">
                  <div className="border border-[var(--rule)] bg-[var(--surface-subtle)] p-4 space-y-2.5">
                    <div className="flex items-center gap-2 text-[var(--accent)] font-mono-tech text-[10px] uppercase tracking-widest">
                      <CheckCircle2 size={14} /> Recommended License
                    </div>
                    <div className="text-base font-semibold tracking-tight text-[var(--ink)]">
                      {recommendation.category}
                    </div>
                    <div className="inline-block font-mono-tech text-[10px] uppercase tracking-wider bg-[var(--accent)] text-[var(--on-accent)] px-2.5 py-1 font-semibold">
                      {recommendation.tier}
                    </div>
                    <p className="text-xs leading-relaxed text-[var(--ink-secondary)] pt-1">
                      {recommendation.summary}
                    </p>
                    <p className="font-mono-tech text-[11px] text-[var(--ink-muted)] border-t border-[var(--rule)] pt-2">
                      {recommendation.note}
                    </p>
                  </div>

                  <div className="flex flex-col gap-2">
                    {!pathname.startsWith('/font/') && (
                      <Link
                        to="/fonts"
                        onClick={() => setOpen(false)}
                        className="bg-[var(--accent)] text-[var(--on-accent)] py-2.5 px-4 font-mono-tech text-[11px] font-semibold uppercase tracking-widest flex items-center justify-center gap-2 hover:opacity-90 transition-opacity"
                      >
                        Browse Fonts <ArrowRight size={13} />
                      </Link>
                    )}
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={resetGuide}
                        className="flex-1 py-2.5 px-3 border border-[var(--rule)] font-mono-tech text-[10px] uppercase tracking-widest flex items-center justify-center gap-1.5 hover:border-[var(--accent)] hover:text-[var(--accent)] transition-colors cursor-pointer"
                      >
                        <RotateCcw size={12} /> Start Over
                      </button>
                      <Link
                        to="/license"
                        onClick={() => setOpen(false)}
                        className="flex-1 py-2.5 px-3 border border-[var(--rule)] font-mono-tech text-[10px] uppercase tracking-widest text-center hover:border-[var(--accent)] hover:text-[var(--accent)] transition-colors"
                      >
                        Full EULA
                      </Link>
                    </div>
                  </div>
                </div>
              ) : activeCase && activeCase.options ? (
                <div className="space-y-3">
                  <button
                    type="button"
                    onClick={resetGuide}
                    className="font-mono-tech text-[10px] uppercase tracking-widest text-[var(--accent)] hover:underline cursor-pointer"
                  >
                    ← Change Project Type
                  </button>
                  <p className="text-xs font-medium leading-relaxed text-[var(--ink)]">{activeCase.question}</p>
                  <div className="flex flex-col gap-2">
                    {activeCase.options.map((opt) => (
                      <button
                        key={opt.label}
                        type="button"
                        onClick={() => setRecommendation(opt.rec)}
                        className="w-full text-left p-3 border border-[var(--rule)] bg-[var(--surface-subtle)] hover:border-[var(--accent)] hover:bg-[var(--accent)] hover:text-[var(--on-accent)] transition-colors text-xs font-medium flex items-center justify-between gap-2 cursor-pointer"
                      >
                        <span>{opt.label}</span>
                        <ArrowRight size={13} className="shrink-0 opacity-70" />
                      </button>
                    ))}
                  </div>
                </div>
              ) : (
                <div className="space-y-3">
                  <p className="text-xs text-[var(--ink-muted)]">
                    Not sure which license fits your project? Select what you are creating:
                  </p>
                  <div className="flex flex-col gap-2">
                    {USE_CASES.map((c) => (
                      <button
                        key={c.id}
                        type="button"
                        onClick={() => handleSelectCase(c)}
                        className="w-full text-left p-3 border border-[var(--rule)] bg-[var(--surface-subtle)] hover:border-[var(--accent)] hover:bg-[var(--accent)] hover:text-[var(--on-accent)] transition-colors text-xs font-medium flex items-center justify-between gap-2 cursor-pointer"
                      >
                        <span>{c.label}</span>
                        <ArrowRight size={13} className="shrink-0 opacity-70" />
                      </button>
                    ))}
                  </div>
                </div>
              )
            ) : (
              <div className="space-y-3">
                {QUICK_FAQS.map((item) => (
                  <div key={item.q} className="border-b border-[var(--rule)] pb-3 last:border-0">
                    <div className="text-xs font-semibold mb-1 flex items-start gap-1.5 text-[var(--ink)]">
                      <HelpCircle size={13} className="text-[var(--accent)] shrink-0 mt-0.5" />
                      <span>{item.q}</span>
                    </div>
                    <p className="text-xs text-[var(--ink-secondary)] leading-relaxed pl-5">{item.a}</p>
                  </div>
                ))}
                <div className="grid grid-cols-2 gap-2 pt-1">
                  <Link
                    to="/faq"
                    onClick={() => setOpen(false)}
                    className="block text-center py-2.5 border border-[var(--rule)] font-mono-tech text-[10px] uppercase tracking-widest hover:border-[var(--accent)] hover:text-[var(--accent)] transition-colors"
                  >
                    All FAQs
                  </Link>
                  <Link
                    to="/contact"
                    onClick={() => setOpen(false)}
                    className="block text-center py-2.5 bg-[var(--accent)] text-[var(--on-accent)] font-mono-tech text-[10px] font-semibold uppercase tracking-widest hover:opacity-90 transition-opacity"
                  >
                    Contact Us
                  </Link>
                </div>
              </div>
            )}
          </div>
        </div>
      ) : (
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="flex items-center gap-2.5 px-4 py-3 bg-[var(--surface-opaque)] backdrop-blur-md text-[var(--ink)] border border-[var(--rule)] hover:border-[var(--accent)] hover:bg-[var(--accent)] hover:text-[var(--on-accent)] transition-colors duration-200 shadow-lg cursor-pointer"
          aria-label="Open License Guide"
        >
          <MessageSquare size={15} />
          <span className="font-mono-tech text-[10px] font-semibold uppercase tracking-widest">License Guide</span>
        </button>
      )}
    </div>
  );
};

export default LicenseAssistant;
