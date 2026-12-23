import React, { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowRight, Check, X, ShoppingCart, Tag, ShieldCheck, Info, ChevronDown } from 'lucide-react';
import { useCart } from '../../context/CartContext';
import { getActiveStorePromo } from '../../utils/promoSchedule';
import { SlotRollText } from './SlotRollText';

interface InlineLicenseConfiguratorProps {
  font: any;
  activeDiscount?: number;
}

interface ScaleOption {
  key: string;
  label: string;
  multiplier: number;
}

interface LicenseRowDef {
  id: 'desktop' | 'web' | 'social' | 'logo_branding' | 'app' | 'broadcast';
  label: string;
  badge?: string;
  scales: ScaleOption[];
}

const DEVICE_TIERS: ScaleOption[] = [
  { key: 'dev_1', label: '1 Device (Included)', multiplier: 0 },
  { key: 'dev_3', label: 'Up to 3 Devices', multiplier: 1.5 },
  { key: 'dev_10', label: 'Up to 10 Devices', multiplier: 4 },
  { key: 'dev_30', label: 'Up to 30 Devices', multiplier: 8 },
  { key: 'dev_100', label: 'Up to 100 Devices', multiplier: 14 },
  { key: 'dev_unlimited', label: 'Unlimited Devices', multiplier: 22 },
];

const LICENSE_ROWS: LicenseRowDef[] = [
  {
    id: 'desktop',
    label: 'Print & Merch License',
    scales: [
      { key: 'solo', label: 'Up to 1,000 copies / units', multiplier: 1 },
      { key: 'ws3', label: 'Up to 10,000 copies / units', multiplier: 2.5 },
      { key: 'ws10', label: 'Up to 50,000 copies / units', multiplier: 5 },
      { key: 'team', label: 'Up to 250,000 copies / units', multiplier: 9 },
      { key: 'studio', label: 'Up to 1M copies / units', multiplier: 15 },
      { key: 'enterprise', label: 'Unlimited Print & Merch', multiplier: 24 },
    ],
  },
  {
    id: 'web',
    label: 'Web License',
    scales: [
      { key: 'small_10k', label: 'Up to 10k Pageviews/Mo', multiplier: 1 },
      { key: 'small_50k', label: 'Up to 50k Pageviews/Mo', multiplier: 2.5 },
      { key: 'medium_250k', label: 'Up to 250k Pageviews/Mo', multiplier: 5 },
      { key: 'medium_500k', label: 'Up to 500k Pageviews/Mo', multiplier: 8 },
      { key: 'large_2m', label: 'Up to 2M Pageviews/Mo', multiplier: 15 },
      { key: 'enterprise_unlimited', label: 'Unlimited Pageviews', multiplier: 24 },
    ],
  },
  {
    id: 'social',
    label: 'Social Media License',
    scales: [
      { key: 'soc_10k', label: 'Up to 10k Followers', multiplier: 1 },
      { key: 'soc_50k', label: 'Up to 50k Followers', multiplier: 3 },
      { key: 'soc_250k', label: 'Up to 250k Followers', multiplier: 6 },
      { key: 'soc_1m', label: 'Up to 1M Followers', multiplier: 11 },
      { key: 'soc_5m', label: 'Up to 5M Followers', multiplier: 16 },
      { key: 'soc_10m', label: 'Up to 10M Followers', multiplier: 22 },
      { key: 'soc_50m', label: 'Up to 50M Followers', multiplier: 32 },
      { key: 'soc_unlimited', label: 'Unlimited Followers', multiplier: 45 },
    ],
  },
  {
    id: 'logo_branding',
    label: 'Logo & Branding License',
    badge: 'MOST POPULAR',
    scales: [
      { key: 'personal', label: 'Personal / Solo Brand', multiplier: 4 },
      { key: 'solo', label: '1–10 Employees', multiplier: 8 },
      { key: 'team', label: '11–50 Employees', multiplier: 15 },
      { key: 'studio', label: '51–250 Employees', multiplier: 28 },
      { key: 'enterprise', label: '251+ Employees', multiplier: 48 },
    ],
  },
  {
    id: 'app',
    label: 'App / Game License',
    scales: [
      { key: 'app_10k', label: 'Up to 10k Active Users/Mo', multiplier: 5 },
      { key: 'app_50k', label: 'Up to 50k Active Users/Mo', multiplier: 10 },
      { key: 'app_250k', label: 'Up to 250k Active Users/Mo', multiplier: 20 },
      { key: 'app_1m', label: 'Up to 1M Active Users/Mo', multiplier: 32 },
      { key: 'enterprise', label: 'Unlimited Active Users', multiplier: 48 },
    ],
  },
  {
    id: 'broadcast',
    label: 'Broadcast License',
    scales: [
      { key: 'bc_100k', label: 'Up to 100k Impressions', multiplier: 6 },
      { key: 'bc_1m', label: 'Up to 1M Impressions', multiplier: 12 },
      { key: 'bc_5m', label: 'Up to 5M Impressions', multiplier: 24 },
      { key: 'enterprise', label: 'Worldwide Broadcast', multiplier: 48 },
    ],
  },
];

