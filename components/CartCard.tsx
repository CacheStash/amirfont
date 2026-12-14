import React, { useState, useMemo, useEffect, useReducer } from 'react';
import { Plus, Info, ArrowRight, Check, X, ShoppingCart, ChevronDown, ShieldCheck, AlertCircle, Tag } from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import { useCart } from '../context/CartContext';
import { configuratorReducer, createInitialConfiguratorState } from '../lib/machines/configuratorMachine';
import { getActiveStorePromo } from '../utils/promoSchedule';

interface TierPrices {
  solo: number;
  team: number;
  studio: number;
  enterprise: number;
}

interface WebTierPrices {
  small_50k: number;
  medium_500k: number;
  large_5m: number;
  enterprise_unlimited: number;
}

interface LicensePrices {
  desktop: TierPrices;
  logo_branding: TierPrices;
  app: TierPrices;
  broadcast: TierPrices;
  server: TierPrices;
  social_web: WebTierPrices;
  corporate_full_suite: number;
}

type PackageUsage = 'desktop' | 'logo_branding' | 'social_web';
interface PackagePreset {
  label: string;
  desc: string;
  badge: string | null;
  usages: PackageUsage[];
  tiers: {
    desktop: keyof TierPrices;
    social_web: keyof WebTierPrices;
    logo_branding?: keyof TierPrices;
  };
}

const packagePresets: PackagePreset[] = [
  {
    label: 'Solo Creator',
    desc: 'Desktop (1 User) + Social/Web (50K)',
    badge: null,
    usages: ['desktop', 'social_web'],
    tiers: { desktop: 'solo', social_web: 'small_50k' }
  },
  {
    label: 'Small Brand',
    desc: 'Desktop + Logo (1–10) + Web (50K)',
    badge: 'MOST POPULAR',
    usages: ['desktop', 'logo_branding', 'social_web'],
    tiers: { desktop: 'solo', logo_branding: 'solo', social_web: 'small_50k' }
  },
  {
    label: 'Agency Pack',
    desc: 'Desktop (30) + Logo (11–50) + Web (500K)',
    badge: 'BEST FOR CLIENTS',
    usages: ['desktop', 'logo_branding', 'social_web'],
    tiers: { desktop: 'team', logo_branding: 'team', social_web: 'medium_500k' }
  }
];

interface CartCardProps {
  fontId: string; // FIXED: Tambahkan ID ke props interface
  fontName: string;
  prices: LicensePrices;
  font_files: string[];
  trialFileUrl?: string;
  discount?: number;
directCheckout?: boolean; // FIXED: Properti baru untuk menyembunyikan 'Add to Cart'
initialOption?: 'trial' | 'corporate';
}

