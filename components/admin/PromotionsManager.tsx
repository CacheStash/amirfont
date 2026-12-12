import React, { useState, useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { Plus, X, Loader2, Search, Send, Calculator, MailCheck, UserCheck, Sparkles, Clock } from 'lucide-react';
import { supabase } from '../../lib/supabase';
import { getActiveStorePromo, getNextUpcomingPromo, getUpcomingAnnualSchedule } from '../../utils/promoSchedule';

interface PromotionsManagerProps {
  onNavigateTab?: (tab: string) => void;
}

const PromotionsManager: React.FC<PromotionsManagerProps> = ({ onNavigateTab }) => {
  const [activeTab, setActiveTab] = useState<'campaigns' | 'coupons' | 'affiliate_coupons'>('coupons');
  const [promos, setPromos] = useState<any[]>([]);
  const [coupons, setCoupons] = useState<any[]>([]);
  const [affiliateCoupons, setAffiliateCoupons] = useState<any[]>([]);
  const [fonts, setFonts] = useState<any[]>([]);
  const [buyersList, setBuyersList] = useState<any[]>([]);
  
  const [loading, setLoading] = useState(true);
  const [isAdding, setIsAdding] = useState(false);
  const [isAddingCoupon, setIsAddingCoupon] = useState(false);
  const [isSendingCoupon, setIsSendingCoupon] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [isDispatching, setIsDispatching] = useState(false);

  // Kalkulator Tawar-Menawar State
  const [calcOriginalPrice, setCalcOriginalPrice] = useState<string>('350');
  const [calcTargetPrice, setCalcTargetPrice] = useState<string>('270');

  // Form State Kupon
  const [couponCode, setCouponCode] = useState('');
  const [couponDiscount, setCouponDiscount] = useState('');
  const [couponMaxUses, setCouponMaxUses] = useState('1');
  const [couponEndDate, setCouponEndDate] = useState('');

  // Form State Dispatch Kupon ke Buyer
  const [searchTxOrEmail, setSearchTxOrEmail] = useState('');
  const [selectedBuyerEmail, setSelectedBuyerEmail] = useState('');
  const [selectedBuyerName, setSelectedBuyerName] = useState('');
  const [selectedCouponId, setSelectedCouponId] = useState('');
  const [showSuggestions, setShowSuggestions] = useState(false);
  const searchContainerRef = useRef<HTMLDivElement>(null);

  // Form State Campaign
  const [editingPromo, setEditingPromo] = useState<any>(null);
  const [promoName, setPromoName] = useState('');
  const [discount, setDiscount] = useState('');
  const [fontSearch, setFontSearch] = useState('');
  const [targetType, setTargetType] = useState<'all' | 'specific'>('specific');
  const [selectedFonts, setSelectedFonts] = useState<string[]>([]);
  const [startDate, setStartDate] = useState(new Date().toISOString().split('T')[0]);
  const [endDate, setEndDate] = useState('');

  useEffect(() => {
    fetchPromos();
    fetchFonts();
    fetchCoupons();
    fetchBuyersData();
  }, []);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (searchContainerRef.current && !searchContainerRef.current.contains(event.target as Node)) {
        setShowSuggestions(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const fetchPromos = async () => {
    const { data } = await supabase.from('promotions').select('*').order('created_at', { ascending: false });
    if (data) setPromos(data);
    setLoading(false);
  };

  const fetchCoupons = async () => {
    const { data } = await supabase.from('coupons').select('*').order('created_at', { ascending: false });
    if (data) {
      setCoupons(data);
      if (data.length > 0 && !selectedCouponId) {
        setSelectedCouponId(data[0].id);
      }

      // Extract affiliate coupons and join with affiliates profile
      const affOnly = data.filter((c: any) => c.affiliate_id);
      if (affOnly.length > 0) {
        const affIds = [...new Set(affOnly.map((c: any) => c.affiliate_id))];
        try {
          const { data: affList } = await supabase
            .from('affiliates')
            .select('id, affiliate_code, paypal_email, commission_rate, user_id')
            .in('id', affIds);

          let userEmailsMap: Record<string, string> = {};
          try {
            const { data: { session } } = await supabase.auth.getSession();
            if (session) {
              const uRes = await fetch('/api/admin/affiliate-users', {
                headers: { 'Authorization': `Bearer ${session.access_token}` }
              });
              const uData = await uRes.json() as any;
              if (uData.success && uData.users) {
                userEmailsMap = uData.users;
              }
            }
          } catch (_) {}

          const affMap = new Map((affList || []).map((a: any) => [
            a.id,
            { ...a, user_email: userEmailsMap[a.user_id] || '' }
          ]));
          setAffiliateCoupons(affOnly.map((c: any) => ({
            ...c,
            affiliate: affMap.get(c.affiliate_id) || null
          })));
        } catch (_) {
          setAffiliateCoupons(affOnly);
        }
      } else {
        setAffiliateCoupons([]);
      }
    }
  };

  const fetchFonts = async () => {
    const { data } = await supabase.from('fonts').select('id, name');
    if (data) setFonts(data);
  };

  const fetchBuyersData = async () => {
    try {
      const { data: buyers } = await supabase
        .from('fontbuyer')
        .select('id, email, full_name');

      const { data: history } = await supabase
        .from('font_history')
        .select('user_id, transaction_id, download_date')
        .order('download_date', { ascending: false });

      if (buyers && buyers.length > 0) {
        const buyerMap: Record<string, { email: string, name: string }> = {};
        buyers.forEach(b => {
          buyerMap[b.id] = {
            email: b.email || '',
            name: b.full_name || 'Customer'
          };
        });

        const combinedList: any[] = [];
        const seenTx = new Set<string>();

        (history || []).forEach(h => {
          const profile = buyerMap[h.user_id];
          if (profile && profile.email && !seenTx.has(`${profile.email}-${h.transaction_id}`)) {
            seenTx.add(`${profile.email}-${h.transaction_id}`);
            combinedList.push({
              email: profile.email,
              name: profile.name,
              transaction_id: h.transaction_id || 'N/A'
            });
          }
        });

        buyers.forEach(b => {
          if (!combinedList.some(item => item.email.toLowerCase() === b.email.toLowerCase())) {
            combinedList.push({
              email: b.email,
              name: b.full_name || 'Customer',
              transaction_id: 'REGISTERED_BUYER'
            });
          }
        });

        setBuyersList(combinedList);
      }
    } catch (e) {
      console.error("Failed to load buyers:", e);
    }
  };

  const handleEdit = (p: any) => {
    setEditingPromo(p);
    setPromoName(p.name);
    setDiscount(p.discount_percent.toString());
    setTargetType(p.type === 'global' ? 'all' : 'specific');
    setSelectedFonts(p.font_ids || []);
    setStartDate(p.start_date);
    setEndDate(p.end_date);
    setIsAdding(true);
  };

  const handleClose = () => {
    setIsAdding(false);
    setEditingPromo(null);
    setPromoName('');
    setDiscount('');
    setEndDate('');
    setSelectedFonts([]);
  };

  const handleApplyBargain = () => {
    const orig = parseFloat(calcOriginalPrice) || 0;
    const target = parseFloat(calcTargetPrice) || 0;
    if (orig <= 0 || target <= 0 || target >= orig) {
      return alert("Target price must be lower than original price!");
    }
    const percent = (((orig - target) / orig) * 100).toFixed(2);
    setCouponDiscount(percent);
    setCouponCode(`DEAL${Math.round(parseFloat(percent))}OFF`);
  };

  const handleSaveCoupon = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!couponCode || !couponDiscount || !couponEndDate) return alert("Complete coupon details!");
    
    setIsSaving(true);
    try {
      const payload = {
        code: couponCode.trim().toUpperCase(),
        discount_type: 'percentage',
        discount_value: parseFloat(couponDiscount),
        max_uses: parseInt(couponMaxUses) || 1,
        start_date: new Date().toISOString().split('T')[0],
        end_date: couponEndDate,
        is_active: true
      };

      const { error } = await supabase.from('coupons').insert([payload]);
      if (error) throw error;

      alert("Coupon created successfully!");
      setIsAddingCoupon(false);
      setCouponCode('');
      setCouponDiscount('');
      setCouponEndDate('');
      fetchCoupons();
    } catch (err: any) {
      alert("Error: " + err.message);
    } finally {
      setIsSaving(false);
    }
  };

  const handleDeleteCoupon = async (id: string) => {
    if (!confirm("Delete this coupon?")) return;
    await supabase.from('coupons').delete().eq('id', id);
    fetchCoupons();
  };

  const handleSelectBuyerSuggestion = (buyer: any) => {
    setSelectedBuyerEmail(buyer.email);
    setSelectedBuyerName(buyer.name && buyer.name !== 'Customer' ? buyer.name : '');
    setSearchTxOrEmail(buyer.email);
    setShowSuggestions(false);
  };

  const handleOpenSendModal = (coupon?: any) => {
    if (coupon) {
      setSelectedCouponId(coupon.id);
    } else if (coupons.length > 0) {
      setSelectedCouponId(coupons[0].id);
    }
    setIsSendingCoupon(true);
  };

  const activeCouponData = coupons.find(c => c.id === selectedCouponId);

  const handleDispatchCouponEmail = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanEmail = (selectedBuyerEmail || searchTxOrEmail).trim().toLowerCase();
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!cleanEmail || !emailRegex.test(cleanEmail)) {
      return alert("Please enter a valid recipient email address (e.g. buyer@domain.com)!");
    }
    if (!activeCouponData) {
      return alert("Please select an active coupon!");
    }

    setIsDispatching(true);
    try {
      const { data: { session } } = await supabase.auth.getSession();
      
      const payload = {
        email: selectedBuyerEmail.trim().toLowerCase(),
        name: selectedBuyerName.trim() || "Customer",
        couponCode: activeCouponData.code,
        discountText: `${activeCouponData.discount_value}% OFF`,
        validUntil: new Date(activeCouponData.end_date).toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' }),
        usageLimit: `Valid for ${activeCouponData.max_uses || 1} use only`
      };

      const res = await fetch('/api/admin/send-coupon', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': session ? `Bearer ${session.access_token}` : ''
        },
        body: JSON.stringify(payload)
      });

      const resData = await res.json() as any;
      if (!res.ok) throw new Error(resData.error || "FAILED_TO_SEND");

      alert(`COUPON EMAIL DISPATCHED TO: ${selectedBuyerEmail}${resData.sender ? `\nSent via: ${resData.sender}` : ''}`);
      setIsSendingCoupon(false);
      setSearchTxOrEmail('');
      setSelectedBuyerEmail('');
      setSelectedBuyerName('');
    } catch (err: any) {
      alert("Dispatch error: " + err.message);
    } finally {
      setIsDispatching(false);
    }
  };

  const handleSavePromo = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!promoName || !discount || !endDate) return alert("Lengkapi data promo!");
    
    setIsSaving(true);
    try {
      const payload = {
        name: promoName,
        discount_percent: parseFloat(discount),
        start_date: startDate,
        end_date: endDate,
        type: targetType === 'all' ? 'global' : 'bundle',
        font_ids: targetType === 'all' ? fonts.map(f => f.id) : selectedFonts,
        is_active: true
      };

      const { error } = editingPromo 
        ? await supabase.from('promotions').update(payload).eq('id', editingPromo.id)
        : await supabase.from('promotions').insert([payload]);

      if (error) throw error;

      alert(editingPromo ? "Promotion updated!" : "Promotion launched!");
      handleClose();
      fetchPromos();
    } catch (err: any) {
      alert("Error: " + err.message);
    } finally {
      setIsSaving(false);
    }
  };

  const handleDelete = async (id: string) => {
    if (!confirm("Hapus promo ini?")) return;
    await supabase.from('promotions').delete().eq('id', id);
    fetchPromos();
  };

  const filteredBuyers = buyersList.filter(b => {
    const q = searchTxOrEmail.toLowerCase().trim();
    if (!q) return true;
    return (
      b.email.toLowerCase().includes(q) ||
      b.name.toLowerCase().includes(q) ||
      b.transaction_id?.toLowerCase().includes(q)
    );
  });

  return (
    <div className="space-y-8 font-sans">
      {/* HEADER DAN TAB SWITCHER */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-end border-b border-[var(--rule)] pb-6 gap-4">
        <div>
          <h2 className="text-4xl font-normal uppercase tracking-tight">Promotions & Coupons</h2>
          <div className="flex gap-4 mt-2">
            <button 
              onClick={() => setActiveTab('campaigns')}
              className={`text-xs font-semibold uppercase tracking-wider pb-1 border-b-2 transition-all ${ activeTab === 'campaigns' ? 'border-[var(--rule)] text-[var(--ink)]' : 'border-transparent text-[var(--ink-muted)]' }`}
            >
              Store Campaigns
            </button>
            <button 
              onClick={() => setActiveTab('coupons')}
              className={`text-xs font-semibold uppercase tracking-wider pb-1 border-b-2 transition-all ${ activeTab === 'coupons' ? 'border-[var(--rule)] text-[var(--ink)]' : 'border-transparent text-[var(--ink-muted)]' }`}
            >
              Store Coupons ({coupons.filter(c => !c.affiliate_id).length})
            </button>
            <button 
              onClick={() => setActiveTab('affiliate_coupons')}
              className={`text-xs font-semibold uppercase tracking-wider pb-1 border-b-2 transition-all ${ activeTab === 'affiliate_coupons' ? 'border-[var(--rule)] text-[var(--ink)]' : 'border-transparent text-[var(--ink-muted)]' }`}
            >
              Partner Coupons ({affiliateCoupons.length})
            </button>
          </div>
        </div>

        {/* TOP ACTION BUTTONS */}
        <div className="flex flex-wrap gap-3">
          {activeTab === 'campaigns' ? (
            <button 
              onClick={() => setIsAdding(true)}
              className="bg-[var(--ink)] text-[var(--canvas)] px-6 py-3 font-bold uppercase text-xs flex items-center gap-2 hover:bg-[var(--accent)] transition-all"
            >
              <Plus size={16} /> Create Promo
            </button>
          ) : (
            <div className="flex items-center gap-3">
              <button 
                onClick={() => {
                  if (onNavigateTab) onNavigateTab('broadcast');
                  else window.dispatchEvent(new CustomEvent('admin-switch-tab', { detail: 'broadcast' }));
                }}
                className="bg-[var(--accent)] text-[var(--on-accent)] px-6 py-3 font-semibold uppercase text-xs flex items-center gap-2 border border-[var(--rule)] hover:bg-[var(--accent)] hover:text-white transition-all cursor-pointer"
              >
                <Send size={15} /> Send in Broadcast Studio
              </button>
              <button 
                onClick={() => setIsAddingCoupon(true)}
                className="bg-[var(--ink)] text-[var(--canvas)] px-6 py-3 font-bold uppercase text-xs flex items-center gap-2 hover:bg-[var(--accent)] transition-all"
              >
                <Plus size={16} /> Generate Coupon
              </button>
            </div>
          )}
        </div>
      </div>

      {/* TAB 1: PROMO LIST (STORE CAMPAIGNS) */}
      {activeTab === 'campaigns' && (
        <div className="space-y-8">
          {/* AUTO-SCHEDULE PROMO ENGINE MONITOR */}
          {(() => {
            const activeAuto = getActiveStorePromo();
            const nextAuto = getNextUpcomingPromo();
            const upcomingList = getUpcomingAnnualSchedule();
            return (
              <div className="border border-[var(--rule)] bg-[var(--surface)] p-6 space-y-6">
                <div className="border-b border-[var(--rule)] pb-4">
                  <span className="text-[11px] font-semibold uppercase tracking-widest text-[var(--accent)] flex items-center gap-1.5">
                    <Sparkles size={13} /> Auto-Schedule Global Promo Engine (Live)
                  </span>
                  <p className="text-xs text-[var(--ink-secondary)] mt-1">
                    100% deterministic global calendar (New Year, Ramadan, Eid al-Fitr, St. Patrick&apos;s, Earth Day, Halloween, Black Friday/Cyber Monday, Christmas). Adjacent events (&le; 3 days) auto-merge; gaps default to 15% OFF.
                  </p>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="p-4 border border-[var(--rule)] bg-[var(--accent)]">
                    <div className="flex items-center justify-between gap-2 mb-2">
                      <span className="text-[10px] font-semibold uppercase tracking-widest bg-[var(--ink)] text-[var(--canvas)] px-2 py-0.5">
                        ACTIVE NOW ON STOREFRONT
                      </span>
                      <span className="text-xs font-mono font-semibold">
                        {activeAuto.discountPercent}% OFF
                      </span>
                    </div>
                    <h4 className="text-xl font-semibold uppercase">{activeAuto.title}</h4>
                    <div className="mt-2 flex flex-wrap items-center gap-3 text-xs font-bold">
                      <span>Code: <strong className="font-mono">{activeAuto.code}</strong></span>
                      <span>· {activeAuto.endsLabel}</span>
                      <span className="text-[10px] uppercase px-1.5 py-0.5 bg-[var(--surface)] border border-[var(--rule)]">
                        {activeAuto.isDefaultFallback ? 'Default 15% Gap Offer' : activeAuto.isMerged ? 'Auto-Merged Event' : 'Scheduled Event'}
                      </span>
                    </div>
                  </div>

                  {nextAuto && (
                    <div className="p-4 border border-[var(--rule)] bg-neutral-50">
                      <div className="flex items-center justify-between gap-2 mb-2">
                        <span className="text-[10px] font-semibold uppercase tracking-widest text-[var(--accent)] flex items-center gap-1">
                          <Clock size={11} /> NEXT SCHEDULED EVENT
                        </span>
                        <span className="text-[10px] font-mono font-semibold px-2 py-0.5 border border-[var(--rule)] bg-[var(--surface)]">
                          In {nextAuto.daysUntil} day{nextAuto.daysUntil === 1 ? '' : 's'}
                        </span>
                      </div>
                      <h4 className="text-xl font-semibold uppercase">{nextAuto.title}</h4>
                      <div className="mt-2 flex flex-wrap items-center gap-3 text-xs font-medium text-[var(--ink)]">
                        <span>Code: <strong className="font-mono font-semibold">{nextAuto.code}</strong></span>
                        <span>· <strong>{nextAuto.discountPercent}% OFF</strong></span>
                        <span>· {nextAuto.start.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })} – {nextAuto.end.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}</span>
                      </div>
                    </div>
                  )}
                </div>

                <div>
                  <span className="text-[10px] font-semibold uppercase tracking-widest text-[var(--ink-secondary)] block mb-2.5">
                    Upcoming 12-Month Global Calendar ({upcomingList.length} Events)
                  </span>
                  <div className="overflow-x-auto border border-[var(--rule)]">
                    <table className="w-full text-left text-xs">
                      <thead>
                        <tr className="bg-[var(--ink)] text-[var(--canvas)] text-[10px] uppercase tracking-wider">
                          <th className="p-2.5">Event Title</th>
                          <th className="p-2.5">Window</th>
                          <th className="p-2.5">Discount</th>
                          <th className="p-2.5">Code</th>
                          <th className="p-2.5">Status</th>
                        </tr>
                      </thead>
                      <tbody>
                        {upcomingList.map((ev) => (
                          <tr key={ev.id} className="border-b border-[var(--rule)] last:border-0">
                            <td className="p-2.5 font-bold">
                              {ev.title}
                              {ev.isMerged && (
                                <span className="ml-2 text-[9px] font-mono uppercase px-1.5 py-0.5 bg-[var(--accent)] border border-[var(--rule)]">
                                  Merged
                                </span>
                              )}
                            </td>
                            <td className="p-2.5 font-mono text-[11px]">
                              {ev.start.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })} – {ev.end.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}
                            </td>
                            <td className="p-2.5 font-mono font-semibold text-[var(--accent)]">{ev.discountPercent}% OFF</td>
                            <td className="p-2.5 font-mono font-semibold">{ev.code}</td>
                            <td className="p-2.5">
                              <span className={`text-[9px] font-semibold uppercase px-2 py-0.5 border border-[var(--rule)] ${
                                ev.status === 'active' ? 'bg-green-400 text-[var(--ink)]' : 'bg-[var(--surface-subtle)] text-[var(--ink-secondary)]'
                              }`}>
                                {ev.status}
                              </span>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>
            );
          })()}

          <div>
            <h3 className="text-xs font-semibold uppercase tracking-widest text-[var(--ink-muted)] mb-4">Manual Override Campaigns (Supabase)</h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {loading ? (
            <div className="col-span-2 p-20 text-center font-bold text-xs uppercase animate-pulse tracking-widest text-[var(--ink-muted)]">Loading campaigns...</div>
          ) : promos.length === 0 ? (
            <div className="col-span-2 p-20 border-2 border-dashed border-[var(--rule)] text-center text-[var(--ink-muted)] font-bold text-xs uppercase tracking-widest">No active promotions.</div>
          ) : (
            promos.map(p => (
              <div key={p.id} className="border border-[var(--rule)] p-6 bg-[var(--surface)]">
                <div className="flex justify-between items-start mb-4">
                  <span className="bg-[var(--accent-tint)] text-[var(--accent)] px-2 py-1 text-[10px] font-bold uppercase border border-[var(--rule)]">
                    {p.discount_percent}% OFF
                  </span>
                  <span className="text-[10px] font-bold uppercase text-[var(--ink-muted)] tracking-wider">
                    Ends: {p.end_date}
                  </span>
                </div>
                <h3 className="text-xl font-bold uppercase mb-1">{p.name}</h3>
                <p className="text-[10px] font-bold text-[var(--ink-muted)] mb-4 uppercase tracking-wide">
                  {p.type === 'global' ? 'Store-wide Sale' : `${p.font_ids?.length} Fonts Selected`}
                </p>
                <div className="flex gap-4">
                  <button 
                    onClick={() => handleEdit(p)} 
                    className="text-xs font-bold border-b border-[var(--rule)] uppercase"
                  >
                    Edit Campaign
                  </button>
                  <button onClick={() => handleDelete(p.id)} className="text-red-500 font-bold uppercase text-xs border-b-2 border-red-500">
                    End Campaign
                  </button>
                </div>
              </div>
            ))
          )}
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: COUPONS LIST (BARGAIN DEALS) */}
      {activeTab === 'coupons' && (
        <div className="space-y-6">
          <div className="border border-[var(--rule)] p-5 bg-[var(--surface-subtle)] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <span className="font-semibold text-[var(--ink)] uppercase tracking-wider block text-xs mb-1">
                Visual Email Dispatch in Broadcast Studio
              </span>
              <span className="text-[var(--ink-muted)] text-[11px] font-bold leading-relaxed">
                Send personal negotiated discount vouchers to individual clients or customer segments with live email preview and price request calculator.
              </span>
            </div>
            <button
              type="button"
              onClick={() => {
                if (onNavigateTab) onNavigateTab('broadcast');
                else window.dispatchEvent(new CustomEvent('admin-switch-tab', { detail: 'broadcast' }));
              }}
              className="px-5 py-2.5 bg-[var(--ink)] text-[var(--canvas)] text-[10px] uppercase font-semibold tracking-wider hover:bg-[var(--accent)] hover:text-[var(--ink)] border border-[var(--rule)] transition-all whitespace-nowrap cursor-pointer self-start sm:self-auto"
            >
              Open in Broadcast Studio &rarr;
            </button>
          </div>

          {(() => {
            const storeCoupons = coupons.filter(c => !c.affiliate_id);
            return (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                {storeCoupons.length === 0 ? (
                  <div className="col-span-2 p-20 border-2 border-dashed border-[var(--rule)] text-center text-[var(--ink-muted)] font-bold text-xs uppercase tracking-widest">
                    No store coupons generated yet.
                  </div>
                ) : (
                  storeCoupons.map(c => (
                    <div key={c.id} className="border border-[var(--rule)] p-6 bg-[var(--surface)] flex flex-col justify-between">
                      <div>
                        <div className="flex justify-between items-start mb-4">
                          <span className="bg-[var(--accent)] text-[var(--on-accent)] px-2 py-1 text-xs font-semibold uppercase border border-[var(--rule)] tracking-widest">
                            {c.code}
                          </span>
                          <span className="text-[10px] font-bold uppercase text-[var(--ink-muted)] tracking-wider">
                            Ends: {c.end_date}
                          </span>
                        </div>
                        <h3 className="text-2xl font-semibold uppercase mb-1">{c.discount_value}% OFF</h3>
                        <p className="text-[10px] font-bold text-[var(--ink-muted)] mb-4 uppercase tracking-wide">
                          Usage: {c.used_count} / {c.max_uses || '∞'} Redemptions
                        </p>
                      </div>
                      <div className="flex justify-between items-center pt-4 border-t border-[var(--rule)]">
                        <button 
                          onClick={() => handleOpenSendModal(c)}
                          className="text-xs font-semibold uppercase text-[var(--ink)] hover:text-[var(--accent)] flex items-center gap-1.5 transition-colors"
                        >
                          <Send size={13} /> Send to Buyer
                        </button>
                        <button onClick={() => handleDeleteCoupon(c.id)} className="text-red-500 font-bold uppercase text-xs border-b-2 border-red-500">
                          Revoke
                        </button>
                      </div>
                    </div>
                  ))
                )}
              </div>
            );
          })()}
      </div>
    )}

      {/* TAB 3: AFFILIATE / PARTNER COUPONS */}
      {activeTab === 'affiliate_coupons' && (
        <div className="space-y-6">
          <div className="border border-[var(--rule)] p-5 bg-[var(--surface-subtle)] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <span className="font-semibold text-[var(--ink)] uppercase tracking-wider block text-xs mb-1">
                Affiliate Partner Discount Vouchers
              </span>
              <span className="text-[var(--ink-muted)] text-[11px] font-bold leading-relaxed">
                Audience promo coupons generated by affiliate creators. Affiliates can offer 10% to 30% discounts to drive sales volume while earning 20% net commissions.
              </span>
            </div>
            <span className="px-3 py-1 bg-[var(--ink)] text-[var(--canvas)] text-xs font-semibold uppercase font-mono border border-[var(--rule)] shrink-0">
              {affiliateCoupons.length} Active Codes
            </span>
          </div>

          <div className="border border-[var(--rule)] bg-[var(--surface)] overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="border-b border-[var(--rule)] bg-[var(--surface-subtle)] uppercase text-[10px] font-semibold text-[var(--ink)] tracking-wider">
                  <th className="p-3">Coupon Code</th>
                  <th className="p-3">Discount</th>
                  <th className="p-3">Affiliate User / Email</th>
                  <th className="p-3">PayPal Payout Email</th>
                  <th className="p-3 text-center">Uses</th>
                  <th className="p-3">Expires</th>
                  <th className="p-3 text-center">Status</th>
                  <th className="p-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y border-[var(--rule)] font-mono">
                {affiliateCoupons.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="p-8 text-center text-[var(--ink-muted)] font-sans font-bold">
                      No affiliate coupons created yet.
                    </td>
                  </tr>
                ) : (
                  affiliateCoupons.map((c) => (
                    <tr key={c.id} className="hover:bg-[var(--accent-tint)] transition-colors">
                      <td className="p-3">
                        <span className="bg-[var(--accent)] text-[var(--on-accent)] px-2 py-0.5 border border-[var(--rule)] font-semibold uppercase tracking-wider">
                          {c.code}
                        </span>
                      </td>
                      <td className="p-3 font-semibold text-emerald-500 text-sm">
                        {c.discount_percentage || c.discount_value}% OFF
                      </td>
                      <td className="p-3 text-[var(--ink)] font-sans">
                        <div className="font-bold text-xs truncate max-w-[200px]" title={c.affiliate?.user_email || c.affiliate?.paypal_email}>
                          {c.affiliate?.user_email || c.affiliate?.paypal_email || c.affiliate?.affiliate_code || 'N/A'}
                        </div>
                        {c.affiliate?.affiliate_code && (
                          <div className="text-[10px] text-[var(--ink-muted)] font-mono font-bold">
                            Code: {c.affiliate.affiliate_code}
                          </div>
                        )}
                      </td>
                      <td className="p-3 text-[var(--ink-secondary)] truncate max-w-[200px]">
                        {c.affiliate?.paypal_email || 'No email registered'}
                      </td>
                      <td className="p-3 text-center font-semibold">
                        {c.used_count || 0}
                      </td>
                      <td className="p-3 text-[var(--ink-secondary)] text-[11px] whitespace-nowrap">
                        {c.end_date || 'Ongoing'}
                      </td>
                      <td className="p-3 text-center">
                        <span className={`px-2 py-0.5 border border-[var(--rule)] text-[9px] font-semibold uppercase ${ c.is_active ? 'bg-green-200 text-green-950' : 'bg-[var(--surface-subtle)] text-[var(--ink-secondary)]' }`}>
                          {c.is_active ? 'Active' : 'Inactive'}
                        </span>
                      </td>
                      <td className="p-3 text-right">
                        <button
                          onClick={() => handleDeleteCoupon(c.id)}
                          className="text-red-600 hover:text-[var(--ink)] font-semibold uppercase text-[10px] border-b border-red-600 cursor-pointer"
                        >
                          Revoke
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* MODAL 1: GENERATOR KUPON & KALKULATOR TAWARAN (PORTAL) */}
      {isAddingCoupon && createPortal(
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-[9999] flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-[var(--surface)] border border-[var(--rule)] p-8 max-w-lg w-full animate-in zoom-in-95 my-8">
            <div className="flex justify-between items-start mb-6 border-b border-[var(--rule)] pb-4">
              <h3 className="text-2xl font-semibold uppercase">Bargain Coupon Generator</h3>
              <button onClick={() => setIsAddingCoupon(false)} className="p-1 hover:bg-[var(--accent)] hover:text-white transition-colors"><X size={20} /></button>
            </div>

            {/* KALKULATOR SECTION */}
            <div className="p-4 bg-[#EDEBE6] border border-[var(--rule)] border-dashed mb-6 space-y-3">
              <span className="text-[10px] font-semibold tracking-widest uppercase block text-[var(--ink-secondary)] flex items-center gap-1.5">
                <Calculator size={14} /> BARGAIN CALCULATOR (Auto Percentage)
              </span>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-[9px] font-bold uppercase block text-[var(--ink-muted)]">Original Price ($)</label>
                  <input 
                    type="number" 
                    value={calcOriginalPrice} 
                    onChange={e => setCalcOriginalPrice(e.target.value)} 
                    className="w-full border border-[var(--rule)] p-2 font-mono font-bold text-xs bg-[var(--surface)]" 
                    placeholder="350"
                  />
                </div>
                <div>
                  <label className="text-[9px] font-bold uppercase block text-[var(--ink-muted)]">Deal Price ($)</label>
                  <input 
                    type="number" 
                    value={calcTargetPrice} 
                    onChange={e => setCalcTargetPrice(e.target.value)} 
                    className="w-full border border-[var(--rule)] p-2 font-mono font-bold text-xs bg-[var(--surface)]" 
                    placeholder="270"
                  />
                </div>
              </div>
              <button 
                type="button" 
                onClick={handleApplyBargain}
                className="w-full py-2 bg-[var(--ink)] text-[var(--canvas)] text-[10px] font-semibold uppercase hover:bg-[var(--accent)] transition-all"
              >
                Calculate & Apply Percentage
              </button>
            </div>

            {/* FORM KUPON */}
            <form onSubmit={handleSaveCoupon} className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-1">
                  <label className="block text-xs font-bold uppercase tracking-wider text-[var(--ink-muted)]">Coupon Code</label>
                  <input 
                    type="text" 
                    value={couponCode} 
                    onChange={e => setCouponCode(e.target.value.toUpperCase())} 
                    className="w-full border border-[var(--rule)] p-2 font-mono font-bold uppercase text-sm outline-none focus:bg-[var(--surface-subtle)]" 
                    placeholder="SAVE23" 
                  />
                </div>
                <div className="space-y-1">
                  <label className="block text-xs font-bold uppercase tracking-wider text-[var(--ink-muted)]">Discount (%)</label>
                  <input 
                    type="number" 
                    step="0.01"
                    value={couponDiscount} 
                    onChange={e => setCouponDiscount(e.target.value)} 
                    className="w-full border border-[var(--rule)] p-2 font-bold text-sm outline-none" 
                    placeholder="22.86" 
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-1">
                  <label className="block text-xs font-bold uppercase tracking-wider text-[var(--ink-muted)]">Max Usage (Limit)</label>
                  <input 
                    type="number" 
                    value={couponMaxUses} 
                    onChange={e => setCouponMaxUses(e.target.value)} 
                    className="w-full border border-[var(--rule)] p-2 font-bold text-sm outline-none" 
                    placeholder="1" 
                  />
                </div>
                <div className="space-y-1">
                  <label className="block text-xs font-bold uppercase tracking-wider text-[var(--ink-muted)]">Expiry Date</label>
                  <input 
                    type="date" 
                    value={couponEndDate} 
                    onChange={e => setCouponEndDate(e.target.value)} 
                    className="w-full border border-[var(--rule)] p-2 font-bold uppercase text-xs outline-none focus:bg-[var(--surface-subtle)]" 
                  />
                </div>
              </div>

              <button 
                type="submit" 
                disabled={isSaving}
                className="w-full bg-[var(--ink)] text-[var(--canvas)] p-4 font-semibold uppercase text-xs flex justify-center items-center gap-2 mt-4"
              >
                {isSaving ? <Loader2 className="animate-spin" size={16} /> : "Save & Activate Coupon"}
              </button>
            </form>
          </div>
        </div>,
        document.body
      )}

      {/* MODAL 2: DISPATCH COUPON TO BUYER (PORTAL - SUBQI STYLE) */}
      {isSendingCoupon && createPortal(
        <div className="fixed inset-0 bg-black/70 backdrop-blur-md z-[9999] flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-[var(--surface)] border border-[var(--rule)] max-w-2xl w-full p-8 animate-in zoom-in-95 my-8 max-h-[90vh] overflow-y-auto font-mono text-[var(--ink)]">
            <div className="flex justify-between items-start mb-6 border-b border-[var(--rule)] pb-4">
              <div>
                <span className="text-[10px] font-semibold uppercase tracking-widest text-[var(--accent)] block mb-1">Direct Outreach</span>
                <h3 className="text-3xl font-semibold uppercase flex items-center gap-2">
                  <MailCheck size={28} /> Send Coupon Gift
                </h3>
              </div>
              <button onClick={() => setIsSendingCoupon(false)} className="p-1 hover:bg-[var(--accent)] hover:text-white transition-colors"><X size={20} /></button>
            </div>

            <form onSubmit={handleDispatchCouponEmail} className="space-y-6">
              {/* Recipient Email: Direct Input or Search History */}
              <div ref={searchContainerRef} className="space-y-2 relative">
                <div className="flex justify-between items-baseline">
                  <label className="block text-[10px] font-semibold uppercase tracking-wider text-[var(--ink)]">
                    Recipient Email
                  </label>
                  <span className="text-[9px] text-[var(--accent)] font-bold">
                    Direct Email or Search Past Buyers
                  </span>
                </div>
                <div className="relative">
                  <input 
                    type="email"
                    value={searchTxOrEmail}
                    onFocus={() => setShowSuggestions(true)}
                    onChange={(e) => {
                      const val = e.target.value;
                      setSearchTxOrEmail(val);
                      setSelectedBuyerEmail(val.trim());
                      setShowSuggestions(true);
                    }}
                    placeholder="Enter any prospect email (e.g. buyer@studio.com) or search..."
                    className="w-full border border-[var(--rule)] p-3 text-xs font-bold outline-none placeholder:text-[var(--ink-muted)] pr-8 bg-[var(--surface)] focus:bg-[#FFFBEA]"
                    required
                  />
                  <Search className="absolute right-3 top-3.5 opacity-40 pointer-events-none" size={16} />
                </div>

                {/* Autocomplete Dropdown List */}
                {showSuggestions && filteredBuyers.length > 0 && searchTxOrEmail.length > 0 && (
                  <div className="absolute top-full left-0 right-0 z-50 mt-1 border border-[var(--rule)] bg-[var(--surface)] max-h-48 overflow-y-auto divide-y divide-black/10">
                    <div className="p-1.5 bg-[var(--ink)] text-[var(--canvas)] text-[9px] font-semibold uppercase tracking-wider">
                      Recent Buyer Suggestions ({filteredBuyers.length})
                    </div>
                    {filteredBuyers.slice(0, 8).map((b, i) => (
                      <div 
                        key={i} 
                        onClick={() => handleSelectBuyerSuggestion(b)}
                        className="p-3 text-xs hover:bg-[var(--accent-tint)] cursor-pointer flex justify-between items-center transition-colors group"
                      >
                        <div className="flex flex-col">
                          <span className="font-semibold text-[var(--ink)]">{b.email}</span>
                          <span className="text-[10px] opacity-60 italic">{b.name}</span>
                        </div>
                        <span className="text-[10px] font-bold bg-[var(--ink)] text-[var(--canvas)] px-2 py-0.5">
                          {b.transaction_id}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Recipient Full Name */}
              <div className="space-y-1">
                <div className="flex justify-between items-center">
                  <label className="block text-[10px] font-semibold uppercase tracking-wider text-[var(--ink)]">
                    Recipient Name (Optional)
                  </label>
                  {selectedBuyerName && (
                    <span className="text-[9px] text-emerald-500 font-bold flex items-center gap-1">
                      <UserCheck size={12} /> Personalized Greeting
                    </span>
                  )}
                </div>
                <input 
                  type="text" 
                  value={selectedBuyerName} 
                  onChange={e => setSelectedBuyerName(e.target.value.replace(/\b\w/g, l => l.toUpperCase()))} 
                  className="w-full border border-[var(--rule)] p-3 font-bold text-xs outline-none bg-[var(--surface)] focus:bg-[#FFFBEA]" 
                  placeholder="Customer / Full Name (Defaults to 'Customer')" 
                />
              </div>

              {/* Coupon Selector */}
              <div className="space-y-2">
                <label className="block text-[10px] font-semibold uppercase tracking-wider text-[var(--ink)]">
                  Select Active Coupon to Send
                </label>
                <select 
                  value={selectedCouponId}
                  onChange={e => setSelectedCouponId(e.target.value)}
                  className="w-full border border-[var(--rule)] p-3 font-bold text-xs uppercase outline-none cursor-pointer bg-[var(--surface)]"
                  required
                >
                  {coupons.map(c => (
                    <option key={c.id} value={c.id} className="font-mono font-bold">
                      {c.code} — {c.discount_value}% OFF (Expires: {new Date(c.end_date).toLocaleDateString()})
                    </option>
                  ))}
                </select>
              </div>

              {/* Live Preview Box */}
              {activeCouponData && (
                <div className="p-4 border border-dashed border-[var(--rule)] bg-[#EDEBE6] space-y-2 text-xs">
                  <span className="text-[10px] font-semibold uppercase tracking-widest text-[var(--accent)] block mb-2">Live Template Data:</span>
                  <div className="flex justify-between border-b border-[var(--rule)] pb-1">
                    <span className="opacity-50">Recipient:</span>
                    <span className="font-bold">{selectedBuyerEmail || searchTxOrEmail || "Enter recipient email above..."}</span>
                  </div>
                  <div className="flex justify-between border-b border-[var(--rule)] pb-1">
                    <span className="opacity-50">Greeting:</span>
                    <span className="font-bold">Hello {selectedBuyerName || "Customer"},</span>
                  </div>
                  <div className="flex justify-between border-b border-[var(--rule)] pb-1">
                    <span className="opacity-50">Coupon Code:</span>
                    <span className="font-semibold bg-[var(--ink)] text-[var(--canvas)] px-2 py-0.5">{activeCouponData.code}</span>
                  </div>
                  <div className="flex justify-between border-b border-[var(--rule)] pb-1">
                    <span className="opacity-50">Discount:</span>
                    <span className="font-bold">{activeCouponData.discount_value}% OFF</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="opacity-50">Valid Until:</span>
                    <span className="font-bold">{new Date(activeCouponData.end_date).toLocaleDateString()}</span>
                  </div>
                </div>
              )}

              <button 
                type="submit" 
                disabled={isDispatching || !(selectedBuyerEmail || searchTxOrEmail)?.includes('@')}
                className="w-full bg-[var(--ink)] text-[var(--canvas)] py-4 font-semibold text-xs uppercase tracking-[0.2em] hover:bg-[var(--accent)] hover:text-[var(--ink)] border border-[var(--rule)] transition-all disabled:opacity-40 flex justify-center items-center gap-2 cursor-pointer disabled:cursor-not-allowed"
              >
                {isDispatching ? <Loader2 className="animate-spin" size={16} /> : "Dispatch Email via GAS"}
              </button>
            </form>
          </div>
        </div>,
        document.body
      )}

      {/* MODAL FORM CAMPAIGN */}
      {isAdding && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm z-[9999] flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-[var(--surface)] border border-[var(--rule)] p-8 max-w-lg w-full my-8">
            <div className="flex justify-between items-start mb-6">
              <h3 className="text-2xl font-bold uppercase">Configure Promo</h3>
              <button onClick={handleClose}><X size={20} /></button>
            </div>

            <form onSubmit={handleSavePromo} className="space-y-4">
              <div className="space-y-1">
                <label className="block text-xs font-bold uppercase tracking-wider text-[var(--ink-muted)]">Campaign Name</label>
                <input type="text" value={promoName} onChange={e => setPromoName(e.target.value)} className="w-full border border-[var(--rule)] p-2 font-bold uppercase text-sm outline-none focus:bg-[var(--surface-subtle)]" placeholder="E.G. RAMADAN SALE" />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-1">
                  <label className="block text-xs font-bold uppercase tracking-wider text-[var(--ink-muted)]">Discount (%)</label>
                  <input type="number" value={discount} onChange={e => setDiscount(e.target.value)} className="w-full border border-[var(--rule)] p-2 font-bold text-sm outline-none" placeholder="30" />
                </div>
                <div className="space-y-1">
                  <label className="block text-xs font-bold uppercase tracking-wider text-[var(--ink-muted)]">End Date</label>
                  <input type="date" value={endDate} onChange={e => setEndDate(e.target.value)} className="w-full border border-[var(--rule)] p-2 font-bold uppercase text-xs outline-none focus:bg-[var(--surface-subtle)]" />
                </div>
              </div>

              <div className="space-y-2 pt-2">
                <label className="block text-xs font-bold uppercase tracking-wider text-[var(--ink-muted)]">Target Fonts</label>
                <div className="flex gap-4 mb-2">
                  <label className="flex items-center gap-2 text-xs font-bold uppercase cursor-pointer">
                    <input type="radio" checked={targetType === 'all'} onChange={() => setTargetType('all')} /> ALL FONTS
                  </label>
                  <label className="flex items-center gap-2 text-xs font-bold uppercase cursor-pointer">
                    <input type="radio" checked={targetType === 'specific'} onChange={() => setTargetType('specific')} /> SELECT FONTS
                  </label>
                </div>

                {targetType === 'specific' && (
                  <div className="max-h-32 overflow-y-auto border border-[var(--rule)] p-2 space-y-1 bg-[var(--surface-subtle)]">
                    <div className="sticky top-0 bg-[var(--surface-subtle)] pb-2 mb-2 border-b border-[var(--rule)] z-10">
                      <input 
                        type="text"
                        placeholder="Search font..."
                        className="w-full p-2 text-[10px] font-bold uppercase border border-[var(--rule)] outline-none focus:bg-[var(--surface-subtle)]"
                        value={fontSearch}
                        onChange={(e) => setFontSearch(e.target.value)}
                      />
                    </div>
                    {fonts
                      .filter(f => f.name.toLowerCase().includes(fontSearch.toLowerCase()))
                      .map(f => (
                      <label key={f.id} className="flex items-center gap-2 text-[10px] font-bold uppercase cursor-pointer hover:bg-[var(--surface)] p-1">
                        <input 
                          type="checkbox" 
                          checked={selectedFonts.includes(f.id)}
                          onChange={(e) => {
                            if (e.target.checked) setSelectedFonts([...selectedFonts, f.id]);
                            else setSelectedFonts(selectedFonts.filter(id => id !== f.id));
                          }}
                        /> {f.name}
                      </label>
                    ))}
                  </div>
                )}
              </div>

              <button 
                type="submit" 
                disabled={isSaving}
                className="w-full bg-[var(--ink)] text-[var(--canvas)] p-4 font-bold uppercase text-xs flex justify-center items-center gap-2"
              >
                {isSaving ? <Loader2 className="animate-spin" size={16} /> : "Launch Campaign"}
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default PromotionsManager;