function cleanStyleLabel(fileName: string, fontName: string): string {
  const noPrefix = String(fileName || '').replace(/^(?:\d{10,}-|ingest-[a-f0-9-]{36}-)/i, '').replace(/\.[^/.]+$/, '');
  const stripped = noPrefix.replace(new RegExp(`^${fontName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}[-_\\s]*`, 'i'), '').trim();
  return stripped || noPrefix || 'Regular';
}

const LAYER_EFFECT_RE = /(shadow|extrude|outline|inline|bevel|shade|3d|inner|layer|deco|fill|engraved|drop|grain|paper|gradient|dual|wall|texture|noise|dust|speckle|distress|grunge|halftone|stamp|scratched|overlay)/i;
const STANDALONE_ROUGH_RE = /(^|[-_\s])rough/i;
const VARIABLE_STYLE_RE = /(\bvar\b|\bvariable\b|\bvf\b|-var\b|_var\b)/i;
const LIGHT_THIN_RE = /(thin|hairline|extralight|ultralight|light)/i;
const MID_WEIGHT_RE = /(medium|semibold|demibold|demi)/i;
const HIGH_WEIGHT_RE = /(regular|bold|black|heavy|ultra|book|roman|rough|base|solid|italic)/i;

function computeSingleStyleBase(
  fullFamilyBase: number,
  fileName: string,
  fontName: string,
  _allFiles: string[],
  font?: any
): number {
  // 0. Manual admin override if configured in metadata.single_style_prices
  const manualMap = font?.metadata?.single_style_prices;
  if (manualMap && typeof manualMap === 'object') {
    const manualVal = Number(manualMap[fileName]);
    if (Number.isFinite(manualVal) && manualVal > 0) return Math.round(manualVal);
  }
  const label = cleanStyleLabel(fileName, fontName);
  const raw = `${fileName} ${label}`;
  // 1. Variable font IS the full family -> 100%
  if (VARIABLE_STYLE_RE.test(raw)) return fullFamilyBase;
  // 2. Standalone Rough cuts (e.g. RoughEdge, RoughGrain, RoughPaper, RoughGradientGrain)
  //    MUST run before LAYER_EFFECT_RE because they embed full base + texture and work standalone.
  if (STANDALONE_ROUGH_RE.test(label)) return Math.max(12, Math.round(fullFamilyBase * 0.74));
  // 3. Layered/overlay effect & texture cuts (Shadow, Extrude, Outline, Grain, PaperGrain, DualGradientGrain, etc.)
  //    Cannot stand alone without a base style -> lowest tier (48%)
  if (LAYER_EFFECT_RE.test(label)) return Math.max(10, Math.round(fullFamilyBase * 0.48));
  // 4. Light -> Thin weights (lowest weight tier: 48%)
  if (LIGHT_THIN_RE.test(label)) return Math.max(10, Math.round(fullFamilyBase * 0.48));
  // 5. Medium -> SemiBold weights (mid weight tier: 62%)
  if (MID_WEIGHT_RE.test(label)) return Math.max(11, Math.round(fullFamilyBase * 0.62));
  // 6. Regular -> Bold -> Black / Primary Base (highest single-style tier: 74%)
  if (HIGH_WEIGHT_RE.test(label)) return Math.max(12, Math.round(fullFamilyBase * 0.74));
  // Fallback for other display cuts
  return Math.max(10, Math.round(fullFamilyBase * 0.55));
}

