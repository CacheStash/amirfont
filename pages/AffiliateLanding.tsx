/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useOperation } from '../lib/useOperation';
import { useClipboard } from '../lib/useClipboard';
import React, { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { supabase } from '../lib/supabase';
import { 
  ArrowLeft, ArrowRight, ArrowUpRight, Sparkles, 
  Coins, CheckCircle2, Copy, Check, TrendingUp, Layers, 
  DollarSign, Clock, ShieldCheck, Zap, HeartHandshake, MousePointerClick,
  Tag, MapPin, Phone, UserCheck, User, RefreshCw, AlertCircle,
  Award, Star, RotateCcw, Percent, Trophy
} from 'lucide-react';
import { EARNING_BADGE_LEVELS, MILESTONE_TIERS } from '../utils/affiliateMilestone';
import { COUNTRIES, PROVINCES_BY_COUNTRY, getDummyAffiliateData, syncAffiliateCoupon, findCountryByName, getCitiesForState, detectClientLocation } from '../utils/affiliateGeo';
import { CountryCombobox } from '../components/CountryCombobox';
import { PhoneDialCombobox } from '../components/PhoneDialCombobox';
import { InContextCardWrapper, InContextAddSectionButton } from '../components/admin/InContextCardWrapper';

interface ContentItem {
  id?: string;
  title: string;
  content: string;
  section_id: string;
  category: string;
  sort_order: number;
  type?: string;
}

const AffiliateLanding: React.FC = () => {
  const [sessionUser, setSessionUser] = useState<any>(null);
  const [existingAffiliate, setExistingAffiliate] = useState<any>(null);
  const [fullName, setFullName] = useState('');
  const [affiliateCode, setAffiliateCode] = useState('');
  const [codeAvailability, setCodeAvailability] = useState<'idle' | 'checking' | 'available' | 'taken'>('idle');
  const [paypalEmail, setPaypalEmail] = useState('');

  // Phone & Address State (Defaulted to US)
  const [phoneCode, setPhoneCode] = useState('+1');
  const [phoneNumber, setPhoneNumber] = useState('');
  const [country, setCountry] = useState('United States');
  const [stateProvince, setStateProvince] = useState('California');
  const [city, setCity] = useState('');
  const [postalCode, setPostalCode] = useState('');
  const [streetAddress, setStreetAddress] = useState('');

  const [agreed, setAgreed] = useState(false);
  type Registration = { status: 'idle' | 'submitting' } | { status: 'success' | 'error'; message: string };
  const [registration, setRegistration] = useState<Registration>({ status: 'idle' });
  const loading = registration.status === 'submitting';
  const errorMsg = registration.status === 'error' ? registration.message : '';
  const successMsg = registration.status === 'success' ? registration.message : '';
  const setErrorMsg = (message: string) => setRegistration({ status: 'error', message });
  const register = useOperation();
  const lookup = useOperation();
  const [copiedLink, copyLink] = useClipboard();
  const [copiedCoupon, copyCoupon] = useClipboard();
  const [affiliateItems, setAffiliateItems] = useState<ContentItem[]>([]);
  const navigate = useNavigate();

  const fetchAffiliateContent = async () => {
    try {
      const { data } = await supabase
        .from('site_content')
        .select('*')
        .eq('category', 'affiliate')
        .order('sort_order', { ascending: true });
      if (data && data.length > 0) {
        setAffiliateItems(data);
      }
    } catch (err) {
      console.error('Failed to load affiliate site content:', err);
    }
  };

  useEffect(() => {
    fetchAffiliateContent();
  }, []);

  const getItem = (secId: string, fallbackTitle: string, fallbackContent: string) => {
    const found = affiliateItems.find(i => i.section_id === secId || i.section_id === secId.replace('AF', ''));
    if (found) {
      return {
        id: found.id,
        title: found.title || fallbackTitle,
        content: found.content || fallbackContent,
        section_id: found.section_id || secId,
        page_path: '/affiliate', category: 'affiliate',
        sort_order: found.sort_order ?? 0,
        type: found.type || 'page'
      };
    }
    return {
      title: fallbackTitle,
      content: fallbackContent,
      section_id: secId,
      page_path: '/affiliate', category: 'affiliate',
      sort_order: parseInt(secId.replace('AF', '')) - 1 || 0,
      type: 'page'
    };
  };

  useEffect(() => {
    // Client location auto-suggestion for country & dial code
    let active = true;
    detectClientLocation().then((geo) => {
      if (!active) return;
      setCountry(prev => (prev === 'United States' ? geo.countryName || prev : prev));
      setPhoneCode(prev => (prev === '+1' ? geo.dialCode || prev : prev));
      if (geo.region) {
        setStateProvince(prev => (prev === 'California' ? geo.region || prev : prev));
      }
    }).catch(error => console.warn('Location unavailable', error));
    const checkAuthAndAffiliate = async () => {
      const { data: { user } } = await supabase.auth.getUser();
      if (!active) return;
      setSessionUser(user);
      if (user) {
        setPaypalEmail(user.email || '');

        // Pre-fill legal full name & address from user profile
        const { data: buyer } = await supabase
          .from('fontbuyer')
          .select('full_name, address')
          .eq('id', user.id)
          .maybeSingle();

        if (!active) return;
        if (buyer?.full_name) {
          setFullName(buyer.full_name);
        }

        const { data } = await supabase
          .from('affiliates')
          .select('*')
          .eq('user_id', user.id)
          .maybeSingle();
        if (!active) return;

        if (data) {
          setExistingAffiliate(data);
          setAffiliateCode(data.affiliate_code || '');
          setPaypalEmail(data.paypal_email || user.email || '');
          if (data.phone_code) setPhoneCode(data.phone_code);
          if (data.phone_number) setPhoneNumber(data.phone_number);
          if (data.country) {
            setCountry(data.country);
            if (data.state_province) setStateProvince(data.state_province);
          }
          if (data.city) setCity(data.city);
          if (data.postal_code) setPostalCode(data.postal_code);
          if (data.street_address) setStreetAddress(data.street_address);
        } else {
          // Pre-fill dummy data for test account
          const dummy = getDummyAffiliateData(user.email);
          if (dummy) {
            setAffiliateCode(dummy.affiliate_code);
            setPaypalEmail(dummy.paypal_email);
            setPhoneCode(dummy.phone_code);
            setPhoneNumber(dummy.phone_number);
            setCountry(dummy.country);
            setStateProvince(dummy.state_province);
            setCity(dummy.city);
            setPostalCode(dummy.postal_code);
            setStreetAddress(dummy.street_address);
          }
        }
      }
    };
    checkAuthAndAffiliate().catch(error => console.warn('Affiliate profile', error));
    return () => { active = false; };
  }, []);

  // Real-time custom vanity slug availability check
  useEffect(() => {
    const clean = affiliateCode.trim().toUpperCase().replace(/[^A-Z0-9_-]/g, '');
    if (!clean || clean.length < 3) {
      setCodeAvailability('idle');
      return;
    }

    if (existingAffiliate?.affiliate_code && clean === existingAffiliate.affiliate_code.toUpperCase()) {
      setCodeAvailability('available');
      return;
    }

    setCodeAvailability('checking');
    const op = lookup.start(true)!;
    const timer = setTimeout(async () => {
      try {
        const { data: isTaken, error } = await op.wait(supabase.rpc('affiliate_code_exists', {
          check_code: clean
        }).abortSignal(op.signal));
        if (!op.current()) return;

        if (error) {
          console.warn('RPC affiliate_code_exists check failed:', error.message);
          setCodeAvailability('idle');
          return;
        }

        if (isTaken) {
          setCodeAvailability('taken');
        } else {
          setCodeAvailability('available');
        }
      } catch (err) {
        if (!op.current()) return;
        console.warn('Vanity slug availability check error:', err);
        setCodeAvailability('idle');
      }
    }, 400);

    return () => { clearTimeout(timer); op.finish(); };
  }, [affiliateCode, existingAffiliate, sessionUser]);

  const handleCountryChange = (selectedCountry: string, dialCode?: string) => {
    setCountry(selectedCountry);
    if (dialCode) {
      setPhoneCode(dialCode);
    } else {
      const countryObj = findCountryByName(selectedCountry);
      if (countryObj) {
        setPhoneCode(countryObj.dial);
      }
    }
    const provinces = PROVINCES_BY_COUNTRY[selectedCountry];
    if (provinces && provinces.length > 0) {
      setStateProvince(provinces[0]);
    } else {
      setStateProvince('');
    }
    setCity('');
  };

  const handleRegisterAffiliate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (register.busy()) return;
    setRegistration({ status: 'idle' });

    if (!sessionUser) {
      navigate('/user/auth?redirect=/affiliate');
      return;
    }

    if (!fullName.trim() || fullName.trim().length < 2) {
      setErrorMsg('Legal Full Name is required for partner compliance and payout verification.');
      return;
    }

    const cleanCode = affiliateCode.trim().toUpperCase().replace(/[^A-Z0-9_-]/g, '');
    if (cleanCode.length < 3 || cleanCode.length > 20) {
      setErrorMsg('Affiliate code must be 3-20 alphanumeric characters (A-Z, 0-9, dash, underscore).');
      return;
    }

    if (codeAvailability === 'taken') {
      setErrorMsg(`The partner code "${cleanCode}" is already taken by another creator. Please pick another.`);
      return;
    }

    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(paypalEmail.trim())) {
      setErrorMsg('Please enter a valid PayPal email address for payouts.');
      return;
    }

    if (!phoneNumber.trim()) {
      setErrorMsg('Phone number is required to complete your partner profile.');
      return;
    }

    if (!country.trim() || !stateProvince.trim() || !city.trim() || !postalCode.trim() || !streetAddress.trim()) {
      setErrorMsg('Complete physical address details (Country, State/Province, City, Postal Code, Street Address) are required.');
      return;
    }

    if (!agreed) {
      setErrorMsg('You must agree to the Affiliate Partner Terms.');
      return;
    }

    const op = register.start();
    if (!op) return;
    setRegistration({ status: 'submitting' });
    try {
      if (!existingAffiliate?.affiliate_code || existingAffiliate.affiliate_code.toUpperCase() !== cleanCode) {
        const { data: isTaken, error: lookupError } = await op.wait(supabase.rpc('affiliate_code_exists', {
          check_code: cleanCode
        }).abortSignal(op.signal));
        if (lookupError) throw lookupError;

        if (isTaken) {
          throw new Error('This partner code is already reserved by another creator. Please pick another.');
        }
      }

      const fullPayload = {
        user_id: sessionUser.id,
        affiliate_code: cleanCode,
        paypal_email: paypalEmail.trim().toLowerCase(),
        phone_code: phoneCode,
        phone_number: phoneNumber.trim(),
        country: country.trim(),
        state_province: stateProvince.trim(),
        city: city.trim(),
        postal_code: postalCode.trim(),
        street_address: streetAddress.trim(),
        status: 'active',
        commission_rate: 0.20,
        updated_at: new Date().toISOString()
      };

      let affRecord: any = null;
      const { data, error } = await op.wait(supabase
        .from('affiliates')
        .upsert(fullPayload, { onConflict: 'user_id' })
        .select()
        .abortSignal(op.signal).single());

      if (error) {
        console.warn('Upsert with full address fields failed, falling back to base fields:', error.message);
        const { data: fallbackData, error: fallbackError } = await op.wait(supabase
          .from('affiliates')
          .upsert(
            {
              user_id: sessionUser.id,
              affiliate_code: cleanCode,
              paypal_email: paypalEmail.trim().toLowerCase(),
              status: 'active',
              commission_rate: 0.20,
              updated_at: new Date().toISOString()
            },
            { onConflict: 'user_id' }
          )
          .select()
          .abortSignal(op.signal).single());

        if (fallbackError) throw fallbackError;
        affRecord = fallbackData;
      } else {
        affRecord = data;
      }

      // Two-Way Sync to fontbuyer (Primary User Profile)
      const fullAddress = [
        streetAddress.trim(),
        city.trim(),
        [stateProvince.trim(), postalCode.trim()].filter(Boolean).join(' '),
        country.trim()
      ].filter(Boolean).join(', ');

      const { error: buyerError } = await op.wait(supabase.from('fontbuyer').upsert({
        id: sessionUser.id,
        full_name: fullName.trim(),
        address: fullAddress
      }).abortSignal(op.signal));
      if (buyerError) throw buyerError;

      // Auto-generate/sync promo coupon for audience
      await op.wait(syncAffiliateCoupon(supabase, affRecord.id, cleanCode));
      if (!op.current()) return;

      setExistingAffiliate(affRecord);
      setRegistration({ status: 'success', message: 'Your affiliate partnership is active! Your vanity link and audience coupon are ready.' });
    } catch (err: any) {
      if (!op.current()) return;
      setErrorMsg(err.message || 'Failed to activate partner account.');
    } finally {
      op.finish();
    }
  };

  const shareUrl = existingAffiliate 
    ? `${window.location.origin}/c/${existingAffiliate.affiliate_code}` 
    : `${window.location.origin}/c/${(affiliateCode || 'YOUR_CODE').toUpperCase()}`;

  const couponCode = existingAffiliate 
    ? `${existingAffiliate.affiliate_code}10` 
    : `${(affiliateCode || 'YOUR_CODE').toUpperCase()}10`;

  const handleCopyLink = () => existingAffiliate && copyLink(shareUrl);
  const handleCopyCoupon = () => existingAffiliate && copyCoupon(couponCode);

  const provinceOptions = PROVINCES_BY_COUNTRY[country] || [];
  const cityOptions = getCitiesForState(country, stateProvince);

  return (
    <div className="min-h-screen bg-transparent text-[var(--ink)] font-sans selection:bg-black selection:text-white pb-24 relative overflow-x-clip">
      {/* Background Orbs selaras dengan Canvas & Home */}

      {/* 1. HEADER ORB */}
      <div className="absolute top-[-100px] right-[-100px] w-[800px] h-[600px] pointer-events-none z-0 hidden md:block opacity-60">
        <div
          className="w-full h-full mix-blend-multiply blur-[80px]" 
          style={{ background: 'none' }}
        />
      </div>

      {/* 2. MIDDLE ORB */}
      <div className="absolute top-[40%] left-[-200px] w-[800px] h-[800px] pointer-events-none z-0 hidden md:block opacity-35">
        <div
          className="w-full h-full mix-blend-multiply blur-[100px]" 
          style={{ background: 'none' }}
        />
      </div>

      {/* 3. BOTTOM ORB */}
      <div className="absolute bottom-[10%] right-[-200px] w-[800px] h-[800px] pointer-events-none z-0 hidden md:block opacity-45">
        <div
          className="w-full h-full mix-blend-multiply blur-[100px]" 
          style={{ background: 'none' }}
        />
      </div>

      {/* 1. HERO HEADER — Matches License / Fonts Editorial DNA */}
      <header className="relative z-10 py-14 sm:py-20 border-b border-[var(--rule)] bg-transparent">
        <div className="w-full max-w-[1680px] mx-auto px-5 sm:px-8 lg:px-12">
          <span className="font-mono-tech text-xs uppercase tracking-widest text-[var(--accent)] block mb-3">
            Subqi Studio · Partner Program · 20% Net Commission
          </span>

          <h1 className="text-4xl sm:text-6xl font-medium tracking-[-0.035em] leading-[1.02] mb-5 text-[var(--ink)] font-sans">
            Monetize{' '}
            <span className="italic font-serif-display font-normal text-[var(--accent)]">
              Your Taste.
            </span>
          </h1>

          <p className="text-sm sm:text-base max-w-2xl leading-relaxed text-[var(--ink-secondary)] mb-9">
            Turn your typography recommendations into continuous passive income. Share Subqi Studio&apos;s distinctive display fonts with your design followers, audience, clients, and newsletters. Earn 20% on every license sale with zero inventory and zero customer support effort.
          </p>

          <div className="flex flex-wrap items-center gap-3">
            {existingAffiliate ? (
              <Link
                to="/user/dashboard"
                className="bg-[var(--accent)] text-[var(--on-accent)] hover:bg-[var(--accent-hover)] transition-colors h-12 px-6 font-mono-tech font-semibold text-xs uppercase tracking-wider inline-flex items-center gap-2 border border-[var(--accent)] group"
              >
                <span>Go to Affiliate Hub</span>
                <ArrowRight size={15} className="group-hover:translate-x-1 transition-transform" />
              </Link>
            ) : (
              <a
                href="#register-section"
                className="bg-[var(--accent)] text-[var(--on-accent)] hover:bg-[var(--accent-hover)] transition-colors h-12 px-6 font-mono-tech font-semibold text-xs uppercase tracking-wider inline-flex items-center gap-2 border border-[var(--accent)] group"
              >
                <span>Activate Partner Code</span>
                <ArrowRight size={15} className="group-hover:translate-x-1 transition-transform" />
              </a>
            )}
            <Link
              to="/fonts"
              className="h-12 px-6 border border-[var(--rule)] bg-[var(--surface-opaque)] text-[var(--ink)] hover:border-[var(--accent)] hover:text-[var(--accent)] transition-colors font-mono-tech font-medium text-xs uppercase tracking-wider inline-flex items-center cursor-pointer"
            >
              Explore Fonts
            </Link>
          </div>
        </div>
      </header>

      {/* 2. VANITY ROUTE PREVIEW SHOWCASE */}
      <section className="relative z-10 py-12 border-b border-[var(--rule)] bg-[var(--surface-opaque)] backdrop-blur-xs">
        <div className="w-full max-w-[1680px] mx-auto px-5 sm:px-8 lg:px-12">
          <div className="border border-[var(--rule)] bg-[var(--canvas)] p-4 md:p-8 relative overflow-hidden backdrop-blur-xs">
            {/* Top Bar Simulator */}
            <div className="flex items-center justify-between border-b border-[var(--rule)] pb-4 mb-6">
              <div className="flex items-center gap-3">
                <span className="w-3 h-3 rounded-full bg-[var(--ink)] inline-block"></span>
                <span className="w-3 h-3 rounded-full bg-black/40 inline-block"></span>
                <span className="w-3 h-3 rounded-full bg-black/20 inline-block"></span>
                <span className="text-xs uppercase font-bold tracking-widest ml-2 hidden sm:inline">
                  CREATOR_VANITY_VIEWPORT
                </span>
              </div>
              <div className="flex items-center gap-2">
                <span className="bg-[var(--surface-subtle)] text-[var(--ink)] px-2 py-0.5 text-[10px] font-semibold uppercase">
                  ACTIVE PARTNER
                </span>
                <span className="border border-[var(--rule)] px-2 py-0.5 text-[10px] font-bold uppercase bg-[var(--surface-opaque)] backdrop-blur-sm">
                  WINDOW: 30-DAY
                </span>
              </div>
            </div>

            {/* Vanity Mockup Artboard */}
            <div className="min-h-[200px] md:min-h-[260px] bg-[var(--surface-opaque)] backdrop-blur-sm border border-[var(--rule)] flex flex-col items-center justify-center p-6 md:p-12 relative text-center">
              <div 
                className="absolute inset-0 opacity-15 pointer-events-none"
                style={{
                  backgroundImage: 'radial-gradient(circle, #000 1px, transparent 1px)',
                  backgroundSize: '20px 20px'
                }}
              />

              <div className="relative z-10 max-w-2xl w-full">
                <span className="text-[10px] font-mono-tech uppercase tracking-[0.25em] text-[var(--accent)] font-semibold block mb-2">
                  YOUR PERSONAL DIRECT SHARE LINK & PROMO CODE
                </span>
                <div className="border border-[var(--rule)] bg-[var(--surface-subtle)] px-4 py-3 text-lg md:text-2xl font-mono-tech font-semibold text-[var(--ink)] tracking-tight inline-block max-w-full truncate">
                  {shareUrl}
                </div>
                <p className="text-xs uppercase tracking-widest text-[var(--ink)]/50 mt-4">
                  [ ZERO PRODUCT OVERHEAD • 30-DAY ATTRIBUTION • TRANSPARENT PAYOUTS ]
                </p>
              </div>
            </div>

            {/* Micro Feature Grid */}
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mt-6 text-xs uppercase font-bold">
              <div className="flex items-center gap-1.5 border border-[var(--rule)] bg-[var(--surface-opaque)] backdrop-blur-sm p-2">
                <span className="text-[var(--accent)]">■</span> 20% Net Commission
              </div>
              <div className="flex items-center gap-1.5 border border-[var(--rule)] bg-[var(--surface-opaque)] backdrop-blur-sm p-2">
                <span className="text-[var(--accent)]">■</span> 30-Day Cookie Tag
              </div>
              <div className="flex items-center gap-1.5 border border-[var(--rule)] bg-[var(--surface-opaque)] backdrop-blur-sm p-2">
                <span className="text-[var(--accent)]">■</span> 14-Day Safe Clearance
              </div>
              <div className="flex items-center gap-1.5 border border-[var(--rule)] bg-[var(--surface-opaque)] backdrop-blur-sm p-2">
                <span className="text-[var(--accent)]">■</span> Monthly PayPal Payouts
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 3. MARKETING PILLARS */}
      <section className="relative z-10 py-16 md:py-24 border-b border-[var(--rule)] bg-[var(--surface-opaque)] backdrop-blur-xs">
        <div className="w-full max-w-[1680px] mx-auto px-5 sm:px-8 lg:px-12">
          <div className="mb-12">
            <span className="text-xs uppercase tracking-widest text-[var(--accent)] font-bold">
              WHY JOIN OUR GUILD?
            </span>
            <h2 className="text-3xl md:text-6xl font-normal uppercase tracking-tight mt-2 font-sans">
              EFFORTLESS INCOME FOR DESIGNERS
            </h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {/* Pillar 1 */}
            {(() => {
              const a1 = getItem('AF01', 'Monetize Your Design Taste', 'Turn your visual recommendations into an extra revenue stream by earning on every typeface license your network buys.');
              return (
                <InContextCardWrapper item={a1} category="affiliate" pagePath="/affiliate" onRefresh={fetchAffiliateContent}>
                  <div className="border border-[var(--rule)] bg-[var(--surface-opaque)] backdrop-blur-sm p-8 flex flex-col justify-between hover:border-[var(--accent)] transition-colors h-full">
                    <div>
                      <div className="flex items-center justify-between mb-6">
                        <span className="text-2xl font-semibold">01</span>
                        <TrendingUp size={24} className="text-[var(--accent)]" />
                      </div>
                      <h3 className="text-xl font-bold uppercase tracking-tight mb-3">
                        {a1.title}
                      </h3>
                      <div className="text-xs leading-relaxed text-[var(--ink)]/70 normal-case" dangerouslySetInnerHTML={{ __html: a1.content }} />
                    </div>
                    <div className="pt-6 mt-6 border-t border-[var(--rule)] text-[10px] uppercase font-bold tracking-widest text-[var(--ink)]/50">
                      HIGH EARNING POTENTIAL
                    </div>
                  </div>
                </InContextCardWrapper>
              );
            })()}

            {/* Pillar 2 */}
            {(() => {
              const a2 = getItem('AF02', 'Zero Overhead & Zero Hassle', 'Never worry about font file distribution, licensing paperwork, customer support, or billing disputes. Subqi handles all delivery and support.');
              return (
                <InContextCardWrapper item={a2} category="affiliate" pagePath="/affiliate" onRefresh={fetchAffiliateContent}>
                  <div className="border border-[var(--rule)] bg-[var(--surface-opaque)] backdrop-blur-sm p-8 flex flex-col justify-between hover:border-[var(--accent)] transition-colors h-full">
                    <div>
                      <div className="flex items-center justify-between mb-6">
                        <span className="text-2xl font-semibold">02</span>
                        <Zap size={24} className="text-[var(--accent)]" />
                      </div>
                      <h3 className="text-xl font-bold uppercase tracking-tight mb-3">
                        {a2.title}
                      </h3>
                      <div className="text-xs leading-relaxed text-[var(--ink)]/70 normal-case" dangerouslySetInnerHTML={{ __html: a2.content }} />
                    </div>
                    <div className="pt-6 mt-6 border-t border-[var(--rule)] text-[10px] uppercase font-bold tracking-widest text-[var(--ink)]/50">
                      NO SUPPORT HEADACHES
                    </div>
                  </div>
                </InContextCardWrapper>
              );
            })()}

            {/* Pillar 3 */}
            {(() => {
              const a3 = getItem('AF03', 'Typefaces That Sell Themselves', 'Subqi fonts feature chromatic layer stacking, custom OpenType alternates, and real-time experimentation in FontCanvas.');
              return (
                <InContextCardWrapper item={a3} category="affiliate" pagePath="/affiliate" onRefresh={fetchAffiliateContent}>
                  <div className="border border-[var(--rule)] bg-[var(--surface-opaque)] backdrop-blur-sm p-8 flex flex-col justify-between hover:border-[var(--accent)] transition-colors h-full">
                    <div>
                      <div className="flex items-center justify-between mb-6">
                        <span className="text-2xl font-semibold">03</span>
                        <Award size={20} strokeWidth={1.5} className="text-[var(--accent)]" />
                      </div>
                      <h3 className="text-xl font-bold uppercase tracking-tight mb-3">
                        {a3.title}
                      </h3>
                      <div className="text-xs leading-relaxed text-[var(--ink)]/70 normal-case" dangerouslySetInnerHTML={{ __html: a3.content }} />
                    </div>
                    <div className="pt-6 mt-6 border-t border-[var(--rule)] text-[10px] uppercase font-bold tracking-widest text-[var(--ink)]/50">
                      BUILT FOR CONVERSIONS
                    </div>
                  </div>
                </InContextCardWrapper>
              );
            })()}
          </div>
        </div>
      </section>

      {/* 3.1. MILESTONE REWARDS & RECURRING DISCOUNT CYCLES */}
      <section className="relative z-10 py-16 md:py-20 border-b border-[var(--rule)] bg-[var(--surface-opaque)] backdrop-blur-xs">
        <div className="w-full max-w-[1680px] mx-auto px-5 sm:px-8 lg:px-12">
          {(() => {
            const a5 = getItem('AF05', 'Milestone Discount Cycles (10% to 50% OFF)', 'In addition to your 20% Net Commission, unlock steep personal discounts to expand your own type library. Every $1,000 in gross referral sales, the reward cycle resets so you can earn them repeatedly!');
            return (
              <InContextCardWrapper item={a5} category="affiliate" pagePath="/affiliate" onRefresh={fetchAffiliateContent}>
                <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-12">
                  <div>
                    <div className="flex items-center gap-2 mb-2">
                      <span className="bg-[var(--accent-tint)] text-[var(--accent)] px-2.5 py-1 text-[10px] font-semibold uppercase tracking-widest inline-flex items-center gap-1.5">
                        <RotateCcw size={11} className="text-[var(--accent)]" />
                        RECURRING CYCLE ENGINE
                      </span>
                      <span className="text-xs uppercase tracking-widest text-[var(--ink)]/60 font-bold">
                        EXCLUSIVE PARTNER PERK
                      </span>
                    </div>
                    <h2 className="text-3xl md:text-5xl lg:text-6xl font-normal uppercase tracking-tight font-sans">
                      {a5.title}
                    </h2>
                  </div>
                  <div className="text-xs md:text-sm text-[var(--ink)]/75 max-w-md font-sans leading-relaxed" dangerouslySetInnerHTML={{ __html: a5.content }} />
                </div>
              </InContextCardWrapper>
            );
          })()}

          {/* MILESTONE CARDS ROADMAP */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
            {[
              {
                step: '01',
                threshold: '$100',
                discount: '10% OFF',
                title: 'Seed Creator Milestone',
                desc: 'Generate your first $100 in referral sales to immediately unlock a 10% personal discount on any font license.',
                highlight: false
              },
              {
                step: '02',
                threshold: '$300',
                discount: '20% OFF',
                title: 'Growth Accelerator',
                desc: 'Double your personal savings to 20% OFF across all single styles and complete type bundles.',
                highlight: false
              },
              {
                step: '03',
                threshold: '$500',
                discount: '30% OFF',
                title: 'Studio Pro Tier',
                desc: 'Hit $500 in referral sales and save nearly a third on our flagship chromatic and display typefaces.',
                highlight: false
              },
              {
                step: '04',
                threshold: '$1,000',
                discount: '50% OFF',
                title: 'Ultimate Creator Tier',
                desc: 'Reach $1,000 to unlock half-price font licenses. After claiming, the counter resets back to $0 for your next cycle!',
                highlight: true
              }
            ].map((milestone) => (
              <div 
                key={milestone.step}
                className={`border border-[var(--rule)] p-6 flex flex-col justify-between transition-colors relative ${
                  milestone.highlight 
                    ? 'bg-[var(--surface-subtle)] text-[var(--ink)]' 
                    : 'bg-[var(--surface-opaque)] backdrop-blur-sm hover:border-[var(--accent)]'
                }`}
              >
                <div>
                  <div className="flex items-center justify-between mb-4 border-b border-[var(--rule)] pb-3">
                    <span className="text-[10px] font-mono-tech font-semibold uppercase tracking-wider text-[var(--ink)]/60">
                      MILESTONE {milestone.step}
                    </span>
                    <span className="font-mono-tech text-xs font-semibold bg-[var(--accent)] text-[var(--on-accent)] px-2 py-0.5">
                      {milestone.threshold} GROSS
                    </span>
                  </div>

                  <div className="mb-4">
                    <div className="text-3xl sm:text-4xl font-semibold font-mono-tech tracking-tight leading-none mb-1 text-[var(--ink)]">
                      {milestone.discount}
                    </div>
                    <span className="text-xs font-bold uppercase tracking-wider text-[var(--ink)] block font-sans">
                      {milestone.title}
                    </span>
                  </div>

                  <p className="text-xs leading-relaxed text-[var(--ink)]/80 font-sans normal-case">
                    {milestone.desc}
                  </p>
                </div>

                <div className="pt-4 mt-6 border-t border-[var(--rule)] flex items-center justify-between text-[10px] font-mono-tech font-bold uppercase">
                  <span>Target: {milestone.threshold}</span>
                  <span className={milestone.highlight ? 'font-semibold text-[var(--ink)]' : 'text-[var(--accent)]'}>
                    {milestone.highlight ? '🔄 Auto-Resets' : '⚡ Auto-Applied'}
                  </span>
                </div>
              </div>
            ))}
          </div>

          {/* PERPETUAL CYCLE LOOP CALLOUT */}
          {(() => {
            const a6 = getItem('AF06', 'How the Recurring $1,000 Cycle Works', 'Unlike traditional one-time affiliate promotions, Subqi’s milestone engine is designed for infinite recurring rewards. Once you achieve $1,000 in gross referral sales, you claim your 50% OFF Ultimate Creator Discount. The counter automatically rolls over into Cycle 2, allowing you to re-unlock 10%, 20%, 30%, and 50% discounts all over again as your channel expands!');
            return (
              <InContextCardWrapper item={a6} category="affiliate" pagePath="/affiliate" onRefresh={fetchAffiliateContent}>
                <div className="border border-[var(--accent)] bg-[var(--accent)] !text-[var(--on-accent)] p-6 md:p-8 flex flex-col md:flex-row md:items-center justify-between gap-6 shadow-xl">
                  <div className="space-y-2 max-w-3xl">
                    <div className="flex items-center gap-2 text-white/90 font-mono-tech-tech text-xs font-semibold uppercase tracking-widest">
                      <RotateCcw size={15} className="animate-spin-slow" />
                      <span>{a6.title}</span>
                    </div>
                    <div className="text-xs md:text-sm text-white/90 font-sans leading-relaxed [&_p]:!text-white/90" dangerouslySetInnerHTML={{ __html: a6.content }} />
                  </div>
                  <div className="shrink-0 font-mono-tech-tech text-center md:text-right border-t md:border-t-0 md:border-l border-white/25 pt-4 md:pt-0 md:pl-6">
                    <span className="text-[10px] uppercase font-semibold tracking-widest text-white/75 block mb-1">
                      CYCLE HORIZON
                    </span>
                    <div className="text-2xl font-semibold tracking-tight text-white">
                      INFINITE LOOPS
                    </div>
                    <span className="text-[10px] text-white/75 block mt-1">
                      Non-stop compounding rewards
                    </span>
                  </div>
                </div>
              </InContextCardWrapper>
            );
          })()}
        </div>
      </section>

      {/* 3.2. CREATOR PRESTIGE LEVEL BADGES */}
      <section className="relative z-10 py-16 md:py-20 border-b border-[var(--rule)] bg-[var(--surface-opaque)] backdrop-blur-xs">
        <div className="w-full max-w-[1680px] mx-auto px-5 sm:px-8 lg:px-12">
          {(() => {
            const a7 = getItem('AF07', 'Creator Level Badges', 'Every sales milestone unlocks an official creator tier badge displayed on your partner profile, spec sheets, and affiliate portal. Rise through the ranks from Level 1 to Level 10 based on verified gross sales volume.');
            return (
              <InContextCardWrapper item={a7} category="affiliate" pagePath="/affiliate" onRefresh={fetchAffiliateContent}>
                <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-12">
                  <div>
                    <div className="flex items-center gap-2 mb-2">
                      <span className="bg-[var(--surface-subtle)] text-[var(--ink)] px-2.5 py-1 text-[10px] font-semibold uppercase tracking-widest inline-flex items-center gap-1.5">
                        <Award size={12} className="text-[var(--ink)]" />
                        PRESTIGE & RECOGNITION
                      </span>
                      <span className="text-xs uppercase tracking-widest text-[var(--ink)]/60 font-bold">
                        OFFICIAL CREATOR RANKING
                      </span>
                    </div>
                    <h2 className="text-3xl md:text-5xl lg:text-6xl font-normal uppercase tracking-tight font-sans">
                      {a7.title}
                    </h2>
                  </div>
                  <div className="text-xs md:text-sm text-[var(--ink)]/75 max-w-md font-sans leading-relaxed" dangerouslySetInnerHTML={{ __html: a7.content }} />
                </div>
              </InContextCardWrapper>
            );
          })()}

          {/* BADGES GRID (10 TIERS) */}
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-3.5">
            {EARNING_BADGE_LEVELS.map((tier) => (
              <div 
                key={tier.level}
                className="border border-[var(--rule)] bg-[var(--surface-opaque)] backdrop-blur-sm p-4 flex flex-col items-center text-center hover:border-[var(--accent)] transition-colors"
              >
                {/* Visual Star / Medal Box */}
                <div className="w-12 h-12 flex flex-col items-center justify-center border border-[var(--rule)] bg-[var(--surface-subtle)] text-[var(--ink)] mb-3">
                  <Star size={11} className="fill-black text-[var(--ink)]" />
                  <span className="text-base font-semibold leading-none font-mono-tech mt-0.5">
                    {tier.level}
                  </span>
                  <span className="text-[7px] font-semibold uppercase tracking-tighter leading-none">
                    LVL
                  </span>
                </div>

                <span className="text-xs font-semibold uppercase tracking-tight text-[var(--ink)] block mb-0.5 font-sans">
                  Level {tier.level}
                </span>
                <span className="text-[11px] font-mono-tech font-bold text-[var(--accent)] block mb-2">
                  ${tier.threshold.toLocaleString()}+ Gross
                </span>
                <span className="text-[10px] text-[var(--ink)]/60 font-medium leading-tight font-sans">
                  {tier.level === 1 && 'Seed Partner'}
                  {tier.level === 2 && 'Active Curator'}
                  {tier.level === 3 && 'Pro Designer'}
                  {tier.level === 4 && 'Premier Creator'}
                  {tier.level === 5 && 'Guild Champion'}
                  {tier.level === 6 && 'Elite Ambassador'}
                  {tier.level === 7 && 'Master Typographer'}
                  {tier.level === 8 && 'Grandmaster'}
                  {tier.level === 9 && 'Legendary Partner'}
                  {tier.level === 10 && 'Mythic Titan'}
                </span>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 3.3. DUAL CAMPAIGN CONVERSION STRATEGY */}
      <section className="relative z-10 py-16 md:py-20 border-b border-[var(--rule)] bg-[var(--surface-opaque)] backdrop-blur-xs">
        <div className="w-full max-w-[1680px] mx-auto px-5 sm:px-8 lg:px-12">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-12">
            <div>
              <div className="flex items-center gap-2 mb-2">
                <span className="bg-[var(--accent-tint)] text-[var(--accent)] px-2.5 py-1 text-[10px] font-semibold uppercase tracking-widest inline-flex items-center gap-1.5">
                  <Zap size={11} className="text-[var(--accent)]" />
                  CONVERSION ARSENAL
                </span>
                <span className="text-xs uppercase tracking-widest text-[var(--ink)]/60 font-bold">
                  HIGH-CONVERTING PROMO TOOLS
                </span>
              </div>
              <h2 className="text-3xl md:text-5xl lg:text-6xl font-normal uppercase tracking-tight font-sans">
                TWO WAYS TO EARN.
              </h2>
            </div>
            <p className="text-xs md:text-sm text-[var(--ink)]/75 max-w-md font-sans leading-relaxed">
              Every partner is instantly equipped with both a <strong>Personal Vanity Share Link</strong> and an <strong>Audience Promo Coupon</strong> to maximize conversion across every audience type.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-8">
            {/* Tool 1 */}
            {(() => {
              const a8 = getItem('AF08', 'Personal Vanity Link (/c/slug)', 'Place in your video descriptions, design case studies, social profiles, or newsletter links. Visitors are tagged for 30 full days across all font purchases. Calculated on 100% full catalog price for maximum dollar commission.');
              return (
                <InContextCardWrapper item={a8} category="affiliate" pagePath="/affiliate" onRefresh={fetchAffiliateContent}>
                  <div className="border border-[var(--rule)] bg-[var(--surface-opaque)] backdrop-blur-sm p-6 sm:p-8 flex flex-col justify-between hover:border-[var(--accent)] transition-colors h-full">
                    <div>
                      <div className="flex items-center justify-between mb-4">
                        <span className="text-[10px] font-mono-tech font-semibold uppercase tracking-widest text-[var(--accent)]">
                          TOOL 01 • DIRECT TRACKING
                        </span>
                        <span className="text-[10px] font-mono-tech font-semibold bg-[var(--accent)] text-[var(--on-accent)] px-2 py-0.5 uppercase">
                          30-Day Cookie
                        </span>
                      </div>
                      <h3 className="text-2xl font-semibold uppercase tracking-tight mb-2 font-sans">
                        {a8.title}
                      </h3>
                      <div className="text-xs text-[var(--ink)]/80 font-sans leading-relaxed mb-6 normal-case" dangerouslySetInnerHTML={{ __html: a8.content }} />
                      <div className="space-y-2 border-t border-[var(--rule)] pt-4 text-xs font-sans">
                        <div className="flex items-center gap-2 text-emerald-500 font-bold">
                          <Check size={14} className="text-emerald-500 shrink-0" />
                          <span>Calculated on 100% full catalog price for maximum dollar commission</span>
                        </div>
                        <div className="flex items-center gap-2 text-[var(--ink)]/70">
                          <Check size={14} className="text-[var(--ink)]/50 shrink-0" />
                          <span>Address bar auto-cleans seamlessly to keep URL presentation clean</span>
                        </div>
                        <div className="flex items-center gap-2 text-[var(--ink)]/70">
                          <Check size={14} className="text-[var(--ink)]/50 shrink-0" />
                          <span>Tracks repeated purchases made by the same visitor within the 30-day window</span>
                        </div>
                      </div>
                    </div>

                    <div className="mt-6 pt-4 border-t border-[var(--rule)] font-mono-tech text-[11px] bg-[var(--surface-subtle)] p-3 border border-[var(--rule)] flex items-center justify-between">
                      <span className="text-[var(--ink-muted)] uppercase">Share URL Format:</span>
                      <span className="font-bold text-[var(--ink)]">subqi.com/c/YOUR_CODE</span>
                    </div>
                  </div>
                </InContextCardWrapper>
              );
            })()}

            {/* Tool 2 */}
            {(() => {
              const a9 = getItem('AF09', 'Audience Promo Coupon Code', 'Share a personalized coupon code that grants your followers an instant 10% to 30% OFF at checkout. Significantly accelerates sales conversions for budget-conscious buyers.');
              return (
                <InContextCardWrapper item={a9} category="affiliate" pagePath="/affiliate" onRefresh={fetchAffiliateContent}>
                  <div className="border border-[var(--rule)] bg-[var(--surface-opaque)] backdrop-blur-sm p-6 sm:p-8 flex flex-col justify-between hover:border-[var(--accent)] transition-colors h-full">
                    <div>
                      <div className="flex items-center justify-between mb-4">
                        <span className="text-[10px] font-mono-tech font-semibold uppercase tracking-widest text-emerald-500">
                          TOOL 02 • IMPULSE CONVERTER
                        </span>
                        <span className="text-[10px] font-mono-tech font-semibold bg-green-200 text-green-950 px-2 py-0.5 uppercase border border-[var(--rule)]">
                          High Conversion
                        </span>
                      </div>
                      <h3 className="text-2xl font-semibold uppercase tracking-tight mb-2 font-sans">
                        {a9.title}
                      </h3>
                      <div className="text-xs text-[var(--ink)]/80 font-sans leading-relaxed mb-6 normal-case" dangerouslySetInnerHTML={{ __html: a9.content }} />
                      <div className="space-y-2 border-t border-[var(--rule)] pt-4 text-xs font-sans">
                        <div className="flex items-center gap-2 text-emerald-500 font-bold">
                          <Check size={14} className="text-emerald-500 shrink-0" />
                          <span>Works even if visitors browse with ad-blockers or privacy mode</span>
                        </div>
                        <div className="flex items-center gap-2 text-[var(--ink)]/70">
                          <Check size={14} className="text-[var(--ink)]/50 shrink-0" />
                          <span>Adjust discount percent between 10% and 30% in your Partner Settings</span>
                        </div>
                        <div className="flex items-center gap-2 text-[var(--ink)]/70">
                          <Check size={14} className="text-[var(--ink)]/50 shrink-0" />
                          <span>Commission (20%) is calculated transparently on the discounted total</span>
                        </div>
                      </div>
                    </div>

                    <div className="mt-6 pt-4 border-t border-[var(--rule)] font-mono-tech text-[11px] bg-[var(--surface-subtle)] p-3 border border-[var(--rule)] flex items-center justify-between">
                      <span className="text-[var(--ink-muted)] uppercase">Coupon Format:</span>
                      <span className="font-bold text-[var(--ink)] font-mono-tech">YOUR_CODE10</span>
                    </div>
                  </div>
                </InContextCardWrapper>
              );
            })()}
          </div>

          {/* DISBURSEMENT METRICS BAR */}
          <div className="border border-[var(--rule)] bg-[var(--surface-opaque)] backdrop-blur-sm p-6 grid grid-cols-2 sm:grid-cols-4 gap-4 text-center font-mono-tech">
            <div>
              <span className="text-[10px] text-[var(--ink-muted)] uppercase tracking-wider block mb-1">Commission Rate</span>
              <span className="text-xl sm:text-2xl font-semibold text-[var(--accent)]">20% NET</span>
            </div>
            <div>
              <span className="text-[10px] text-[var(--ink-muted)] uppercase tracking-wider block mb-1">Attribution Window</span>
              <span className="text-xl sm:text-2xl font-semibold text-[var(--ink)]">30 DAYS</span>
            </div>
            <div>
              <span className="text-[10px] text-[var(--ink-muted)] uppercase tracking-wider block mb-1">Payout Frequency</span>
              <span className="text-xl sm:text-2xl font-semibold text-[var(--ink)]">MONTHLY / 1ST</span>
            </div>
            <div>
              <span className="text-[10px] text-[var(--ink-muted)] uppercase tracking-wider block mb-1">Min Threshold</span>
              <span className="text-xl sm:text-2xl font-semibold text-[var(--ink)]">$50.00 USD</span>
            </div>
          </div>
        </div>
      </section>

      {/* 4. ONBOARDING & ACTIVE STATUS SECTION */}
      <section id="register-section" className="relative z-10 py-16 md:py-24 border-b border-[var(--rule)]">
        <div className="w-full max-w-[1680px] mx-auto px-5 sm:px-8 lg:px-12 space-y-8">
          <div className="border border-[var(--rule)] bg-[var(--surface-opaque)] backdrop-blur-sm p-6 sm:p-10">
            {existingAffiliate ? (
              /* Active Affiliate Hub Box */
              <div className="space-y-8">
                <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6 border-b border-[var(--rule)] pb-6">
                  <div>
                    <div className="flex items-center gap-2 mb-2">
                      <Award size={18} strokeWidth={1.5} className="text-[var(--accent)]" />
                      <span className="text-xs uppercase font-bold tracking-widest text-[var(--accent)]">
                        ACTIVE PARTNER STATUS
                      </span>
                    </div>
                    <h2 className="text-2xl sm:text-4xl font-normal uppercase tracking-tight font-sans">
                      PARTNER CODE: <span className="text-[var(--accent)]">{existingAffiliate.affiliate_code}</span>
                    </h2>
                  </div>

                  <Link
                    to="/user/dashboard"
                    className="canvas-editor-btn px-7 py-4 text-xs font-bold uppercase tracking-widest text-center flex items-center justify-center gap-2 cursor-pointer shrink-0"
                  >
                    <span>Open Affiliate Hub</span>
                    <ArrowRight size={16} />
                  </Link>
                </div>

                {/* DUAL PROMO TOOLS: VANITY LINK + AUDIENCE COUPON */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {/* TOOL 1: VANITY LINK */}
                  <div className="p-4 border border-[var(--rule)] bg-[var(--surface-subtle)] space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-[10px] font-bold uppercase tracking-widest text-[var(--accent)] block">
                        1. Personal Share Link
                      </span>
                      <span className="text-[9px] font-mono-tech text-[var(--ink)]/60">30-day cookie</span>
                    </div>
                    <div className="flex items-center gap-2 bg-[var(--surface-opaque)] backdrop-blur-sm p-1.5 border border-[var(--rule)]">
                      <input 
                        type="text" 
                        readOnly 
                        value={shareUrl} 
                        className="w-full bg-transparent font-mono-tech text-xs font-bold outline-none text-[var(--ink)] truncate"
                      />
                      <button 
                        onClick={handleCopyLink}
                        className="bg-[var(--accent)] text-[var(--on-accent)] hover:bg-[var(--surface-subtle)] hover:text-[var(--ink)] py-1 px-3 text-[10px] font-bold tracking-widest uppercase flex items-center gap-1 shrink-0"
                      >
                        {copiedLink ? <Check size={12} /> : <Copy size={12} />}
                        {copiedLink ? 'COPIED' : 'COPY'}
                      </button>
                    </div>
                    <p className="text-[10px] text-[var(--ink)]/60 leading-tight">
                      Visitors clicking this link are attributed to your account for 30 days.
                    </p>
                  </div>

                  {/* TOOL 2: AUDIENCE COUPON */}
                  <div className="p-4 border border-[var(--rule)] bg-[var(--surface-subtle)] space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-[10px] font-bold uppercase tracking-widest text-[var(--accent)] block flex items-center gap-1">
                        <Tag size={12} /> 2. Audience Promo Code
                      </span>
                      <span className="text-[9px] font-bold text-emerald-500 bg-emerald-500/10 px-1.5 py-0.5 border border-emerald-500/40">
                        10% OFF
                      </span>
                    </div>
                    <div className="flex items-center gap-2 bg-[var(--surface-opaque)] backdrop-blur-sm p-1.5 border border-[var(--rule)]">
                      <input 
                        type="text" 
                        readOnly 
                        value={couponCode} 
                        className="w-full bg-transparent font-mono-tech text-xs font-bold outline-none text-[var(--ink)] tracking-wider"
                      />
                      <button 
                        onClick={handleCopyCoupon}
                        className="bg-[var(--accent)] text-[var(--on-accent)] hover:bg-[var(--surface-subtle)] hover:text-[var(--ink)] py-1 px-3 text-[10px] font-bold tracking-widest uppercase flex items-center gap-1 shrink-0"
                      >
                        {copiedCoupon ? <Check size={12} /> : <Copy size={12} />}
                        {copiedCoupon ? 'COPIED' : 'COPY'}
                      </button>
                    </div>
                    <p className="text-[10px] text-[var(--ink)]/60 leading-tight">
                      Buyers applying this code get 10% OFF and credit your 20% Net commission.
                    </p>
                  </div>
                </div>

                {/* 3 Metric Summary Boxes */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-4 border-t border-[var(--rule)]">
                  <div className="border border-[var(--rule)] p-4 bg-[var(--surface-subtle)]">
                    <span className="text-[10px] font-mono-tech uppercase tracking-wider block text-[var(--ink-muted)] mb-1">
                      PAYPAL PAYOUT DESTINATION
                    </span>
                    <span className="font-mono-tech text-sm font-bold truncate block">{existingAffiliate.paypal_email}</span>
                  </div>
                  <div className="border border-[var(--rule)] p-4 bg-[var(--surface-subtle)]">
                    <span className="text-[10px] font-mono-tech uppercase tracking-wider block text-[var(--ink-muted)] mb-1">
                      COMMISSION RATE
                    </span>
                    <span className="text-sm font-bold block text-[var(--ink)]">
                      {(Number(existingAffiliate.commission_rate || 0.20) * 100).toFixed(0)}% NET REVENUE
                    </span>
                  </div>
                  <div className="border border-[var(--rule)] p-4 bg-[var(--surface-subtle)]">
                    <span className="text-[10px] font-mono-tech uppercase tracking-wider block text-[var(--ink-muted)] mb-1">
                      CLEARANCE SCHEDULE
                    </span>
                    <span className="text-sm font-bold uppercase block text-[var(--ink)]">
                      14-DAY WARRANTY HOLD
                    </span>
                  </div>
                </div>
              </div>
            ) : (
              /* Activation Registration Form */
              <div className="space-y-8">
                <div className="border-b border-[var(--rule)] pb-6">
                  <div className="flex items-center gap-2 mb-2">
                    <HeartHandshake size={20} className="text-[var(--accent)]" />
                    <span className="text-xs uppercase font-bold tracking-widest text-[var(--accent)]">
                      PARTNER ACTIVATION
                    </span>
                  </div>
                  <h2 className="text-2xl sm:text-4xl font-normal uppercase tracking-tight font-sans">
                    Activate Your Affiliate Partnership
                  </h2>
                  <p className="text-xs sm:text-sm leading-relaxed text-[var(--ink)]/70 normal-case mt-2">
                    Reserve your unique vanity code to start earning 20% net commissions on your typography recommendations.
                  </p>
                </div>

                {errorMsg && (
                  <div className="p-4 border border-[var(--rule)] bg-red-500/10 text-red-500 font-bold text-xs">
                    {errorMsg}
                  </div>
                )}
                {successMsg && (
                  <div className="p-4 border border-[var(--rule)] bg-emerald-500/10 text-emerald-500 font-bold text-xs">
                    {successMsg}
                  </div>
                )}

                {/* LOGGED IN ACCOUNT BADGE */}
                {sessionUser && (
                  <div className="p-3 bg-[var(--surface-subtle)] border border-[var(--rule)] flex items-center justify-between text-xs">
                    <span className="flex items-center gap-2 font-bold text-[var(--ink)]">
                      <UserCheck size={16} className="text-emerald-500" />
                      Verified Account: <span className="font-mono-tech">{sessionUser.email}</span>
                    </span>
                    <span className="text-[10px] font-bold uppercase tracking-widest text-emerald-500 bg-green-200 px-2 py-0.5 border border-green-400">
                      Logged In
                    </span>
                  </div>
                )}

                <form onSubmit={handleRegisterAffiliate} className="space-y-6">
                  
                  {/* LEGAL FULL NAME */}
                  <div className="space-y-2">
                    <label className="text-xs font-bold uppercase tracking-wider text-[var(--ink)] block flex items-center gap-1.5">
                      <User size={14} className="text-[var(--accent)]" /> Legal Full Name
                    </label>
                    <input 
                      type="text" 
                      required
                      value={fullName} 
                      onChange={(e) => setFullName(e.target.value.replace(/(^|\s)([a-z])/g, (_, s, c) => s + c.toUpperCase()))}
                      placeholder="e.g. Johnathan Doe" 
                      className="w-full border border-[var(--rule)] px-4 py-3 font-sans text-sm bg-[var(--surface-opaque)] backdrop-blur-sm outline-none"
                    />
                    <span className="text-[11px] text-[var(--ink)]/50 block font-mono-tech">
                      Your legal personal or company name for financial compliance.
                    </span>
                  </div>

                  {/* 1. VANITY SLUG */}
                  <div className="space-y-2">
                    <label className="text-xs font-bold uppercase tracking-wider text-[var(--ink)] block">
                      Requested Vanity Code & Promo Base
                    </label>
                    <div className="flex items-center border border-[var(--rule)] bg-[var(--surface-opaque)] backdrop-blur-sm">
                      <span className="px-4 py-3 bg-[var(--surface-subtle)] border-r border-[var(--rule)] text-xs font-mono-tech font-bold text-[var(--ink)]/60 select-none">
                        subqi.com/c/
                      </span>
                      <input 
                        type="text" 
                        required
                        value={affiliateCode} 
                        onChange={(e) => setAffiliateCode(e.target.value.toUpperCase())}
                        placeholder="STUDIO_NAME" 
                        className="grow px-4 py-3 font-mono-tech text-sm font-bold uppercase bg-transparent outline-none"
                      />
                      {codeAvailability === 'checking' && (
                        <span className="px-3 text-xs text-[var(--ink)]/60 font-mono-tech flex items-center gap-1">
                          <RefreshCw size={12} className="animate-spin" /> Checking...
                        </span>
                      )}
                      {codeAvailability === 'available' && (
                        <span className="px-3 text-xs text-emerald-500 font-bold font-mono-tech flex items-center gap-1">
                          <Check size={14} className="text-emerald-500" /> Available
                        </span>
                      )}
                      {codeAvailability === 'taken' && (
                        <span className="px-3 text-xs text-red-600 font-bold font-mono-tech flex items-center gap-1">
                          <AlertCircle size={14} className="text-red-600" /> Taken
                        </span>
                      )}
                    </div>
                    {codeAvailability === 'taken' && (
                      <span className="text-xs text-red-600 font-bold font-mono-tech block">
                        This vanity code is already reserved by another creator. Please pick another code.
                      </span>
                    )}
                    <span className="text-[11px] text-[var(--ink)]/50 block font-mono-tech">
                      Creates link <code className="font-bold">subqi.com/c/{affiliateCode || 'STUDIO'}</code> and audience coupon <code className="font-bold">{(affiliateCode || 'STUDIO')}10</code> (10% OFF).
                    </span>
                  </div>

                  {/* 2. PAYPAL EMAIL */}
                  <div className="space-y-2">
                    <label className="text-xs font-bold uppercase tracking-wider text-[var(--ink)] block">
                      PayPal Payout Email Address
                    </label>
                    <input 
                      type="email" 
                      required
                      value={paypalEmail} 
                      onChange={(e) => setPaypalEmail(e.target.value)}
                      placeholder="payouts@yourdomain.com" 
                      className="w-full border border-[var(--rule)] px-4 py-3 font-mono-tech text-sm bg-[var(--surface-opaque)] backdrop-blur-sm outline-none"
                    />
                    <span className="text-[11px] text-[var(--ink)]/50 block font-mono-tech">
                      All monthly commission disbursements will be paid directly to this PayPal address.
                    </span>
                  </div>

                  {/* 3. PHONE NUMBER WITH COUNTRY DIAL CODE */}
                  <div className="space-y-2">
                    <label className="text-xs font-bold uppercase tracking-wider text-[var(--ink)] block flex items-center gap-1.5">
                      <Phone size={14} className="text-[var(--accent)]" /> Phone Number
                    </label>
                    <div className="flex border border-[var(--rule)] bg-[var(--surface-opaque)] backdrop-blur-sm">
                      <PhoneDialCombobox
                        value={phoneCode}
                        onChange={setPhoneCode}
                        theme="brutalist"
                      />
                      <input 
                        type="tel"
                        required
                        value={phoneNumber}
                        onChange={(e) => setPhoneNumber(e.target.value.replace(/[^0-9]/g, ''))}
                        placeholder="4155550198"
                        className="w-full px-4 py-3 font-mono-tech text-sm font-bold outline-none bg-transparent text-[var(--ink)]"
                      />
                    </div>
                  </div>

                  {/* 4. PHYSICAL ADDRESS */}
                  <div className="p-4 border border-[var(--rule)] bg-[var(--surface-subtle)] space-y-4">
                    <span className="text-xs font-bold uppercase tracking-wider text-[var(--accent)] block flex items-center gap-1.5">
                      <MapPin size={14} /> Physical Address / Billing Location
                    </span>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div className="space-y-1">
                        <label className="text-[11px] font-bold uppercase tracking-wider text-[var(--ink)] block">
                          Country (Type to search or choose)
                        </label>
                        <CountryCombobox
                          value={country}
                          onChange={handleCountryChange}
                          theme="brutalist"
                          required
                        />
                      </div>

                      <div className="space-y-1">
                        <label className="text-[11px] font-bold uppercase tracking-wider text-[var(--ink)] block">
                          State / Province
                        </label>
                        {provinceOptions.length > 0 ? (
                          <select
                            value={stateProvince}
                            onChange={(e) => setStateProvince(e.target.value)}
                            className="w-full p-2.5 border border-[var(--rule)] bg-[var(--surface-opaque)] backdrop-blur-sm font-mono-tech text-xs font-bold outline-none cursor-pointer text-[var(--ink)]"
                          >
                            {provinceOptions.map((p) => (
                              <option key={p} value={p}>
                                {p}
                              </option>
                            ))}
                          </select>
                        ) : (
                          <input 
                            type="text" 
                            required
                            value={stateProvince}
                            onChange={(e) => setStateProvince(e.target.value)}
                            placeholder="State or Region" 
                            className="w-full p-2.5 border border-[var(--rule)] bg-[var(--surface-opaque)] backdrop-blur-sm font-mono-tech text-xs font-bold outline-none text-[var(--ink)]"
                          />
                        )}
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div className="space-y-1">
                        <label className="text-[11px] font-bold uppercase tracking-wider text-[var(--ink)] block">
                          City / District
                        </label>
                        <input 
                          type="text" 
                          list="affiliate-subqi-landing-city-list"
                          required
                          value={city}
                          onChange={(e) => setCity(e.target.value)}
                          placeholder="e.g. San Francisco" 
                          className="w-full p-2.5 border border-[var(--rule)] bg-[var(--surface-opaque)] backdrop-blur-sm font-mono-tech text-xs font-bold outline-none text-[var(--ink)]"
                        />
                        {cityOptions.length > 0 && (
                          <datalist id="affiliate-subqi-landing-city-list">
                            {cityOptions.map((c) => (
                              <option key={c} value={c} />
                            ))}
                          </datalist>
                        )}
                      </div>

                      <div className="space-y-1">
                        <label className="text-[11px] font-bold uppercase tracking-wider text-[var(--ink)] block">
                          Postal / ZIP Code
                        </label>
                        <input 
                          type="text" 
                          required
                          value={postalCode}
                          onChange={(e) => setPostalCode(e.target.value)}
                          placeholder="e.g. 94105" 
                          className="w-full p-2.5 border border-[var(--rule)] bg-[var(--surface-opaque)] backdrop-blur-sm font-mono-tech text-xs font-bold outline-none text-[var(--ink)]"
                        />
                      </div>
                    </div>

                    <div className="space-y-1">
                      <label className="text-[11px] font-bold uppercase tracking-wider text-[var(--ink)] block">
                        Street Address
                      </label>
                      <input 
                        type="text" 
                        required
                        value={streetAddress}
                        onChange={(e) => setStreetAddress(e.target.value)}
                        placeholder="e.g. 525 Market St, Suite 3200" 
                        className="w-full p-2.5 border border-[var(--rule)] bg-[var(--surface-opaque)] backdrop-blur-sm font-mono-tech text-xs font-bold outline-none text-[var(--ink)]"
                      />
                    </div>
                  </div>

                  {/* Program Policies Box (AF04) */}
                  {(() => {
                    const a4 = getItem('AF04', 'Program Terms & Policies:', '<ul class="list-disc list-inside space-y-1 text-[11px] text-[var(--ink)]/70"><li>Commission is <strong>20% of net received sales</strong> (calculated after PayPal processing fees).</li><li>Earnings have a <strong>14-day warranty holding period</strong> against customer refund claims.</li><li>Minimum payout threshold is <strong>$50.00 USD</strong> disbursed monthly via PayPal.</li><li>Self-referral purchases are strictly prohibited and will be voided.</li></ul>');
                    return (
                      <InContextCardWrapper item={a4} category="affiliate" pagePath="/affiliate" onRefresh={fetchAffiliateContent}>
                        <div className="p-4 border border-[var(--rule)] bg-[var(--surface-subtle)] text-xs text-[var(--ink)]/80 space-y-1.5 normal-case font-mono-tech">
                          <span className="font-bold text-[11px] uppercase tracking-wider block text-[var(--ink)]">
                            {a4.title}
                          </span>
                          <div dangerouslySetInnerHTML={{ __html: a4.content }} />
                        </div>
                      </InContextCardWrapper>
                    );
                  })()}

                  <div className="flex items-start gap-3 pt-2">
                    <input 
                      type="checkbox" 
                      id="agree" 
                      required
                      checked={agreed} 
                      onChange={(e) => setAgreed(e.target.checked)}
                      className="mt-1 w-4 h-4 rounded-none accent-black cursor-pointer"
                    />
                    <label htmlFor="agree" className="text-xs text-[var(--ink)]/80 uppercase font-bold cursor-pointer select-none">
                      I agree to the Subqi Studio Affiliate Partner Terms.
                    </label>
                  </div>

                  <button
                    type="submit"
                    disabled={loading}
                    className="w-full py-4 px-8 font-semibold text-sm uppercase tracking-widest flex items-center justify-center gap-2 bg-[var(--surface-subtle)] text-[var(--ink)] border border-[var(--rule)] hover:bg-[var(--accent)] hover:text-white transition-colors cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed"
                  >
                    {loading ? 'ACTIVATING PARTNERSHIP...' : 'ACTIVATE AFFILIATE ACCOUNT'}
                  </button>
                </form>
              </div>
            )}
          </div>
          <InContextAddSectionButton category="affiliate" pagePath="/affiliate" onRefresh={fetchAffiliateContent} />
        </div>
      </section>
    </div>
  );
};

export default AffiliateLanding;