const CartCard: React.FC<CartCardProps> = ({ fontId, fontName, prices, font_files, trialFileUrl, discount = 0, directCheckout = false, initialOption }) => {
  const { addToCart, closeConfigurator, setPendingPromoCode } = useCart();
  const navigate = useNavigate(); // FIXED: Inisialisasi navigasi
  const [showEnterprise, setShowEnterprise] = useState(initialOption === 'corporate');
  const activeStorePromo = useMemo(() => getActiveStorePromo(), []);

  // Explicit Deterministic State Machine
  const [machineState, dispatch] = useReducer(
    configuratorReducer,
    createInitialConfiguratorState(initialOption, discount)
  );

  // Backward-compatible projections (100% preserves existing JSX and handlers)
  const isTrial = machineState.mode === 'trial';
  const isCorporate = machineState.mode === 'corporate';
  const isAdded = machineState.status === 'added';
  const selectedUsages = machineState.selectedUsages;
  const selectedTiers = machineState.selectedTiers;

  useEffect(() => {
    if (initialOption === 'trial') {
      dispatch({ type: 'SWITCH_MODE', mode: 'trial' });
    } else if (initialOption === 'corporate') {
      dispatch({ type: 'SWITCH_MODE', mode: 'corporate' });
    }
  }, [initialOption, fontId]);

  useEffect(() => {
    document.body.style.overflow = 'hidden';
    return () => { document.body.style.overflow = 'unset'; };
  }, []);

 
  const higherTierUsages = ['logo_branding', 'app', 'broadcast', 'server'];
  const hasHigherTier = useMemo(() => selectedUsages.some(u => higherTierUsages.includes(u)), [selectedUsages]);

  const tierMap: Record<string, { key: string; label: string }[]> = {
    desktop: [{key:'solo',label:'1 USER ONLY'}, {key:'team',label:'UP TO 30 USERS'}, {key:'studio',label:'UP TO 100 USERS'}, {key:'enterprise',label:'UNLIMITED USERS'}],
    social_web: [{key:'small_50k',label:'50K VIEWS'}, {key:'medium_500k',label:'500K VIEWS'}, {key:'large_5m',label:'2M VIEWS'}, {key:'enterprise_unlimited',label:'UNLIMITED VIEWS'}],
    logo_branding: [{key:'personal',label:'PERSONAL'}, {key:'solo',label:'1-10 EMPLOYEES'}, {key:'team',label:'11-50 EMPLOYEES'}, {key:'studio',label:'51-250 EMPLOYEES'}, {key:'enterprise',label:'251+ EMPLOYEES'}],
    app: [{key:'solo',label:'1 TITLE ONLY'}, {key:'team',label:'UP TO 10 TITLES'}, {key:'studio',label:'UP TO 50 TITLES'}, {key:'enterprise',label:'UNLIMITED TITLES'}],
    server: [{key:'solo',label:'SINGLE SERVER'}, {key:'studio',label:'UP TO 50 SERVERS'}, {key:'enterprise',label:'UNLIMITED SERVERS'}],
    broadcast: [{key:'solo',label:'REGIONAL'}, {key:'studio',label:'NATIONAL'}, {key:'enterprise',label:'WORLDWIDE'}]
  };

  const webTierDetails: Record<string, string> = {
    small_50k: 'UP TO 50K VIEWS',
    medium_500k: 'UP TO 500K VIEWS',
    large_5m: 'UP TO 2M VIEWS',
    enterprise_unlimited: 'UNLIMITED VIEWS'
  };

  // FIXED: Logic Auto-Switch HANYA jika nominal harga (Eceran + Bundle >= $250) >= Corporate
  useEffect(() => {
    if (isTrial || isCorporate || !prices) return;

    let currentSum = 0;
    let qualifyingCount = 0;
    selectedUsages.forEach(u => {
      const categoryData = (prices as any)[u];
      const itemPrice = categoryData ? Number(categoryData[selectedTiers[u]]) || 0 : 0;
      currentSum += itemPrice;
      if (itemPrice >= 250) qualifyingCount++;
    });

    let bundleDiscount = 0;
    if (qualifyingCount === 3) bundleDiscount = 0.15;
    else if (qualifyingCount === 4) bundleDiscount = 0.20;
    else if (qualifyingCount >= 5) bundleDiscount = 0.25;

    const afterBundle = currentSum * (1 - bundleDiscount);

    if (prices.corporate_full_suite > 0 && afterBundle >= prices.corporate_full_suite && !isCorporate) {
      dispatch({ type: 'SWITCH_MODE', mode: 'corporate' });
    }
  }, [selectedUsages, selectedTiers, prices, isTrial, isCorporate]);



  const isValidSelection = useMemo(() => {
    return isTrial || isCorporate || selectedUsages.length > 0;
  }, [isTrial, isCorporate, selectedUsages]);


  const totalPrice = useMemo(() => {
    if (!prices || isTrial) return 0;
    if (isCorporate) {
      const baseCorporatePrice = Number(prices.corporate_full_suite) || 0;
      return discount > 0 
        ? Number((baseCorporatePrice * (1 - discount / 100)).toFixed(2)) 
        : baseCorporatePrice;
    }
    
    let total = 0;
    // FIXED: Hitung total harga sekaligus hitung berapa banyak lisensi yang memenuhi syarat diskon (>= 250)
    let qualifyingCount = 0;
    selectedUsages.forEach(usage => {
      const tierKey = selectedTiers[usage];
      const categoryData = (prices as any)[usage];
      if (categoryData && typeof categoryData === 'object') {
        const itemPrice = Number(categoryData[tierKey]) || 0;
        total += itemPrice;
        // Hanya lisensi seharga $250 ke atas yang dihitung masuk ke kuota bundling
        if (itemPrice >= 250) qualifyingCount++;
      }
    });

    // BUNDLE SAVINGS: Diterapkan berdasarkan jumlah 'qualifyingCount' (lisensi >= 250)
    let bundleDiscount = 0;
    if (qualifyingCount === 3) bundleDiscount = 0.15;
    else if (qualifyingCount === 4) bundleDiscount = 0.20;
    else if (qualifyingCount >= 5) bundleDiscount = 0.25;

    const baseAfterBundle = total * (1 - bundleDiscount);
    return discount > 0 
      ? Number((baseAfterBundle * (1 - discount / 100)).toFixed(2)) 
      : Number(baseAfterBundle.toFixed(2));
  }, [selectedUsages, selectedTiers, isCorporate, isTrial, prices, discount]);

  

    // FIXED: Logika hitung penghematan (Original Price vs Total Price)
  const savingsInfo = useMemo(() => {
    if (!prices || isTrial) return null;
    let originalPrice = 0;

    if (isCorporate) {
      Object.keys(tierMap).forEach(u => {
        const tiers = (prices as any)[u];
        if (tiers) {
          const values = Object.values(tiers).map(v => Number(v) || 0);
          originalPrice += Math.max(...values);
        }
      });
    } else {
      if (selectedUsages.length === 0) return null;
      // Bandingkan total eceran terpilih SEBELUM diskon bundling & promo
      selectedUsages.forEach(u => {
        originalPrice += Number((prices as any)[u]?.[selectedTiers[u]]) || 0;
      });
    }

    const savedAmount = Number((originalPrice - totalPrice).toFixed(2));
    const savedPercent = originalPrice > 0 ? Math.round((savedAmount / originalPrice) * 100) : 0;

    return savedAmount > 0 ? { amount: savedAmount.toFixed(2), percent: savedPercent } : null;
}, [prices, isCorporate, isTrial, selectedUsages, selectedTiers, totalPrice, tierMap]);
// --- END FIX ---

    const finalUsages = [...selectedUsages];
    if (hasHigherTier && !finalUsages.includes('desktop')) {
      finalUsages.push('desktop');
    }

const handleAdd = (redirect: boolean = false) => {
    const finalUsages = [...selectedUsages];
    if (hasHigherTier && !finalUsages.includes('desktop')) {
      finalUsages.push('desktop');
    }

    // FIXED: Menggunakan selectedTiers['social_web'] untuk mengganti webTier yang hilang
    const currentWebTier = selectedTiers['social_web'];
    const metadata = {
      mpv: selectedUsages.includes('social_web') && !isCorporate && !isTrial 
           ? webTierDetails[currentWebTier] 
           : undefined
    };

    addToCart({
      cartId: crypto.randomUUID(),
      id: fontId, 
      fontId: fontName, 
      name: fontName,
      price: totalPrice,
      font_files: font_files,
      trialFileUrl: trialFileUrl,
      // FIXED: Mengambil tier dari kategori tertinggi yang dipilih untuk label di Cart
      tier: isTrial ? 'DEMO' : (isCorporate ? 'CORPORATE' : selectedTiers[selectedUsages[selectedUsages.length - 1] || 'desktop'].toUpperCase()),
      usages: isTrial ? ['PERSONAL USE'] : (isCorporate ? ['ALL-IN-ONE'] : finalUsages),
      webTierLabel: selectedUsages.includes('social_web') && !isCorporate && !isTrial ? currentWebTier : undefined,
      metadata: metadata 
    });

    if (redirect) {
      navigate('/checkout'); // FIXED: Langsung ke halaman checkout
      closeConfigurator();
    } else {
      dispatch({ type: 'FINISH_ADD' });
    }
  };

  const toggleUsage = (id: string) => {
    if (isCorporate) return;
    dispatch({ type: 'TOGGLE_USAGE', usage: id });
  };

  const handleCorporateToggle = () => {
    dispatch({ type: 'SWITCH_MODE', mode: isCorporate ? 'commercial' : 'corporate' });
  };

  const handleTrialToggle = () => {
    dispatch({ type: 'SWITCH_MODE', mode: isTrial ? 'commercial' : 'trial' });
  };

  const handleTierSelect = (usageId: string, tierKey: string) => {
    dispatch({ type: 'SET_TIER', usage: usageId, tier: tierKey });
  };

  const TicketEdges = () => (
    <div className="flex justify-between w-full px-2 -mx-2 overflow-hidden pointer-events-none select-none">
      {[...Array(25)].map((_, i) => (
        <div key={i} className="w-4 h-4 bg-[#EDEBE6] rounded-full -mt-2" />
      ))}
    </div>
  );

  const licenseCoverage = useMemo(() => {
    if (isTrial) {
      return {
        included: ['Personal evaluation & internal client mockups', 'Desktop testing in design applications'],
        notAllowed: [
          'Commercial products, client deliverables, or published work (choose Desktop or Small Brand)',
          'Logos, wordmarks, or trademarked brand identities (choose Logo & Branding)',
          'Websites, monetized Video Channels/TikTok, or merchandise (choose Social Media & Web)',
        ],
      };
    }
    if (isCorporate) {
      return {
        included: [
          'Unlimited desktop seats, web/social views, and worldwide commercial distribution',
          'Full Logo & Branding, App/Game/eBook, Server, and Broadcast rights included',
          'VIP access to Subqi Canvas Studio & full OpenType alternates',
        ],
        notAllowed: [],
      };
    }
    const inc: string[] = [];
    const excl: string[] = [];
    if (selectedUsages.includes('desktop')) {
      inc.push('Print, packaging, commercial artwork & static graphics');
    } else {
      excl.push('Desktop installation & print/packaging production (add Desktop / Print)');
    }
    if (selectedUsages.includes('logo_branding')) {
      inc.push('Brand logos, wordmarks & commercial identity systems');
    } else {
      excl.push('Company logos, brand wordmarks & trademarked identities (add Logo & Branding)');
    }
    if (selectedUsages.includes('social_web')) {
      inc.push('Website embedding (@font-face) & monetized social/video channels');
    } else {
      excl.push('Websites, online stores & monetized social media channels (add Social Media & Web)');
    }
    if (selectedUsages.includes('app')) {
      inc.push('Embedding inside mobile apps, games & digital publications');
    } else {
      excl.push('Mobile apps, video games & embedded eBooks (add App / Game / eBook)');
    }
    if (selectedUsages.includes('server')) {
      inc.push('Cloud SaaS & on-demand design server rendering');
    }
    if (selectedUsages.includes('broadcast')) {
      inc.push('TV, film, streaming & video broadcast commercials');
    }
    if (inc.length > 0) {
      inc.push('Instant download + Official License Certificate + VIP Canvas Studio access');
    }
    return { included: inc, notAllowed: excl };
  }, [isTrial, isCorporate, selectedUsages]);

  return (
    <div className="w-[95vw] max-w-[850px] bg-[var(--surface)] border-x border-[var(--rule)] relative font-sans text-[var(--ink)] overflow-hidden uppercase shadow-2xl">
      <div className="absolute top-0 left-0 w-full z-20"><TicketEdges /></div>
      
      <button onClick={closeConfigurator} className="absolute top-6 right-6 z-30 p-1 hover:bg-[var(--accent)] hover:text-white transition-colors border border-[var(--rule)]">
        <X size={20} />
      </button>

      <div className="p-6 md:p-10 pt-12 pb-12">
        <div className="border-b border-[var(--rule)] pb-6 mb-7 text-left">
          <span className="text-[10px] tracking-[0.3em] font-bold text-[var(--ink-muted)] block mb-1.5">
            {isTrial ? 'FREE PERSONAL TRIAL' : 'COMMERCIAL LICENSE CONFIGURATOR'}
          </span>
          <h2 className="text-4xl md:text-6xl font-normal tracking-tighter leading-[0.85]">{fontName}</h2>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-12 gap-8">
          <div className="md:col-span-12">
            <div className="flex flex-col gap-3.5 mb-3">
              {/* QUICK PRESETS FOR COMMERCIAL BUYERS */}
              {!isTrial && (
                <div className="pb-1">
                  <span className="text-[9px] font-semibold tracking-[0.2em] text-[var(--accent)] block mb-2">
                    RECOMMENDED PACKAGES
                  </span>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                    {packagePresets.map((preset) => {
                      const presetSum = preset.usages.reduce((acc, u) => {
                        const amount = u === 'social_web'
                          ? prices?.social_web?.[preset.tiers.social_web]
                          : prices?.[u]?.[preset.tiers[u] ?? 'solo'];
                        return acc + (Number(amount) || 0);
                      }, 0);
                      const isPresetActive =
                        !isTrial &&
                        !isCorporate &&
                        preset.usages.length === selectedUsages.length &&
                        preset.usages.every((u) => selectedUsages.includes(u) && selectedTiers[u] === preset.tiers[u]);
                      return (
                        <button
                          key={preset.label}
                          type="button"
                          onClick={() => dispatch({ type: 'APPLY_PRESET', usages: preset.usages, tiers: preset.tiers })}
                          className={`p-3.5 border-2 text-left transition-all cursor-pointer ${
                            isPresetActive
                              ? 'bg-[var(--ink)] text-[var(--canvas)] border-[var(--rule)]'
                              : preset.badge === 'MOST POPULAR'
                                ? 'bg-[var(--accent-tint)] border-[var(--accent)] text-[var(--ink)] hover:bg-[var(--accent)] hover:text-white'
                                : 'bg-neutral-50 border-[var(--rule)] text-[var(--ink)] hover:bg-[var(--surface-subtle)]'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2 mb-1">
                            <span className="text-[11px] font-semibold tracking-wider">{preset.label}</span>
                            {presetSum > 0 && (
                              <span className={`text-xs font-mono font-semibold ${isPresetActive ? 'text-[var(--accent)]' : 'text-[var(--accent)]'}`}>
                                ${presetSum}
                              </span>
                            )}
                          </div>
                          {preset.badge && (
                            <span className={`inline-block text-[8px] font-semibold tracking-widest px-1.5 py-0.5 mb-1.5 ${
                              isPresetActive ? 'bg-[var(--accent)] !text-[var(--on-accent)]' : 'bg-[var(--accent-tint)] text-[var(--accent)]'
                            }`}>
                              {preset.badge}
                            </span>
                          )}
                          <span className={`block text-[10px] normal-case font-medium leading-snug ${isPresetActive ? 'text-white/80' : 'text-[var(--ink-muted)]'}`}>
                            {preset.desc}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {isTrial && (
                <button
                  type="button"
                  onClick={handleTrialToggle}
                  className="flex items-center justify-between p-4 border border-[var(--rule)] bg-[var(--ink)] text-[var(--canvas)] transition-all cursor-pointer"
                >
                  <span className="text-[11px] font-semibold tracking-widest">PERSONAL DEMO SELECTED — CLICK TO SWITCH TO COMMERCIAL</span>
                  <Check size={16} />
                </button>
              )}

              <label className="text-[10px] font-bold tracking-[0.2em] pt-1 block text-[var(--ink-muted)] uppercase">
                CUSTOMIZE LICENSE CATEGORIES
              </label>

              {[
                { id: 'desktop', label: 'DESKTOP / PRINT', hint: 'Print, packaging, merch & commercial artwork', popular: false },
                { id: 'social_web', label: 'SOCIAL MEDIA & WEB', hint: 'Websites, online stores & monetized social channels', popular: false },
                { id: 'logo_branding', label: 'LOGO & BRANDING', hint: 'Wordmarks, client logos & brand identity systems', popular: true },
              ].map((u) => {
                const isActive = selectedUsages.includes(u.id);
                const isDisabled = isCorporate;
                const categoryPrices = (prices as any)?.[u.id] || {};
                const minPrice = Object.values(categoryPrices).map(v => Number(v) || 0).filter(v => v > 0).sort((a, b) => a - b)[0];

                return (
                  <div key={u.id} className="space-y-2">
                    <button onClick={() => toggleUsage(u.id)} 
                      disabled={isDisabled} 
                      className={`w-full flex items-center justify-between p-4 border border-[var(--rule)] transition-all text-left cursor-pointer ${ isDisabled ? 'opacity-20 cursor-not-allowed' : isActive ? 'bg-[var(--ink)] text-[var(--canvas)]' : 'bg-transparent hover:bg-[var(--surface-subtle)]' }`}>
                      <div className="flex flex-col gap-0.5 pr-4">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="text-[11px] font-semibold tracking-widest">{u.label}</span>
                          {u.popular && (
                            <span className={`text-[8px] font-semibold tracking-widest px-1.5 py-0.5 ${isActive ? 'bg-[var(--accent)] !text-[var(--on-accent)]' : 'bg-[var(--accent-tint)] text-[var(--accent)]'}`}>
                              MOST POPULAR
                            </span>
                          )}
                        </div>
                        <span className={`text-[10px] normal-case font-normal tracking-normal ${isActive ? 'text-white/75' : 'text-[var(--ink-muted)]'}`}>{u.hint}</span>
                      </div>
                      <div className="flex items-center gap-3 shrink-0">
                        {minPrice ? <span className={`text-[10px] font-mono font-bold ${isActive ? 'text-white/85' : 'text-[var(--ink-muted)]'}`}>FROM ${minPrice}</span> : null}
                        <Plus size={16} className={`transition-transform duration-300 ${isActive ? 'rotate-45' : ''}`} />
                      </div>
                    </button>
                    
                    {isActive && !isCorporate && (
                      <div className="flex flex-wrap md:flex-nowrap gap-1 pl-4 border-l border-[var(--rule)] animate-in fade-in slide-in-from-top-1">
                        {tierMap[u.id].map((t: {key: string, label: string}) => {
                          const tierVal = Number(categoryPrices[t.key]) || 0;
                          return (
                            <button key={t.key} onClick={() => handleTierSelect(u.id, t.key)}
                              className={`flex-1 min-w-[120px] md:min-w-0 py-3 px-2 border border-[var(--rule)] flex flex-col items-center justify-center gap-1 text-[9px] font-semibold text-center transition-all cursor-pointer ${ selectedTiers[u.id] === t.key ? 'bg-[var(--accent)] !text-[var(--on-accent)] border-[var(--accent)]' : 'bg-[var(--surface)] hover:bg-[var(--surface-subtle)]' }`}>
                              <span className="block leading-tight">{t.label}</span>
                              {tierVal > 0 && <span className="block text-[10px] font-mono opacity-85 leading-tight">${tierVal}</span>}
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </div>
                );
              })}

              {/* COLLAPSIBLE ENTERPRISE & SPECIALTY LICENSES */}
              <div className="pt-1">
                <button
                  type="button"
                  onClick={() => setShowEnterprise((prev) => !prev)}
                  className="w-full py-3 px-4 border border-[var(--rule)] bg-neutral-100 hover:bg-[var(--accent)] hover:text-white transition-colors flex items-center justify-between text-[10px] font-semibold tracking-widest cursor-pointer"
                >
                  <span>MORE LICENSES (APP, SERVER, BROADCAST &amp; CORPORATE)</span>
                  <ChevronDown size={15} className={`transition-transform duration-200 ${showEnterprise ? 'rotate-180' : ''}`} />
                </button>

                {(showEnterprise || isCorporate || selectedUsages.some((u) => ['app', 'server', 'broadcast'].includes(u))) && (
                  <div className="pt-3 space-y-3">
                    {[
                      { id: 'app', label: 'APP / GAME / EBOOK', hint: 'Embedded in mobile apps, games & digital publications' },
                      { id: 'server', label: 'SERVER', hint: 'Cloud tools, SaaS & on-demand design servers' },
                      { id: 'broadcast', label: 'BROADCAST', hint: 'TV, film, streaming & video commercials' },
                    ].map((u) => {
                      const isActive = selectedUsages.includes(u.id);
                      const isDisabled = isCorporate;
                      const categoryPrices = (prices as any)?.[u.id] || {};
                      const minPrice = Object.values(categoryPrices).map(v => Number(v) || 0).filter(v => v > 0).sort((a, b) => a - b)[0];

                      return (
                        <div key={u.id} className="space-y-2">
                          <button onClick={() => toggleUsage(u.id)} 
                            disabled={isDisabled} 
                            className={`w-full flex items-center justify-between p-4 border border-[var(--rule)] transition-all text-left cursor-pointer ${ isDisabled ? 'opacity-20 cursor-not-allowed' : isActive ? 'bg-[var(--ink)] text-[var(--canvas)]' : 'bg-transparent hover:bg-[var(--surface-subtle)]' }`}>
                            <div className="flex flex-col gap-0.5 pr-4">
                              <span className="text-[11px] font-semibold tracking-widest">{u.label}</span>
                              <span className={`text-[10px] normal-case font-normal tracking-normal ${isActive ? 'text-white/75' : 'text-[var(--ink-muted)]'}`}>{u.hint}</span>
                            </div>
                            <div className="flex items-center gap-3 shrink-0">
                              {minPrice ? <span className={`text-[10px] font-mono font-bold ${isActive ? 'text-white/85' : 'text-[var(--ink-muted)]'}`}>FROM ${minPrice}</span> : null}
                              <Plus size={16} className={`transition-transform duration-300 ${isActive ? 'rotate-45' : ''}`} />
                            </div>
                          </button>
                          
                          {isActive && !isCorporate && (
                            <div className="flex flex-wrap md:flex-nowrap gap-1 pl-4 border-l border-[var(--rule)] animate-in fade-in slide-in-from-top-1">
                              {tierMap[u.id].map((t: {key: string, label: string}) => {
                                const tierVal = Number(categoryPrices[t.key]) || 0;
                                return (
                                  <button key={t.key} onClick={() => handleTierSelect(u.id, t.key)}
                                    className={`flex-1 min-w-[120px] md:min-w-0 py-3 px-2 border border-[var(--rule)] flex flex-col items-center justify-center gap-1 text-[9px] font-semibold text-center transition-all cursor-pointer ${ selectedTiers[u.id] === t.key ? 'bg-[var(--accent)] !text-[var(--on-accent)] border-[var(--accent)]' : 'bg-[var(--surface)] hover:bg-[var(--surface-subtle)]' }`}>
                                    <span className="block leading-tight">{t.label}</span>
                                    {tierVal > 0 && <span className="block text-[10px] font-mono opacity-85 leading-tight">${tierVal}</span>}
                                  </button>
                                );
                              })}
                            </div>
                          )}
                        </div>
                      );
                    })}

                    <button onClick={handleCorporateToggle} 
                      className={`w-full flex items-center justify-between p-4 border border-[var(--rule)] transition-all cursor-pointer ${isCorporate ? 'bg-[var(--ink)] text-[var(--canvas)]' : 'bg-[var(--accent-tint)] hover:bg-[var(--accent)] hover:text-white'}`}>
                      <div className="text-left">
                        <span className="block text-[11px] font-semibold tracking-widest text-[var(--accent)]">CORPORATE (ALL-IN-ONE PACKAGE)</span>
                        <span className={`block text-[10px] normal-case font-medium mt-0.5 ${isCorporate ? 'text-white/80' : 'text-[var(--ink-muted)]'}`}>
                          Unlimited seats, worldwide web, logos, apps, server &amp; broadcast
                        </span>
                      </div>
                      <div className="flex items-center gap-3 shrink-0">
                        {prices?.corporate_full_suite ? <span className="text-xs font-mono font-semibold">${prices.corporate_full_suite}</span> : null}
                        {isCorporate ? <Check size={16} /> : <Plus size={16} />}
                      </div>
                    </button>
                  </div>
                )}
              </div>

              {/* DYNAMIC SELF-QUALIFICATION COVERAGE BLOCK */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-2 normal-case font-sans">
                <div className="p-4 border border-[var(--rule)] bg-neutral-50 space-y-2">
                  <span className="text-[10px] font-semibold uppercase tracking-wider text-emerald-500 flex items-center gap-1.5">
                    <ShieldCheck size={13} /> Included In Your Selection
                  </span>
                  <ul className="space-y-1.5 text-xs font-medium text-[var(--ink-muted)] leading-snug">
                    {licenseCoverage.included.map((line) => (
                      <li key={line} className="flex items-start gap-2">
                        <Check size={12} className="text-emerald-500 shrink-0 mt-0.5" />
                        <span>{line}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                {licenseCoverage.notAllowed.length > 0 && (
                  <div className="p-4 border border-[var(--accent)] bg-[var(--accent-tint)] space-y-2">
                    <span className="text-[10px] font-semibold uppercase tracking-wider text-[var(--accent)] flex items-center gap-1.5">
                      <AlertCircle size={13} /> Not Covered (Upgrade Needed)
                    </span>
                    <ul className="space-y-1.5 text-xs font-medium text-[var(--ink-muted)] leading-snug">
                      {licenseCoverage.notAllowed.map((line) => (
                        <li key={line} className="flex items-start gap-2">
                          <X size={12} className="text-[var(--accent)] shrink-0 mt-0.5" />
                          <span>{line}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] normal-case font-sans text-[var(--ink-muted)] pt-1">
                <span>
                  Need a custom or exclusive buyout license?{' '}
                  <Link to="/contact" onClick={closeConfigurator} className="underline font-bold text-[var(--ink)] hover:text-[var(--accent)]">
                    Contact us
                  </Link>
                </span>
                {!isTrial && (
                  <button
                    type="button"
                    onClick={() => setPendingPromoCode(activeStorePromo.code)}
                    className="inline-flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wider text-[var(--accent)] hover:text-[var(--ink)] transition-colors cursor-pointer"
                  >
                    <Tag size={11} /> Save {activeStorePromo.discountPercent}% at checkout with code {activeStorePromo.code}
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* INFO BOXES (Conditional) */}
        {isTrial && (
          <div className="mt-6 p-4 bg-[#EDEBE6] border border-[var(--rule)] border-dashed animate-in fade-in slide-in-from-top-2">
            <span className="text-[10px] font-semibold block mb-1 tracking-widest">FREE VERSION TERMS:</span>
            <p className="text-[9px] normal-case leading-relaxed font-bold italic text-[var(--ink-secondary)]">
              PERSONAL USE ONLY. FREE VERSION FILES HAVE LIMITED CHARACTER SETS. NO COMMERCIAL OR CLIENT WORK ALLOWED.
            </p>
          </div>
        )}

        {isCorporate && (
          <div className="mt-6 p-4 bg-[#EDEBE6] border border-[var(--rule)] border-dashed animate-in fade-in slide-in-from-top-2">
            <span className="text-[10px] font-semibold block mb-1 tracking-widest">CORPORATE TERMS:</span>
            <p className="text-[9px] normal-case leading-relaxed font-bold italic text-[var(--ink-secondary)]">
              COMPREHENSIVE ALL-IN-ONE LICENSE COVERING ALL USAGES (DESKTOP, WEB, LOGO, APP, BROADCAST, AND SERVER) WITH UNLIMITED SEATS. 
            </p>
          </div>
        )}

{/* FIXED: Notifikasi Bundle Saving dengan syarat minimal harga $250 */}
        {!isCorporate && !isTrial && selectedUsages.length > 0 && (
          <div className="mt-6 p-4 bg-[var(--accent)] !text-[var(--on-accent)] border border-[var(--rule)] animate-in fade-in slide-in-from-top-2">
             <p className="text-[10px] font-semibold uppercase tracking-widest leading-tight">
              PROMO: ADD 3+ LICENSES (MIN $250 EACH) TO UNLOCK UP TO 25% BUNDLE DISCOUNT!
            </p>
          </div>
        )}

        {/* FOOTER SECTION */}
        <div className="border-t border-[var(--rule)] border-dashed mt-10 pt-8 flex flex-col md:flex-row justify-between items-center md:items-end gap-8">
          <div className="flex flex-col text-center md:text-left">
            <span className="text-[10px] font-bold tracking-[0.2em] text-[var(--ink-muted)] mb-2">INVESTMENT TOTAL</span>
            <div className="flex items-start justify-center md:justify-start">
              <span className="text-2xl font-bold mt-2 mr-1 tracking-tighter">$</span>
              <span className="text-8xl font-normal tracking-tighter leading-[0.7]">{Number(totalPrice).toFixed(2)}</span>
            </div>
            {/* FIXED: Menampilkan info penghematan di bawah Investment Total */}
            {savingsInfo && (
              <div className="mt-2 animate-in fade-in slide-in-from-left-2">
                <span className="text-[10px] font-semibold text-[var(--accent)] tracking-widest uppercase">
                  You save ${savingsInfo.amount} ({savingsInfo.percent}% OFF)
                </span>
              </div>
            )}
          </div>

          <div className="flex flex-col items-center md:items-end gap-4 w-full md:w-auto">
            <Link to="/license" className="text-[10px] font-semibold underline flex items-center gap-2 hover:text-red-600 transition-colors">
              <Info size={14} /> LICENSE INFORMATION
            </Link>
            
           {!isAdded ? (
              <div className="flex gap-2 w-full md:w-auto">
                <button 
                  onClick={() => handleAdd(false)} 
                  disabled={!isValidSelection}
                  className="flex-1 md:w-[175px] bg-[var(--surface)] text-[var(--ink)] border border-[var(--rule)] py-5 px-4 flex items-center justify-center gap-3 hover:bg-[var(--accent)] hover:text-white transition-all group font-semibold text-[10px] tracking-widest uppercase disabled:opacity-20 disabled:cursor-not-allowed cursor-pointer"
                >
                  ADD TO CART
                </button>
                
                <button 
                  onClick={() => handleAdd(true)} 
                  disabled={!isValidSelection}
                  className="flex-1 md:w-[185px] bg-[var(--ink)] text-[var(--canvas)] py-5 px-4 flex items-center justify-center gap-3 hover:bg-[var(--accent)] hover:text-[var(--ink)] transition-all group font-bold text-[11px] tracking-widest uppercase disabled:opacity-20 disabled:cursor-not-allowed cursor-pointer shadow-xs"
                >
                  CHECKOUT
                  <ArrowRight size={16} className="group-hover:translate-x-1 transition-transform" />
                </button>
              </div>
            ) : (
              <div className="flex flex-col gap-2 w-full md:w-[280px] animate-in fade-in zoom-in-95 duration-300">
                <Link to="/cart" onClick={closeConfigurator} className="w-full bg-[var(--ink)] text-[var(--canvas)] py-5 px-8 flex items-center justify-center gap-4 hover:invert transition-all">
                  <ShoppingCart size={18} /> <span className="text-sm font-semibold tracking-[0.3em]">CHECKOUT</span>
                </Link>
                <button onClick={closeConfigurator} className="w-full py-3 text-[10px] font-semibold border border-[var(--rule)] hover:bg-[var(--accent)] hover:text-white transition-all">
                  CONTINUE SHOPPING
                </button>
              </div>
            )}
          </div>
        </div>
      </div>

      <div className="absolute bottom-0 left-0 w-full z-20 rotate-180"><TicketEdges /></div>
    </div>
  );
};

export default CartCard;