export const InlineLicenseConfigurator: React.FC<InlineLicenseConfiguratorProps> = ({
  font,
  activeDiscount = 0,
}) => {
  const { addToCart, setPendingPromoCode } = useCart();
  const navigate = useNavigate();
  const activeStorePromo = useMemo(() => getActiveStorePromo(), []);

  const fontFiles: string[] = Array.isArray(font?.font_files) ? font.font_files : [];
  const styleCount = Math.max(1, fontFiles.length);
  const fullFamilyBase = Number(font?.license_prices?.desktop?.solo || font?.price || 22);
  const corporateBase = Math.max(
    Number(font?.license_prices?.corporate_full_suite || 0),
    fullFamilyBase * 90
  );

  // Step 1: Full Family vs Individual Style
  const [selectedPackage, setSelectedPackage] = useState<string>('full_family');
  // Step 2: Installation Devices (PC / Mac) — 1 Device included in every commercial license
  const [selectedDeviceTier, setSelectedDeviceTier] = useState<string>('dev_1');
  const [isCorporate, setIsCorporate] = useState(false);
  const [licensedTo, setLicensedTo] = useState('');
  const [addedFeedback, setAddedFeedback] = useState(false);
  const [showCoverage, setShowCoverage] = useState(true);

  // Step 2: Active license rows + chosen scale key
  const [selectedScales, setSelectedScales] = useState<Record<string, string | null>>({
    desktop: 'solo',
    web: null,
    social: null,
    logo_branding: null,
    app: null,
    broadcast: null,
  });

  const sortedStyleOptions = useMemo(() => {
    if (fontFiles.length <= 1) return [];
    return fontFiles
      .map((file) => {
        const label = cleanStyleLabel(file, font.name);
        const price = computeSingleStyleBase(fullFamilyBase, file, font.name, fontFiles, font);
        const isVariable = VARIABLE_STYLE_RE.test(`${file} ${label}`);
        return { file, label, price, isVariable };
      })
      .sort((a, b) => b.price - a.price || a.label.localeCompare(b.label));
  }, [fontFiles, fullFamilyBase, font]);

  const isSingleStyle = selectedPackage !== 'full_family';
  const effectiveBase = isSingleStyle
    ? computeSingleStyleBase(fullFamilyBase, selectedPackage, font.name, fontFiles, font)
    : fullFamilyBase;

  const activeDeviceOption = useMemo(
    () => DEVICE_TIERS.find((d) => d.key === selectedDeviceTier) || DEVICE_TIERS[0],
    [selectedDeviceTier]
  );
  const deviceAddonPrice = isCorporate ? 0 : Math.round(effectiveBase * activeDeviceOption.multiplier);

  const getRowPrice = (row: LicenseRowDef, scaleKey: string): number => {
    const opt = row.scales.find((s) => s.key === scaleKey);
    if (!opt) return 0;
    return Math.round(effectiveBase * opt.multiplier);
  };

  const { subtotal, bundleSavings, activeCount, autoUpgradedToCorporate } = useMemo(() => {
    if (isCorporate) {
      const corp = activeDiscount > 0 ? Math.round(corporateBase * (1 - activeDiscount / 100)) : corporateBase;
      return { subtotal: corp, bundleSavings: 0, activeCount: 1, autoUpgradedToCorporate: false };
    }
    let sum = 0;
    let qualifying = 0;
    let count = 0;
    LICENSE_ROWS.forEach((row) => {
      const key = selectedScales[row.id];
      if (key) {
        const p = getRowPrice(row, key);
        sum += p;
        count++;
        if (p >= 250) qualifying++;
      }
    });
    if (count > 0 && deviceAddonPrice > 0) {
      sum += deviceAddonPrice;
    }
    const bundleRate = qualifying === 3 ? 0.15 : qualifying === 4 ? 0.2 : qualifying >= 5 ? 0.25 : 0;
    const afterBundle = sum * (1 - bundleRate);
    const hitCorporateCap = count > 0 && afterBundle >= corporateBase;
    const cappedPreDiscount = Math.min(afterBundle, corporateBase);
    const finalVal = activeDiscount > 0 ? cappedPreDiscount * (1 - activeDiscount / 100) : cappedPreDiscount;
    return {
      subtotal: Math.round(finalVal),
      bundleSavings: Math.round(sum - afterBundle),
      activeCount: count,
      autoUpgradedToCorporate: hitCorporateCap,
    };
  }, [isCorporate, selectedScales, effectiveBase, corporateBase, activeDiscount, deviceAddonPrice]);

  const effectiveCorporate = isCorporate || autoUpgradedToCorporate;

  // Dynamic Allowed vs Not Allowed buyer clarity breakdown
  const coverageBreakdown = useMemo(() => {
    if (effectiveCorporate) {
      return {
        allowed: [
          'Full Font Family — Install on Unlimited Internal Devices (PC / Mac — OTF / TTF)',
          'Unlimited commercial print, packaging, merchandise & static graphics',
          'Outlined brand logos, wordmarks & trademarkable identity systems (1 legal entity)',
          'Unlimited web (@font-face), social/video channels, apps, games & global broadcast',
        ],
        notAllowed: [
          'SaaS / online design editors or POD customizers where end-users type custom text (requires Custom OEM License)',
          'Sharing or redistributing font files to external clients or third parties',
        ],
      };
    }
    const allowed: string[] = [];
    const notAllowed: string[] = [];
    const hasAnyUsage = Object.values(selectedScales).some(Boolean);
    if (hasAnyUsage) {
      allowed.push(`Install on ${activeDeviceOption.label.replace(' (Included)', '')} (internal seats — 1 legal entity)`);
    }
    if (selectedScales.desktop) {
      allowed.push('Commercial print, packaging, posters & merchandise production');
    } else {
      notAllowed.push('Commercial print runs, packaging & merchandise (add Print & Merch)');
    }
    if (selectedScales.web) {
      allowed.push('Website embedding via @font-face (WOFF / WOFF2)');
    } else {
      notAllowed.push('Website @font-face embedding (add Web License)');
    }
    if (selectedScales.social) {
      allowed.push('Monetized social media & video channels (YouTube, TikTok, Reels)');
    } else {
      notAllowed.push('Monetized social media & video channels (add Social Media)');
    }
    if (selectedScales.logo_branding) {
      allowed.push(
        selectedScales.logo_branding === 'personal'
          ? '1 Personal / solo freelancer brand logo (non-corporate, outlined vector)'
          : 'Outlined company logos, wordmarks & trademarkable brand identity (1 entity)'
      );
    } else {
      notAllowed.push('Brand logos & wordmarks (add Logo & Branding)');
    }
    if (selectedScales.app) {
      allowed.push('Embedding in mobile apps, games & digital publications');
    } else {
      notAllowed.push('Mobile apps, games & embedded eBooks (add App / Game)');
    }
    if (selectedScales.broadcast) {
      allowed.push('TV, streaming & motion broadcast advertising');
    } else {
      notAllowed.push('TV & broadcast advertising (add Broadcast)');
    }
    notAllowed.push('SaaS / online editors or POD end-user customizers (requires Custom OEM License)');
    return { allowed, notAllowed };
  }, [effectiveCorporate, selectedScales, activeDeviceOption]);

  const toggleRow = (row: LicenseRowDef) => {
    setIsCorporate(false);
    setSelectedScales((prev) => ({
      ...prev,
      [row.id]: prev[row.id] ? null : row.scales[0].key,
    }));
  };

  const setRowScale = (rowId: string, scaleKey: string) => {
    setIsCorporate(false);
    setSelectedScales((prev) => ({
      ...prev,
      [rowId]: scaleKey === '' ? null : scaleKey,
    }));
  };

  const handleCommit = (goToCheckout: boolean) => {
    if (!effectiveCorporate && activeCount === 0) return;

    const commitSingleStyle = !effectiveCorporate && isSingleStyle;
    const chosenFiles = commitSingleStyle
      ? fontFiles.filter((f) => f === selectedPackage)
      : fontFiles;

    const packageLabel = commitSingleStyle
      ? `Single Style (${cleanStyleLabel(selectedPackage, font.name)})`
      : `Full Family (${styleCount} ${styleCount === 1 ? 'Style' : 'Styles'})`;

    const activeUsages: string[] = [];
    const usageSummaryParts: string[] = [];
    let primaryTier = 'SOLO';

    if (effectiveCorporate) {
      activeUsages.push('ALL-IN-ONE');
      primaryTier = 'CORPORATE';
      usageSummaryParts.push('Corporate All-in-One');
    } else {
      LICENSE_ROWS.forEach((row) => {
        const key = selectedScales[row.id];
        if (key) {
          const opt = row.scales.find((s) => s.key === key);
          if (!activeUsages.includes(row.id)) activeUsages.push(row.id);
          primaryTier = key.toUpperCase();
          if (opt) usageSummaryParts.push(`${row.label.replace(' License', '')}: ${opt.label}`);
        }
      });
    }

    addToCart({
      cartId: crypto.randomUUID(),
      id: font.id,
      fontId: font.name,
      name: commitSingleStyle ? `${font.name} — ${cleanStyleLabel(selectedPackage, font.name)}` : font.name,
      price: subtotal,
      tier: primaryTier,
      usages: activeUsages,
      font_files: chosenFiles.length > 0 ? chosenFiles : fontFiles,
      trialFileUrl: font.trial_file_url || '',
      metadata: {
        mpv: (effectiveCorporate ? usageSummaryParts : [`Devices: ${activeDeviceOption.label.replace(' (Included)', '')}`, ...usageSummaryParts]).join(' · '),
        ...(licensedTo.trim() ? { licensed_to: licensedTo.trim() } : {}),
        package_label: packageLabel,
        is_single_style: commitSingleStyle,
        selected_style_file: commitSingleStyle ? selectedPackage : null,
        selected_style_label: commitSingleStyle ? cleanStyleLabel(selectedPackage, font.name) : null,
        is_corporate: effectiveCorporate,
        device_tier: effectiveCorporate ? 'dev_unlimited' : selectedDeviceTier,
        device_label: effectiveCorporate ? 'Unlimited Devices' : activeDeviceOption.label,
        selected_scales: effectiveCorporate ? null : selectedScales,
      } as any,
    });

    if (goToCheckout) {
      navigate('/checkout');
    } else {
      setAddedFeedback(true);
      setTimeout(() => setAddedFeedback(false), 2200);
    }
  };

  return (
    <section
      id="buy"
      className="scroll-mt-24 border-y border-[var(--rule)] bg-[#0d0d0c] text-[#f2f0ea] relative z-10"
    >
      <div className="w-full max-w-[1680px] mx-auto px-5 sm:px-8 lg:px-12 py-16 sm:py-20">
        <div className="text-center max-w-2xl mx-auto mb-12">
          <span className="font-mono-tech text-xs uppercase tracking-[0.22em] text-[var(--accent)] block mb-2">
            Commercial Licenses
          </span>
          <h2 className="text-3xl sm:text-5xl font-medium tracking-[-0.03em] text-[#f2f0ea]">
            License{' '}
            <span className="font-serif-display italic font-normal text-[var(--accent)]">{font.name}</span>
          </h2>
          <p className="mt-2.5 text-sm text-[#a5a298]">
            Configure your package and exact usage scale on one screen — instant download &amp; VIP Canvas Studio access included.
          </p>
        </div>

        {/* 1-SCREEN 2-COLUMN CONFIGURATOR */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-start">
          {/* LEFT COLUMN: STEP 1 PACKAGE + STEP 2 6-ROW DROPDOWNS */}
          <div className="lg:col-span-8 space-y-7">
            {/* STEP 1: PACKAGE / PER-STYLE SELECTOR */}
            <div className="space-y-3">
              <div className="flex items-center gap-2.5">
                <span className="w-6 h-6 rounded-full bg-[#f2f0ea] text-[#0d0d0c] font-mono-tech text-xs font-bold flex items-center justify-center">
                  1
                </span>
                <label htmlFor="pkg-select" className="text-sm font-medium text-[#f2f0ea]">
                  Choose your font package
                </label>
              </div>

              <div className="relative">
                <select
                  id="pkg-select"
                  value={effectiveCorporate ? 'full_family' : selectedPackage}
                  onChange={(e) => {
                    setIsCorporate(false);
                    setSelectedPackage(e.target.value);
                  }}
                  className="w-full h-12 pl-4 pr-11 appearance-none bg-[var(--accent)] !text-[var(--on-accent)] font-mono-tech text-xs sm:text-sm font-semibold outline-none cursor-pointer border border-[var(--accent)]"
                >
                  <option value="full_family" className="bg-[#151513] text-[#f2f0ea]">
                    Full Family ({styleCount} {styleCount === 1 ? 'Style' : 'Styles'}) — From ${fullFamilyBase} (Best Value)
                  </option>
                  {sortedStyleOptions.map((opt) => (
                    <option key={opt.file} value={opt.file} className="bg-[#151513] text-[#f2f0ea]">
                      {opt.isVariable ? 'Variable Font' : 'Single Style'}: {opt.label} — From ${opt.price}
                    </option>
                  ))}
                </select>
                <ChevronDown
                  size={16}
                  className="pointer-events-none absolute right-4 top-1/2 -translate-y-1/2 !text-[var(--on-accent)]"
                />
              </div>
            </div>

            {/* STEP 2: INSTALLATION DEVICES (PC / MAC) */}
            <div className="space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <span className="w-6 h-6 rounded-full bg-[#f2f0ea] text-[#0d0d0c] font-mono-tech text-xs font-bold flex items-center justify-center">
                    2
                  </span>
                  <span className="text-sm font-medium text-[#f2f0ea]">Installation Devices (PC / Mac)</span>
                </div>
                <span className="font-mono-tech text-[11px] text-[#8a877e] hidden sm:inline">
                  1 device included with every commercial license
                </span>
              </div>

              <div className="relative group/sel">
                <select
                  aria-label="Installation devices"
                  value={effectiveCorporate ? 'dev_unlimited' : selectedDeviceTier}
                  onChange={(e) => {
                    setIsCorporate(false);
                    setSelectedDeviceTier(e.target.value);
                  }}
                  className="w-full h-11 pl-4 pr-11 appearance-none bg-[#151513] text-[#f2f0ea] font-mono-tech text-xs border border-[#282724] hover:border-[var(--accent)] focus:border-[var(--accent)] outline-none cursor-pointer transition-colors"
                >
                  {DEVICE_TIERS.map((d) => {
                    const addon = Math.round(effectiveBase * d.multiplier);
                    return (
                      <option key={d.key} value={d.key} className="bg-[#151513] text-[#f2f0ea]">
                        {d.label}{addon > 0 ? ` (+$${addon})` : ''}
                      </option>
                    );
                  })}
                </select>
                <ChevronDown
                  size={15}
                  className="pointer-events-none absolute right-4 top-1/2 -translate-y-1/2 text-[#8a877e] group-hover/sel:text-[var(--accent)] transition-colors"
                />
              </div>
              <p className="text-[11px] leading-relaxed text-[#8a877e]">
                <strong className="text-[#c7c3b8] font-medium">Internal seats only.</strong> Device seats cover computers owned or controlled by a single licensee (individual or company) and <strong className="text-[#c7c3b8] font-medium">do not</strong> expand your selected usage limits (e.g., Personal Logo, Web traffic, or Print caps) or permit sharing font files with external clients or third parties.
              </p>
            </div>

            {/* STEP 3: 6 COMPACT LICENSE & SCALE ROWS */}
            <div className="space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <span className="w-6 h-6 rounded-full bg-[#f2f0ea] text-[#0d0d0c] font-mono-tech text-xs font-bold flex items-center justify-center">
                    3
                  </span>
                  <span className="text-sm font-medium text-[#f2f0ea]">Choose Licenses &amp; Production Scale</span>
                </div>
                <span className="font-mono-tech text-[11px] text-[#8a877e] hidden sm:inline">
                  Bundle 3+ tiers (&ge; $250 each) for up to 25% off
                </span>
              </div>

              <div className="space-y-2.5">
                {LICENSE_ROWS.map((row) => {
                  const chosenKey = selectedScales[row.id];
                  const isChecked = !isCorporate && Boolean(chosenKey);

                  return (
                    <div
                      key={row.id}
                      className="grid grid-cols-1 sm:grid-cols-12 items-center gap-2.5 sm:gap-4"
                    >
                      <button
                        type="button"
                        onClick={() => toggleRow(row)}
                        className="sm:col-span-5 flex items-center gap-3 text-left cursor-pointer group py-1"
                      >
                        <span
                          className={`w-5 h-5 border flex items-center justify-center shrink-0 transition-colors ${
                            isChecked
                              ? 'border-[var(--accent)] bg-[var(--accent)] !text-[var(--on-accent)]'
                              : 'border-[#44423c] bg-transparent text-transparent group-hover:border-[#8a877e]'
                          }`}
                        >
                          <Check size={13} strokeWidth={3} />
                        </span>
                        <span className={`text-sm transition-colors ${isChecked ? 'text-[var(--accent)] font-medium' : 'text-[#a5a298] group-hover:text-[#f2f0ea]'}`}>
                          {row.label}
                        </span>
                        {row.badge && (
                          <span className="relative overflow-hidden inline-flex items-center text-[9px] font-mono-tech font-semibold uppercase tracking-wider px-2 py-0.5 bg-[var(--accent)]/15 border border-[var(--accent)]/35 text-[var(--accent)] shrink-0">
                            <span
                              aria-hidden="true"
                              className="pointer-events-none absolute inset-y-0 left-0 w-[45%] bg-gradient-to-r from-transparent via-white/45 to-transparent promo-sheen-parallelogram"
                            />
                            <span className="relative z-10">{row.badge}</span>
                          </span>
                        )}
                      </button>

                      <div className="sm:col-span-7 relative group/sel">
                        <select
                          aria-label={`${row.label} scale`}
                          value={isChecked && chosenKey ? chosenKey : ''}
                          onChange={(e) => setRowScale(row.id, e.target.value)}
                          className={`w-full h-11 pl-4 pr-11 appearance-none font-mono-tech text-xs outline-none cursor-pointer transition-colors border ${
                            isChecked
                              ? 'bg-[var(--accent)] !text-[var(--on-accent)] font-semibold border-[var(--accent)]'
                              : 'bg-[#1a1a17] text-[#7d7a72] border-[#282724] hover:border-[var(--accent)] hover:text-[#f2f0ea]'
                          }`}
                        >
                          <option value="" className="bg-[#151513] text-[#a5a298]">
                            Not Selected
                          </option>
                          {row.scales.map((s) => (
                            <option key={s.key} value={s.key} className="bg-[#151513] text-[#f2f0ea]">
                              {s.label} (+${getRowPrice(row, s.key)})
                            </option>
                          ))}
                        </select>
                        <ChevronDown
                          size={15}
                          className={`pointer-events-none absolute right-4 top-1/2 -translate-y-1/2 transition-colors ${
                            isChecked ? '!text-[var(--on-accent)]' : 'text-[#7d7a72] group-hover/sel:text-[var(--accent)]'
                          }`}
                        />
                      </div>
                    </div>
                  );
                })}

                {/* CORPORATE ALL-IN-ONE TOGGLE */}
                <button
                  type="button"
                  onClick={() => {
                    setSelectedPackage('full_family');
                    setIsCorporate((prev) => !prev);
                  }}
                  className={`w-full mt-2 p-3.5 border flex items-center justify-between gap-4 text-left transition-colors cursor-pointer ${
                    effectiveCorporate
                      ? 'border-[var(--accent)] bg-[var(--accent)]/15 text-[#f2f0ea]'
                      : 'border-[#282724] bg-[#151513] text-[#a5a298] hover:border-[var(--accent)]/50 hover:text-[#f2f0ea]'
                  }`}
                >
                  <div className="flex items-center gap-3">
                    <span
                      className={`w-5 h-5 border flex items-center justify-center shrink-0 ${
                        effectiveCorporate ? 'border-[var(--accent)] bg-[var(--accent)] !text-[var(--on-accent)]' : 'border-[#44423c]'
                      }`}
                    >
                      {effectiveCorporate && <Check size={13} strokeWidth={3} />}
                    </span>
                    <div>
                      <span className="block text-xs font-mono-tech uppercase tracking-wider text-[#f2f0ea] font-semibold">
                        Corporate All-in-One Package {autoUpgradedToCorporate ? '(Auto-Upgraded)' : ''}
                      </span>
                      <span className="block text-xs text-[#8a877e]">
                        Full Family · Unlimited devices, unlimited print/merch, web, social, logos, apps &amp; worldwide broadcast
                      </span>
                    </div>
                  </div>
                  <span className="font-mono-tech text-sm font-semibold text-[var(--accent)] shrink-0">
                    ${corporateBase}
                  </span>
                </button>
              </div>
            </div>
          </div>

          {/* RIGHT COLUMN: LIVE SUBTOTAL + AGENCY LICENSED TO + CTA */}
          <div className="lg:col-span-4 border border-[#282724] bg-[#151513] p-6 sm:p-8 space-y-6">
            <div className="border-b border-[#282724] pb-6">
              <span className="font-mono-tech text-[10px] uppercase tracking-[0.22em] text-[#8a877e] block mb-2">
                Subtotal in USD
              </span>
              <div className="text-6xl sm:text-7xl font-medium tracking-[-0.04em] text-[var(--accent)] leading-none">
                ${subtotal}
              </div>
              {autoUpgradedToCorporate && (
                <p className="mt-2 font-mono-tech text-[11px] text-[var(--accent)]">
                  Auto-upgraded to Corporate All-in-One (Full Family + Unlimited Devices + All 6 Licenses)
                </p>
              )}
              {bundleSavings > 0 && !autoUpgradedToCorporate && (
                <p className="mt-2 font-mono-tech text-xs text-emerald-400">
                  Includes ${bundleSavings} multi-license bundle savings
                </p>
              )}
              <button
                type="button"
                onClick={() => setPendingPromoCode(activeStorePromo.code)}
                className="mt-3 inline-flex items-center gap-1.5 font-mono-tech text-[11px] text-[#a5a298] hover:text-[var(--accent)] transition-colors cursor-pointer"
              >
                <Tag size={12} className="text-[var(--accent)]" />
                <span>
                  Save {activeStorePromo.discountPercent}% at checkout with <strong className="text-[#f2f0ea]">{activeStorePromo.code}</strong>
                </span>
              </button>
            </div>

            {/* OPTIONAL AGENCY FIELD: LICENSED TO */}
            <div className="space-y-1.5">
              <label htmlFor="licensed-to" className="font-mono-tech text-[10px] uppercase tracking-wider text-[#8a877e] block">
                Licensed To (Optional — Client / Company)
              </label>
              <input
                id="licensed-to"
                type="text"
                value={licensedTo}
                onChange={(e) => setLicensedTo(e.target.value.replace(/(^|\s)([a-z])/g, (_, s, c) => s + c.toUpperCase()))}
                placeholder="e.g. Acme Studio LLC"
                className="w-full h-10 px-3 bg-[#0d0d0c] border border-[#282724] focus:border-[var(--accent)] text-xs font-mono-tech text-[#f2f0ea] placeholder:text-[#5c5a54] outline-none"
              />
              <p className="text-[10px] leading-relaxed text-[#7d7a72]">
                1 license covers 1 brand or legal entity. Buying for a client? Enter the client&apos;s company/brand name — each client requires its own license.
              </p>
            </div>

            {/* PRIMARY ACTIONS */}
            <div className="space-y-2.5">
              <button
                type="button"
                disabled={!isCorporate && activeCount === 0}
                onClick={() => handleCommit(true)}
                className="group w-full h-12 bg-[var(--accent)] !text-[var(--on-accent)] hover:bg-[var(--accent-hover)] font-mono-tech text-xs font-semibold uppercase tracking-widest flex items-center justify-center gap-2 transition-colors disabled:opacity-30 cursor-pointer"
              >
                <SlotRollText text="Checkout Now" />
                <ArrowRight size={15} />
              </button>

              <button
                type="button"
                disabled={!isCorporate && activeCount === 0}
                onClick={() => handleCommit(false)}
                className="group w-full h-11 border border-[#282724] bg-[#0d0d0c] text-[#f2f0ea] hover:border-[var(--accent)] font-mono-tech text-xs uppercase tracking-widest flex items-center justify-center gap-2 transition-colors disabled:opacity-30 cursor-pointer"
              >
                <ShoppingCart size={14} />
                <SlotRollText text={addedFeedback ? 'Added to Cart ✓' : 'Add to Cart'} hoverColorClass="text-[var(--accent)]" />
              </button>
            </div>

            {/* LIVE ALLOWED / NOT ALLOWED COVERAGE CHECKLIST */}
            <div className="pt-4 border-t border-[#282724] space-y-2.5">
              <button
                type="button"
                onClick={() => setShowCoverage((prev) => !prev)}
                className="w-full flex items-center justify-between text-left font-mono-tech text-[10px] uppercase tracking-wider text-[#f2f0ea] cursor-pointer"
              >
                <span className="inline-flex items-center gap-1.5">
                  <ShieldCheck size={13} className="text-[var(--accent)]" />
                  <span>What&apos;s Allowed &amp; Excluded</span>
                </span>
                <ChevronDown
                  size={13}
                  className={`text-[#8a877e] transition-transform ${showCoverage ? 'rotate-180' : ''}`}
                />
              </button>

              {showCoverage && (
                <div className="p-3.5 border border-[#282724] bg-[#0d0d0c] space-y-3 text-[11px] leading-relaxed">
                  {coverageBreakdown.allowed.length > 0 && (
                    <div className="space-y-1.5">
                      <span className="font-mono-tech text-[9px] uppercase tracking-widest text-emerald-400 block">
                        Allowed with selection
                      </span>
                      {coverageBreakdown.allowed.map((item) => (
                        <div key={item} className="flex items-start gap-2 text-[#d0cdc4]">
                          <Check size={12} className="text-emerald-400 shrink-0 mt-0.5" />
                          <span>{item}</span>
                        </div>
                      ))}
                    </div>
                  )}

                  {coverageBreakdown.notAllowed.length > 0 && (
                    <div className="space-y-1.5 pt-2 border-t border-[#282724]">
                      <span className="font-mono-tech text-[9px] uppercase tracking-widest text-[#8a877e] block">
                        Not covered (add tier above to unlock)
                      </span>
                      {coverageBreakdown.notAllowed.map((item) => (
                        <div key={item} className="flex items-start gap-2 text-[#7d7a72]">
                          <X size={12} className="text-red-400/80 shrink-0 mt-0.5" />
                          <span>{item}</span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* TRUST & SUPPORT PILLS */}
            <div className="pt-4 border-t border-[#282724] space-y-3 text-xs text-[#8a877e]">
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => {
                    const el = document.getElementById('lets-talk') || document.getElementById('contact');
                    el?.scrollIntoView({ behavior: 'smooth' });
                  }}
                  className="px-3 py-1.5 border border-[#282724] hover:border-[#f2f0ea] text-[10px] font-mono-tech uppercase text-[#a5a298] hover:text-[#f2f0ea] transition-colors cursor-pointer"
                >
                  Custom / Exclusive →
                </button>
                <button
                  type="button"
                  onClick={() => window.dispatchEvent(new CustomEvent('open-license-assistant'))}
                  className="px-3 py-1.5 border border-[#282724] hover:border-[#f2f0ea] text-[10px] font-mono-tech uppercase text-[#a5a298] hover:text-[#f2f0ea] transition-colors inline-flex items-center gap-1 cursor-pointer"
                >
                  <Info size={11} /> License Guide
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};

export default InlineLicenseConfigurator;
