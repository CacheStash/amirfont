import { safeLocal } from '../../lib/safeStorage';
import { useOperation } from '../../lib/useOperation';
import React, { useState, useMemo, useEffect, useReducer } from 'react';
import { useCart } from '../../context/CartContext';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { ArrowLeft, Plus, Copy, Sparkles, Lock } from 'lucide-react';
import { PayPalScriptProvider, PayPalButtons } from "@paypal/react-paypal-js";
import { supabase } from '../../lib/supabase';
import { User } from '@supabase/supabase-js';
import { calculateAffiliateMilestone, getClaimedMilestones, markMilestoneClaimed } from '../../utils/affiliateMilestone';
import { checkoutMachineReducer, initialCheckoutMachineState } from '../../lib/machines/checkoutMachine';
import { getActiveStorePromo, matchBuiltInPromoCode, TRIAL_UPGRADE_CODE, TRIAL_UPGRADE_DISCOUNT } from '../../utils/promoSchedule';
import { getFontSlug } from '../../utils/fontCache';

const Checkout: React.FC = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const activeStorePromo = useMemo(() => getActiveStorePromo(), []);

  const handleCopy = (text: string, label: string) => {
    navigator.clipboard.writeText(text);
    alert(`${label} COPIED TO CLIPBOARD`);
  };

  const { cart, clearCart, checkExistingTrials, pendingPromoCode, setPendingPromoCode } = useCart();
  const [trialConflicts, setTrialConflicts] = useState<string[]>([]);
  
  const [user, setUser] = useState<User | null>(null);
  const orderId = useMemo(() => `SQ-${Math.floor(100000 + Math.random() * 900000)}`, []);

  // --- DETERMINISTIC STATE MACHINE ---
  const [machine, dispatchMachine] = useReducer(checkoutMachineReducer, initialCheckoutMachineState);

  // Backward-compatible projections (Zero breaking change for JSX & handlers)
  const isPaid = machine.phase === 'completed';
  const loading = machine.phase === 'processing_trial' || machine.phase === 'processing_payment';
  const isApplyingCoupon = machine.couponPending;
  const couponOp = useOperation();
  const settlement = useOperation();
  const captureOp = useOperation();
  const validationOp = useOperation();
  const download = useOperation();
  const prefill = useOperation();
  const mode = useOperation();
  const check = useOperation();
  const [retryCheck, retry] = useReducer(n => n + 1, 0);
  const requiresCheck = cart.some(item => item.price === 0);
  const blocked = requiresCheck && machine.trialCheck !== 'ready';
  const appliedCoupon = machine.appliedCoupon;
  const couponMessage = machine.couponMessage;
  const purchasedItems = machine.purchasedItems;
  const successfulOrderId = machine.successfulOrderId;

  const [name, setName] = useState('');
  const [email, setEmail] = useState(''); 
  const [address, setAddress] = useState('');
  const [subscribe, setSubscribe] = useState(true);
  const [couponCodeInput, setCouponCodeInput] = useState('');

  // CREATOR MILESTONE REWARD STATE
  const [creatorMilestone, setCreatorMilestone] = useState<{
    affiliateId: string;
    discountPercent: number;
    rawTier: number;
    currentCycle: number;
    grossSales: number;
  } | null>(null);

  // Hydrate direct Trial Success state coming from 1-field TryFreeModal
  useEffect(() => {
    const trialState = (location.state as any)?.trialSuccess;
    if (trialState && trialState.orderId && Array.isArray(trialState.items) && !isPaid) {
      if (trialState.email) setEmail(trialState.email);
      if (trialState.name) setName(trialState.name);
      dispatchMachine({
        type: 'SETTLEMENT_SUCCESS',
        orderId: trialState.orderId,
        items: trialState.items,
      });
    }
  }, [location.state, isPaid]);

  // Dynamic PayPal Mode States
  const [isSandbox, setIsSandbox] = useState(false);
  const [isReady, setIsReady] = useState(false);

  useEffect(() => {
    const op = mode.start(true)!;
    const fetchPaypalMode = async () => {
      try {
        const { data, error } = await op.wait(supabase
          .from('site_settings')
          .select('value')
          .eq('key', 'paypal_sandbox_mode')
          .abortSignal(op.signal).maybeSingle());
        if (error) throw error;
        if (op.current() && data) {
          setIsSandbox(data.value === true || data.value === 'true');
        }
      } catch (e) {
        console.error('Failed to load PayPal mode:', e);
      } finally {
        if (op.current()) setIsReady(true);
      }
    };
    fetchPaypalMode();
    return op.finish;
  }, []);

  // AUTH & PRE-FILL
  useEffect(() => {
    const checkCreatorMilestoneReward = async (userId: string, op: NonNullable<ReturnType<typeof prefill.start>>) => {
      try {
        const { data: aff, error: affError } = await op.wait(supabase
          .from('affiliates')
          .select('id, affiliate_code')
          .eq('user_id', userId)
          .abortSignal(op.signal).maybeSingle());

        if (affError) throw affError;
        if (op.current() && aff) {
          const { data: comms, error: commError } = await op.wait(supabase
            .from('affiliate_commissions')
            .select('gross_amount')
            .eq('affiliate_id', aff.id).abortSignal(op.signal));
          if (commError) throw commError;
          if (!op.current()) return;
          
          const gross = (comms || []).reduce((sum, c) => sum + Number(c.gross_amount || 0), 0);
          const claimed = getClaimedMilestones(aff.id, Math.floor(gross / 1000));
          const info = calculateAffiliateMilestone(gross, claimed);

          if (info.activeDiscountPercent > 0) {
            setCreatorMilestone({
              affiliateId: aff.id,
              discountPercent: info.activeDiscountPercent,
              rawTier: info.rawTier,
              currentCycle: info.currentCycle,
              grossSales: gross
            });
          }
        }
      } catch (e) {
        console.warn("Could not check creator milestone:", e);
      }
    };

    const fetchBuyerProfile = async (userId: string, op: NonNullable<ReturnType<typeof prefill.start>>) => {
      const { data, error } = await op.wait(supabase
        .from('fontbuyer')
        .select('full_name, address')
        .eq('id', userId)
        .abortSignal(op.signal).maybeSingle());
      
      if (error) throw error;
      if (data && op.current()) {
        setName(data.full_name || '');
        setAddress(data.address || '');
      }
    };

    // INITIAL_SESSION and subsequent account changes share one generation.
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      const op = prefill.start(true);
      if (!op) return;
      setUser(session?.user ?? null);
      setEmail(session?.user.email || '');
      setName('');
      setAddress('');
      setCreatorMilestone(null);
      if (session?.user) {
        void fetchBuyerProfile(session.user.id, op).catch(error => {
          if (op.current()) console.warn('Buyer profile', error);
        });
        void checkCreatorMilestoneReward(session.user.id, op);
      }
    });

    return () => subscription.unsubscribe();
  }, []);
  
  useEffect(() => {
    setTrialConflicts([]);
    if (!requiresCheck || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      dispatchMachine({ type: 'CHECK', status: 'idle' });
      return;
    }
    const op = check.start(true)!;
    dispatchMachine({ type: 'CHECK', status: 'checking' });
    op.wait(checkExistingTrials(email)).then(ids => {
      if (!op.current()) return;
      setTrialConflicts(cart.filter(item => item.price === 0 && ids.includes(item.id)).map(item => item.name));
      dispatchMachine({ type: 'CHECK', status: 'ready' });
    }).catch(error => {
      if (!op.current()) return;
      console.warn('Trial history', error);
      dispatchMachine({ type: 'CHECK', status: 'error' });
    });
    return op.finish;
  }, [email, cart, checkExistingTrials, check, requiresCheck, retryCheck]);

  const total = cart.reduce((acc, curr) => acc + (Number(curr.price) || 0), 0);
 
  const finalTotal = useMemo(() => {
    let discountPercent = 0;
    let fixedDiscount = 0;

    if (appliedCoupon) {
      if (appliedCoupon.discount_type === 'percentage') {
        discountPercent = Number(appliedCoupon.discount_value) || 0;
      } else {
        fixedDiscount = Number(appliedCoupon.discount_value) || 0;
      }
    } else if (creatorMilestone) {
      discountPercent = creatorMilestone.discountPercent;
    }

    let calculated = total;
    if (discountPercent > 0) {
      calculated = total - (total * (discountPercent / 100));
    } else if (fixedDiscount > 0) {
      calculated = total - fixedDiscount;
    }

    return calculated > 0 ? Number(calculated.toFixed(2)) : 0;
  }, [total, appliedCoupon, creatorMilestone]);

  const applyCouponByCode = async (rawCode: string) => {
    const cleanCode = rawCode.trim().toUpperCase();
    if (!cleanCode || settlement.busy() || captureOp.busy()) return;
    const op = couponOp.start(true)!;
    dispatchMachine({ type: 'START_COUPON' });

    try {
      const builtIn = matchBuiltInPromoCode(cleanCode);
      if (builtIn) {
        const successText = `${builtIn.label.toUpperCase()}: ${builtIn.discount_value}% OFF APPLIED`;
        dispatchMachine({ type: 'COUPON_SUCCESS', coupon: builtIn, message: successText });
        setCouponCodeInput(builtIn.code);
        setPendingPromoCode(builtIn.code);
        return;
      }

      const { data: coupon, error } = await op.wait(supabase
        .from('coupons')
        .select('*')
        .ilike('code', cleanCode)
        .eq('is_active', true)
        .abortSignal(op.signal).single());

      if (error || !coupon) throw new Error("INVALID_OR_INACTIVE_COUPON");

      const now = new Date();
      const startDate = new Date(coupon.start_date);
      const endDate = new Date(coupon.end_date);
      endDate.setHours(23, 59, 59, 999);
      if (now < startDate || now > endDate) throw new Error("COUPON_EXPIRED");

      if (coupon.max_uses !== null && coupon.used_count >= coupon.max_uses) {
        throw new Error("COUPON_USAGE_LIMIT_REACHED");
      }

      // Proactive Self-Referral Prevention: Block affiliate from applying their own audience coupon
      if (coupon.affiliate_id) {
        const { data: linkedAff, error: linkError } = await op.wait(supabase
          .from('affiliates')
          .select('user_id, paypal_email')
          .eq('id', coupon.affiliate_id)
          .abortSignal(op.signal).maybeSingle());

        if (linkError) throw linkError;
        if (linkedAff) {
          const isOwnUser = Boolean(user?.id && linkedAff.user_id === user.id);
          const isOwnEmail = Boolean(email && (
            (linkedAff.paypal_email && linkedAff.paypal_email.toLowerCase() === email.trim().toLowerCase()) ||
            (user?.email && user.email.toLowerCase() === email.trim().toLowerCase())
          ));

          if (isOwnUser || isOwnEmail) {
            throw new Error("SELF_COUPON_NOT_ALLOWED");
          }
        }
      }

      const successText = `PROMO APPLIED: ${coupon.discount_type === 'percentage' ? coupon.discount_value + '% OFF' : '$' + coupon.discount_value + ' OFF'}`;
      if (!op.current()) return;
      setPendingPromoCode(coupon.code);
      dispatchMachine({ type: 'COUPON_SUCCESS', coupon, message: successText });
    } catch (err: any) {
      if (!op.current()) return;
      let msg = "INVALID PROMO CODE";
      if (err.message === "SELF_COUPON_NOT_ALLOWED") msg = "YOU CANNOT USE YOUR OWN AFFILIATE PROMO CODE";
      else if (err.message === "COUPON_EXPIRED") msg = "THIS PROMO CODE HAS EXPIRED OR NOT YET ACTIVE";
      else if (err.message === "COUPON_USAGE_LIMIT_REACHED") msg = "PROMO CODE USAGE LIMIT HAS BEEN REACHED";
      dispatchMachine({ type: 'COUPON_ERROR', message: msg });
    } finally { op.finish(); }
  };

  const handleApplyCoupon = () => applyCouponByCode(couponCodeInput);

  useEffect(() => {
    if (total > 0 && pendingPromoCode && !appliedCoupon && !isPaid) {
      setCouponCodeInput(pendingPromoCode);
      applyCouponByCode(pendingPromoCode);
    }
  }, [total, pendingPromoCode, appliedCoupon, isPaid]);

  const handleRemoveCoupon = () => {
    couponOp.cancel();
    dispatchMachine({ type: 'REMOVE_COUPON' });
    setCouponCodeInput('');
    setPendingPromoCode(null);
  };

  const handlePurchaseSuccess = async (
    finalOrderId: string, 
    paypalBreakdown?: any,
    paypalOrderId?: string,
    paypalCaptureId?: string
  ) => {
    if (isPaid || (!paypalOrderId && (blocked || couponOp.busy()))) return false;
    const op = settlement.start();
    if (!op) return false;
    dispatchMachine({ type: 'START_PAYMENT' });
    try {
      const storedRef = safeLocal.getItem('affiliate_ref') || (appliedCoupon as any)?.affiliate_code || null;
      const response = await op.wait(fetch('/api/checkout', {
        signal: op.signal,
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email,
          name,
          address,
          fontName: cart.map(i => i.name).join(', '),
          type: 'full',
          metadata: { 
            order_id: finalOrderId,
            paypal_order_id: paypalOrderId || null,
            paypal_capture_id: paypalCaptureId || null,
            cart_items: cart,
            paypal_breakdown: paypalBreakdown || null,
            affiliate_ref: storedRef,
            traffic_source: safeLocal.getItem('first_touch_source') || 'direct',
            coupon_code: appliedCoupon?.code || (creatorMilestone ? `CREATOR-${creatorMilestone.discountPercent}OFF` : null),
            coupon_id: appliedCoupon?.id || null,
            creator_milestone_discount: creatorMilestone ? `${creatorMilestone.discountPercent}%` : null
          }
        })
      }), 30000);

      const result = await op.wait(response.json()) as { success?: boolean; error?: string; transactionId?: string };
      if (!response.ok || result?.success !== true || typeof result.transactionId !== 'string' || !result.transactionId.trim()) {
        throw new Error(result?.error || 'Order confirmation unavailable.');
      }
      const serverOrderId = result.transactionId.trim();
      if (!op.current()) return false;

      if (subscribe) {
        void Promise.resolve(supabase
          .from('fontsubscribers')
          .upsert(
            { 
              email: email.toLowerCase().trim(), 
              source: 'checkout_purchase',
              status: 'active' 
            }, 
            { onConflict: 'email' }
          )
          .select()).then(({ error }) => {
          if (error) console.warn('Subscriber update', error);
        }).catch(error => console.warn('Subscriber update', error));
      }

      dispatchMachine({ type: 'SETTLEMENT_SUCCESS', orderId: serverOrderId, items: [...cart] });
      clearCart();
      setPendingPromoCode(null);

      if (appliedCoupon && !appliedCoupon.isBuiltIn) {
        void Promise.resolve(supabase.rpc('increment_coupon_usage', {
          p_coupon_id: appliedCoupon.id
        })).then(({ error }) => {
          if (error) console.warn('Coupon usage', error);
        }).catch(error => console.warn('Coupon usage', error));
      } else if (creatorMilestone) {
        markMilestoneClaimed(creatorMilestone.affiliateId, creatorMilestone.currentCycle, creatorMilestone.rawTier);
      }
      
      return true;
    } catch (err: any) {
      if (!op.current()) return false;
      if (!paypalOrderId) op.finish();
      dispatchMachine({ type: 'SETTLEMENT_ERROR', message: err.message });
      alert(paypalOrderId
        ? 'Payment captured. Order confirmation unavailable. Do not pay again. Contact support with reference ' + paypalOrderId
        : 'ERROR: ' + err.message);
      return false;
    }
  };

  const handleSecureDownload = async (fileName: string, type: 'trial' | 'full' = 'full') => {
    const targetOrder = successfulOrderId || orderId;

    if (!fileName || fileName === 'null' || fileName === 'undefined') {
      return alert("DOWNLOAD_ERROR: FILE_PATH_NOT_CONFIGURED. CHECK FONT DATABASE.");
    }

    const op = download.start();
    if (!op) return;
    try {
      const { data: { session } } = await op.wait(supabase.auth.getSession());
      const url = `/api/download-zip?file=${encodeURIComponent(fileName)}&order=${encodeURIComponent(targetOrder)}&type=${type}&email=${encodeURIComponent(email)}`;
      
      const fetchHeaders: Record<string, string> = {};
      if (session?.access_token) {
        fetchHeaders['Authorization'] = `Bearer ${session.access_token}`;
      }
      const res = await op.wait(fetch(url, {
        signal: op.signal,
        headers: fetchHeaders
      }), 30000);
      if (!res.ok) {
        let serverErr = "UNAUTHORIZED_OR_FILE_NOT_FOUND";
        try {
          const errText = await res.text();
          const parsed = JSON.parse(errText);
          serverErr = parsed?.message || parsed?.error || serverErr;
        } catch (_) {}
        throw new Error(serverErr);
      }
      const blob = await op.wait(res.blob(), 120000);
      if (!op.current()) return;
      const urlBlob = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = urlBlob;
      
      const contentDisposition = res.headers.get('Content-Disposition');
      let downloadName = `SQ_Font_Asset.zip`;
      
      if (contentDisposition && contentDisposition.includes('filename=')) {
        downloadName = contentDisposition.split('filename=')[1].split(';')[0].replace(/["']/g, '').trim();
      }

      a.download = downloadName;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      window.URL.revokeObjectURL(urlBlob);
    } catch (e: any) {
      if (op.current()) alert("DOWNLOAD_FAILED: " + e.message);
    } finally { op.finish(); }
  };

  const validatePayment = async () => {
    if (settlement.busy() || captureOp.busy() || couponOp.busy() || isPaid || blocked || trialConflicts.length) return false;
    const op = validationOp.start();
    if (!op) return false;
    try {
      const { validateLegitEmail } = await import('../../lib/emailValidator');
      const result = await op.wait(validateLegitEmail(email));
      if (!op.current()) return false;
      if (!result.isValid) alert(result.message || 'Please provide a valid email address.');
      return result.isValid;
    } catch (error) {
      if (op.current()) console.warn('Email validation', error);
      return false;
    } finally { op.finish(); }
  };

  const handleFreeTrial = async () => {
    if (isPaid || blocked) return;
    const op = settlement.start();
    if (!op) return;
    dispatchMachine({ type: 'START_TRIAL' });
    try {
      const { validateLegitEmail } = await import('../../lib/emailValidator');
      const validation = await op.wait(validateLegitEmail(email));
      if (!validation.isValid) throw new Error(validation.message || 'Invalid email');
      const response = await op.wait(fetch('/api/claim-trial', {
        signal: op.signal,
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email,
          name,
          address,
          type: 'trial',
          metadata: { 
            order_id: orderId,
            cart_items: cart,
            traffic_source: safeLocal.getItem('first_touch_source') || 'direct'
          }
        })
      }), 30000);

      const result = await op.wait(response.json()) as { error?: string; transactionId?: string };
      if (!response.ok) throw new Error(result.error || "API_TRIAL_FAILED");
      const serverOrderId = result.transactionId || orderId;

      if (!op.current()) return false;
      if (subscribe) {
        void Promise.resolve(supabase
          .from('fontsubscribers')
          .upsert(
            { 
              email: email.toLowerCase().trim(), 
              source: 'checkout_trial',
              status: 'active' 
            }, 
            { onConflict: 'email' }
          )
          .select()).then(({ error }) => {
          if (error) console.warn('Subscriber update', error);
        }).catch(error => console.warn('Subscriber update', error));
      }

      dispatchMachine({ type: 'SETTLEMENT_SUCCESS', orderId: serverOrderId, items: [...cart] });
      clearCart();
      
    } catch (err: any) {
      if (!op.current()) return;
      op.finish();
      const isAlreadyClaimed = err.message === "TRIAL_ALREADY_CLAIMED";
      const errorMsg = isAlreadyClaimed 
        ? "YOU HAVE ALREADY CLAIMED THIS DEMO ASSET. PLEASE CHECK YOUR LIBRARY DASHBOARD TO DOWNLOAD IT AGAIN." 
        : "ERROR: " + err.message;
      dispatchMachine({ type: 'SETTLEMENT_ERROR', message: errorMsg });
      alert(errorMsg);
    }
  };

  const TicketEdges = () => (
    <div className="flex justify-between w-full overflow-hidden pointer-events-none select-none -mt-[1px]">
      {[...Array(60)].map((_, i) => (
        <div 
          key={i} 
          className="w-8 h-8 bg-[var(--canvas)] rounded-full border border-[var(--rule)] -mt-4 shrink-0" 
        />
      ))}
    </div>
  );

  return (
    <PayPalScriptProvider 
      key={isReady ? (isSandbox ? "paypal-sandbox" : "paypal-live") : "paypal-loading"}
      options={{ 
        clientId: isSandbox
          ? "AXw6xL6HBIWZRoBSnsigTHBPaYB70tTFMJHv3o4tA_AP9BEsH81uyOLGYWnWonxP9kn59OjE9Tyo5ABW" // Subqi Sandbox
          : "AW3HtSermytFGmhSTbMNpacFkkEyTYo19CRismstFmSUT2drz6TBj8nAH18pg4YWPj0esy4-MIzAGhki", // Subqi Live
        currency: "USD", 
        intent: "capture", 
        locale: "en_US" 
      }}
    >
      <div className="min-h-screen bg-transparent editorial-cms py-12 px-3 md:px-8 flex flex-col items-center uppercase font-mono print:p-0 print:bg-[var(--surface)] text-[var(--ink)] text-left">
        
        {/* HEADER TOOLS */}
        <div className="w-full max-w-full mb-8 flex justify-between items-center text-[10px] font-bold print:hidden">
          <Link to="/cart" className="flex items-center gap-2 hover:underline">
            <ArrowLeft size={14} /> BACK TO SUMMARY
          </Link>
          
          <Link 
            to="/fonts" 
            className="flex items-center gap-2 bg-transparent hover:bg-[var(--accent)] hover:text-white px-3 py-1.5 border border-[var(--rule)] transition-all"
          >
            <Plus size={14} /> BROWSE MORE FONTS
          </Link>
        </div>

        {/* THE RECEIPT STRIP */}
        <div className="w-full bg-[var(--surface)] border-x border-[var(--rule)] relative flex flex-col items-center overflow-hidden print:border-none">
          
          <div className="absolute top-0 left-0 w-full z-20 flex">
            <TicketEdges />
          </div>

          <div className="w-full p-8 md:p-16 pt-24 pb-20">
            {/* Header Struk */}
            <div className="flex flex-col items-center text-center border-b border-[var(--rule)] pb-10 mb-10">
              <h1 className="text-4xl md:text-5xl font-medium tracking-tight mb-2 text-[var(--ink)]">
                Subqi <span className="font-serif-display italic text-[var(--accent)]">Studio</span>
              </h1>
              <p className="font-mono-tech text-[11px] uppercase tracking-[0.22em] text-[var(--ink-muted)]">
                Sleman — Yogyakarta — Indonesia
              </p>
              <div className="mt-6 px-4 py-1.5 border border-[var(--accent)]/40 bg-[var(--accent)]/10 font-mono-tech text-[10px] font-semibold uppercase tracking-[0.22em] text-[var(--accent)]">
                Official Order Receipt
              </div>
            </div>

            {/* Transaction Info */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6 font-mono-tech text-xs mb-10 border-b border-[var(--rule)] pb-8 text-[var(--ink)]">
              <div className="space-y-2.5">
                <div className="flex justify-between gap-4">
                  <span className="text-[var(--ink-muted)] uppercase tracking-wider">Order ID</span>
                  <span className="font-semibold text-[var(--ink)] tabular-nums">{successfulOrderId || orderId}</span>
                </div>
                <div className="flex justify-between gap-4">
                  <span className="text-[var(--ink-muted)] uppercase tracking-wider">Date</span>
                  <span className="text-[var(--ink)] tabular-nums">{new Date().toLocaleDateString()}</span>
                </div>
                <div className="flex justify-between gap-4">
                  <span className="text-[var(--ink-muted)] uppercase tracking-wider">Time</span>
                  <span className="text-[var(--ink)] tabular-nums">{new Date().toLocaleTimeString()}</span>
                </div>
              </div>
              <div className="space-y-2.5">
                <div className="flex justify-between gap-4">
                  <span className="text-[var(--ink-muted)] uppercase tracking-wider">Channel</span>
                  <span className="text-[var(--ink)]">SUBQI WEB STORE</span>
                </div>
                <div className="flex justify-between gap-4">
                  <span className="text-[var(--ink-muted)] uppercase tracking-wider">Status</span>
                  <span className={isPaid ? "text-[var(--accent)] font-semibold uppercase tracking-wider" : "text-[var(--ink)] font-semibold uppercase tracking-wider"}>
                    {isPaid ? (finalTotal <= 0 ? "UNLOCKED (TRIAL)" : "PAID") : (total <= 0 ? "FREE TRIAL" : "PENDING")}
                  </span>
                </div>
              </div>
            </div>

            {/* Purchased Items */}
            <div className="space-y-5 mb-10">
              {(isPaid && purchasedItems.length > 0 ? purchasedItems : cart).map((item) => (
                <div key={item.cartId} className="flex flex-col gap-1.5 pb-4 border-b border-[var(--rule)]">
                  <div className="flex justify-between items-baseline gap-4 text-lg md:text-2xl font-medium text-[var(--ink)]">
                    <span>{item.name}</span>
                    <span className="font-mono-tech tabular-nums">${Number(item.price).toFixed(2)}</span>
                  </div>
                  <div className="flex justify-between font-mono-tech text-[11px] text-[var(--ink-muted)]">
                    <span>{item.tier} • {(item.usages || []).join(', ')}</span>
                    <span>QTY: 1</span>
                  </div>
                </div>
              ))}
            </div>

            {/* Discount Row (If Any) */}
            {appliedCoupon ? (
              <div className="flex justify-between items-center mb-6 text-[var(--accent)] font-bold text-lg md:text-xl border-b border-[var(--rule)] border-dashed pb-6">
                <span>DISCOUNT ({appliedCoupon.code})</span>
                <span>-${(total - finalTotal).toFixed(2)}</span>
              </div>
            ) : creatorMilestone ? (
              <div className="flex justify-between items-center mb-6 text-[var(--ink)] font-semibold text-base md:text-lg border-b border-[var(--rule)] border-dashed pb-6 bg-[var(--accent)] !text-[var(--on-accent)] px-3 py-2 border border-[var(--rule)]">
                <span className="flex items-center gap-1.5"><Sparkles size={16} className="text-[var(--accent)]" /> CREATOR MILESTONE REWARD ({creatorMilestone.discountPercent}% OFF)</span>
                <span>-${(total - finalTotal).toFixed(2)}</span>
              </div>
            ) : null}

            {/* Final Total */}
            <div className="border-y border-[var(--rule)] py-7 flex justify-between items-center mb-10 text-[var(--ink)]">
              <span className="font-mono-tech text-sm md:text-base font-semibold uppercase tracking-[0.2em] text-[var(--ink-secondary)]">
                Grand Total
              </span>
              <div className="text-right">
                {(appliedCoupon || creatorMilestone) && (
                  <span className="text-lg md:text-2xl font-mono-tech line-through text-[var(--ink-muted)] block -mb-1 tabular-nums">
                    ${total.toFixed(2)}
                  </span>
                )}
                <span className="text-5xl md:text-7xl font-medium tracking-tight text-[var(--ink)] tabular-nums">
                  ${finalTotal.toFixed(2)}
                </span>
              </div>
            </div>
             
            {/* COUPON / PROMO CODE SECTION */}
            {!isPaid && total > 0 && (
              <div className="mb-10 p-6 md:p-8 border-2 border-[var(--rule)] bg-[var(--surface-subtle)] text-[var(--ink)] space-y-4">
                    {/* CREATOR MILESTONE ACTIVE BANNER */}
                    {creatorMilestone && !appliedCoupon && (
                      <div className="p-4 bg-[var(--surface)] border-2 border-[var(--rule)] space-y-2">
                        <div className="flex items-center justify-between">
                          <span className="font-semibold text-xs uppercase tracking-wider flex items-center gap-1.5 text-[var(--ink)]">
                            <Sparkles size={14} className="text-[var(--accent)]" />
                            EXCLUSIVE CREATOR REWARD: {creatorMilestone.discountPercent}% OFF AUTO-APPLIED!
                          </span>
                          <span className="font-mono font-semibold text-xs bg-[var(--accent)] !text-[var(--on-accent)] px-2 py-0.5 border border-[var(--rule)]">
                            -${(total - finalTotal).toFixed(2)} USD
                          </span>
                        </div>
                        <p className="text-xs font-bold text-[var(--ink-secondary)] leading-relaxed font-sans normal-case">
                          As a verified affiliate creator who unlocked the <strong>{creatorMilestone.rawTier}% tier milestone</strong> (${creatorMilestone.grossSales.toFixed(2)} gross referral sales), your exclusive personal discount is automatically applied to this checkout.
                        </p>
                        <div className="text-[10px] text-[var(--ink-muted)] font-mono italic border-t border-[var(--rule)] pt-1">
                          * Single-use per tier and does not stack with store coupons.
                        </div>
                      </div>
                    )}

                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="bg-[var(--ink)] text-[var(--canvas)] px-2 py-1 text-[10px] font-semibold tracking-[0.2em] uppercase">
                        PROMO / DISCOUNT CODE
                      </span>
                      <span className="text-[10px] font-bold tracking-wider opacity-80 normal-case">
                        Applies to all commercial &amp; corporate licenses
                      </span>
                    </div>

                    {!appliedCoupon && !creatorMilestone && (
                      <div className="flex flex-wrap items-center justify-between gap-2 p-3 bg-[var(--surface)] border-2 border-[var(--rule)] text-xs font-sans normal-case">
                        <span>
                          <strong>{activeStorePromo.title}:</strong> Save {activeStorePromo.discountPercent}% with code <code className="font-mono font-semibold">{activeStorePromo.code}</code>
                        </span>
                        <button
                          type="button"
                          onClick={() => applyCouponByCode(activeStorePromo.code)}
                          className="px-3 py-1 bg-[var(--accent-tint)] text-[var(--accent)] text-[10px] font-semibold uppercase tracking-widest hover:bg-[var(--surface-subtle)] hover:text-[var(--ink)] border border-[var(--rule)] transition-colors cursor-pointer"
                        >
                          1-Click Apply
                        </button>
                      </div>
                    )}
                    
                    <div className="flex flex-col sm:flex-row gap-2">
                      <input 
                        type="text" 
                        value={couponCodeInput}
                        onChange={(e) => { handleRemoveCoupon(); setCouponCodeInput(e.target.value.toUpperCase().replace(/\s/g, '')); }}
                        disabled={!!appliedCoupon || isApplyingCoupon}
                        className="flex-1 min-w-0 border border-[var(--rule)] p-3.5 sm:p-4 font-mono-tech font-bold uppercase text-sm outline-none bg-[var(--surface)] text-[var(--ink)] placeholder:text-[var(--ink)]/40 disabled:bg-[var(--surface-subtle)] disabled:text-[var(--ink)] disabled:opacity-90"
                        placeholder="ENTER PROMO CODE"
                      />
                      {!appliedCoupon ? (
                        <button 
                          onClick={handleApplyCoupon}
                          disabled={isApplyingCoupon || !couponCodeInput.trim()}
                          className="shrink-0 bg-[var(--ink)] text-[var(--canvas)] px-6 md:px-8 py-3.5 sm:py-0 font-semibold uppercase tracking-widest text-xs hover:bg-[var(--surface)] hover:text-[var(--ink)] border-2 border-[var(--rule)] disabled:opacity-50 transition-all cursor-pointer"
                        >
                          {isApplyingCoupon ? 'VERIFYING...' : 'APPLY'}
                        </button>
                      ) : (
                        <button 
                          onClick={handleRemoveCoupon}
                          className="shrink-0 bg-red-600 text-white px-6 md:px-8 py-3.5 sm:py-0 font-semibold uppercase tracking-widest text-xs hover:bg-[var(--accent)] border-2 border-[var(--rule)] transition-all cursor-pointer"
                        >
                          REMOVE
                        </button>
                      )}
                    </div>
                    
                    {couponMessage && (
                      <div className={`mt-4 p-3 border border-[var(--rule)] font-mono-tech font-semibold text-[11px] tracking-widest uppercase flex items-center gap-2 ${couponMessage.type === 'success' ? 'bg-[var(--accent)] !text-[var(--on-accent)]' : 'bg-red-500/100 text-white'}`}>
                        <span>{couponMessage.type === 'success' ? '✓' : '⚠️'}</span>
                        <span>{couponMessage.text}</span>
                      </div>
                    )}
                  </div>
                )}

                {/* 00. MANDATORY PURCHASER INFO */}
                {!isPaid && (
                  <div className="mb-10 p-6 border border-[var(--rule)] bg-[var(--surface-subtle)] text-[var(--ink)]">
                <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
                  <label className="block text-[11px] font-semibold tracking-[0.18em] uppercase">Purchaser &amp; License Holder Details</label>
                  {Boolean(user) && (
                    <span className="inline-flex items-center gap-1.5 px-2.5 py-1 bg-[var(--ink)] text-[var(--canvas)] text-[9px] font-semibold tracking-wider uppercase font-mono shrink-0">
                      <Lock size={11} className="text-[var(--accent)]" /> Account Verified
                    </span>
                  )}
                </div>

                {Boolean(user) && (
                  <div className="mb-4 p-3 bg-[var(--surface-opaque)] border border-[var(--rule)] text-xs font-mono text-[var(--ink)] flex items-start gap-2.5 leading-relaxed">
                    <Lock size={14} className="text-[var(--ink)] shrink-0 mt-0.5" />
                    <span>
                      Profile details are locked to your authenticated buyer account. To update name, email, or billing address, please visit <Link to="/dashboard" className="underline font-bold text-[var(--ink)] hover:text-[var(--accent)]">Account Settings</Link> in your dashboard.
                    </span>
                  </div>
                )}
                
                <div className="flex flex-col gap-1 overflow-hidden border border-[var(--rule)] bg-[var(--surface)] mb-4">
                  <input 
                    type="text" 
                    value={name}
                    readOnly={Boolean(user)}
                    onChange={(e) => !user && setName(e.target.value.replace(/\b\w/g, l => l.toUpperCase()))}
                    className={`w-full p-4 font-mono font-bold outline-none border-b border-[var(--rule)] text-sm placeholder:text-[var(--ink)]/30 ${ user ? 'cursor-not-allowed bg-[var(--surface-subtle)] text-[var(--ink)]/80 select-none' : '' }`}
                    placeholder="FULL NAME"
                    required
                  />
                  <input 
                    type="email" 
                    value={email}
                    readOnly={Boolean(user)}
                    onChange={(e) => !user && setEmail(e.target.value.toLowerCase())}
                    className={`w-full p-4 font-mono font-bold outline-none border-b border-[var(--rule)] text-sm placeholder:text-[var(--ink)]/30 ${ user ? 'cursor-not-allowed bg-[var(--surface-subtle)] text-[var(--ink)]/80 select-none' : '' }`}
                    placeholder="EMAIL@DOMAIN.COM WILL BE YOUR USERNAME TO YOUR ACCOUNT DASHBOARD"
                    required
                  />
                  <textarea 
                    value={address}
                    readOnly={Boolean(user)}
                    onChange={(e) => !user && setAddress(e.target.value.replace(/\b\w/g, l => l.toUpperCase()))}
                    className={`w-full p-4 font-mono font-bold outline-none text-sm placeholder:text-[var(--ink)]/30 min-h-[80px] resize-none ${ user ? 'cursor-not-allowed bg-[var(--surface-subtle)] text-[var(--ink)]/80 select-none' : '' }`}
                    placeholder={user ? "NO BILLING ADDRESS RECORDED (OPTIONAL)" : "COMPLETE ADDRESS (STREET, CITY, ZIP CODE) — OPTIONAL"}
                  />
                </div>

                {/* ALERT: DETEKSI TRIAL GANDA */}
                {machine.trialCheck === 'error' && <button type="button" role="alert" onClick={retry}>Could not verify trial history. Retry</button>}
              {trialConflicts.length > 0 && (
                  <div className="mb-4 p-4 bg-[var(--ink)] text-[var(--canvas)] border-2 border-white animate-pulse">
                    <p className="text-[10px] font-semibold underline mb-1 italic">DUPLICATE_TRIAL_DETECTED:</p>
                    <p className="text-[10px] leading-tight font-bold">
                      YOU HAVE ALREADY CLAIMED THE DEMO FOR: <span className="text-[var(--accent)] font-semibold">{trialConflicts.join(', ')}</span>. 
                      PLEASE REMOVE THEM FROM YOUR CART TO PROCEED.
                    </p>
                  </div>
                )}

                {/* CUSTOM CHECKBOX SUBSCRIBE */}
                <label className="flex items-center gap-3 cursor-pointer group select-none">
                  <div className="relative flex items-center">
                    <input 
                      type="checkbox" 
                      checked={subscribe}
                      onChange={() => setSubscribe(!subscribe)}
                      className="sr-only"
                    />
                    <div className="w-5 h-5 border border-[var(--rule)] bg-[var(--surface)] flex items-center justify-center">
                      {subscribe && <div className="w-3 h-3 bg-[var(--ink)]" />}
                    </div>
                  </div>
                  <span className="text-[10px] font-bold tracking-widest group-hover:underline">
                    SUBSCRIBE TO NEWSLETTER & NEW RELEASES
                  </span>
                </label>

                {/* CLAIM BUTTON FOR TRIAL */}
                {total <= 0 && name && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) && !blocked && trialConflicts.length === 0 && (
                  <button 
                    onClick={handleFreeTrial}
                    disabled={loading}
                    className="w-full mt-6 bg-[var(--ink)] text-[var(--canvas)] py-5 text-sm font-semibold tracking-[0.2em] hover:bg-[var(--surface)] hover:text-[var(--ink)] border border-[var(--rule)] transition-all disabled:opacity-50 animate-in slide-in-from-top-2"
                  >
                    {loading ? "PROCESSING..." : "CLAIM FREE DEMO ACCESS"}
                  </button>
                )}

                <p className="text-[9px] mt-4 opacity-60 italic leading-tight">
                  * DATA IS SECURE. YOUR ACCOUNT WILL BE UPDATED AUTOMATICALLY.<br/>
                </p>
              </div>
            )}

            {/* DELIVERY INFO BOX */}
            {!isPaid && (
              <div className="mb-10 p-6 md:p-8 border-2 border-[var(--rule)] bg-[var(--surface)] space-y-6">
                <div className="space-y-4">
                  <h4 className="text-sm md:text-base font-semibold tracking-[0.18em] uppercase">
                    Instant Delivery &amp; Library Access
                  </h4>
                  
                  <div className="space-y-3 text-xs md:text-sm font-medium leading-relaxed normal-case text-[var(--ink)]">
                    <p>
                      Your font files (OTF) and official commercial license certificate are unlocked for <strong className="font-semibold">immediate download</strong> right after payment, and stored permanently in your <strong className="underline decoration-orange-500 decoration-2 font-semibold">User Dashboard</strong> for 24/7 access.
                    </p>
                  </div>
                </div>

                <div className="pt-6 border-t-2 border-[var(--rule)] border-dashed space-y-4">
                  <h4 className="text-[10px] font-semibold tracking-widest opacity-50 uppercase">
                    Dashboard Login Details
                  </h4>
                  
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="border border-[var(--rule)] p-4 bg-[var(--surface-subtle)] flex justify-between items-center group">
                      <div className="min-w-0 pr-2">
                        <span className="text-[9px] font-semibold opacity-50 block mb-1 uppercase">Username</span>
                        <span className="text-xs md:text-sm font-bold break-all">{email || "YOUR EMAIL"}</span>
                      </div>
                      <button 
                        onClick={() => handleCopy(email, "USERNAME")}
                        className="p-2 hover:bg-[var(--accent)] hover:text-white transition-all border border-transparent hover:border-[var(--rule)] shrink-0"
                        title="Copy Username"
                      >
                        <Copy size={14} />
                      </button>
                    </div>
                    <div className="border border-[var(--rule)] p-4 bg-[var(--surface-subtle)] flex justify-between items-center group">
                      <div className="min-w-0 pr-2">
                        <span className="text-[9px] font-semibold opacity-50 block mb-1 uppercase">Order Access Key</span>
                        <span className="text-xs md:text-sm font-bold">{orderId}</span>
                      </div>
                      <button 
                        onClick={() => handleCopy(orderId, "ACCESS KEY")}
                        className="p-2 hover:bg-[var(--accent)] hover:text-white transition-all border border-transparent hover:border-[var(--rule)] shrink-0"
                        title="Copy Access Key"
                      >
                        <Copy size={14} />
                      </button>
                    </div>
                  </div>

                  <p className="text-[11px] font-medium leading-relaxed normal-case opacity-75">
                    For your <strong>First Purchase</strong>, this Order ID acts as your <strong>Initial Password</strong>. Returning buyers keep their existing password — you can update it anytime in Account Settings or use <strong>Forgot Password</strong> on the Sign In page.
                  </p>
                </div>
              </div>
            )}

            {/* INSTANT DOWNLOAD AFTER PAYMENT */}
            {isPaid && (
              <div className="mb-12 p-6 sm:p-8 border border-[var(--accent)]/45 bg-[var(--surface-subtle)] text-center space-y-6">
                <div className="space-y-1.5">
                  <span className="inline-block px-3 py-1 bg-[var(--accent)] !text-[var(--on-accent)] font-mono-tech text-[10px] font-semibold uppercase tracking-[0.22em]">
                    {purchasedItems.every(item => Number(item.price) === 0) ? 'Trial Ready' : 'Order Confirmed'}
                  </span>
                  <h4 className="text-2xl sm:text-3xl font-medium tracking-tight text-[var(--ink)] pt-1">
                    {purchasedItems.every(item => Number(item.price) === 0) ? 'Your Free Trial Is Ready' : 'Payment Successful'}
                  </h4>
                  <p className="font-mono-tech text-[11px] text-[var(--ink-secondary)] uppercase tracking-widest">
                    Access granted · {purchasedItems.length} font(s) added to your library
                  </p>
                </div>

                <div className="flex flex-col gap-3">
                  {purchasedItems.map((item) => (
                    <button 
                      key={item.cartId} 
                      onClick={() => handleSecureDownload(
                        Number(item.price) === 0 
                          ? (item.trialFileUrl || item.trial_file_url || item.name) 
                          : ((item.metadata?.is_single_style && item.metadata?.selected_style_file)
                              ? item.metadata.selected_style_file
                              : (item.font_files?.[0] || 'null')), 
                        Number(item.price) === 0 ? 'trial' : 'full'
                      )}
                      className="w-full bg-[var(--accent)] !text-[var(--on-accent)] hover:bg-[var(--accent-hover)] px-6 py-4 font-mono-tech text-xs sm:text-sm font-semibold uppercase tracking-[0.18em] transition-colors flex items-center justify-center gap-3 cursor-pointer"
                    >
                      Download {item.name}{Number(item.price) === 0 ? ' Trial' : ''} (.ZIP)
                    </button>
                  ))}

                  {/* ZERO-GAS TRIAL-TO-COMMERCIAL UPGRADE OFFER */}
                  {purchasedItems.length > 0 && purchasedItems.every(item => Number(item.price) === 0) && (
                    <div className="mt-4 p-6 border border-[var(--rule)] bg-[var(--surface)] text-left text-[var(--ink)] space-y-4">
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-[var(--rule)] pb-4">
                        <div>
                          <span className="inline-block bg-[var(--ink)] text-[var(--canvas)] px-2.5 py-0.5 font-mono-tech text-[9px] font-semibold tracking-widest uppercase">
                            Personal Trial Only
                          </span>
                          <h5 className="text-lg font-medium tracking-tight text-[var(--ink)] mt-2">
                            Ready for Commercial or Client Work? Save {TRIAL_UPGRADE_DISCOUNT}%
                          </h5>
                        </div>
                        <span className="font-mono-tech text-xs font-semibold px-3 py-1.5 bg-[var(--accent)] !text-[var(--on-accent)] w-fit">
                          CODE: {TRIAL_UPGRADE_CODE}
                        </span>
                      </div>
                      <p className="text-xs sm:text-sm leading-relaxed normal-case font-sans text-[var(--ink-secondary)]">
                        This trial build is strictly for personal testing and internal client mockups. You can re-download your trial anytime by logging into your <strong className="text-[var(--ink)]">User Dashboard</strong> (Username: <code className="font-mono-tech text-[var(--ink)]">{email || 'your email'}</code> · First-Time Password: <code className="font-mono-tech text-[var(--ink)]">{successfulOrderId || orderId}</code>; returning buyers use your existing password). When you are ready for commercial or client work, paid licenses always include active store savings — currently <strong className="text-[var(--ink)]">{activeStorePromo.discountPercent}% OFF</strong> with <code className="font-mono-tech text-[var(--ink)]">{activeStorePromo.code}</code> or <strong className="text-[var(--ink)]">{TRIAL_UPGRADE_DISCOUNT}% OFF</strong> with <code className="font-mono-tech text-[var(--ink)]">{TRIAL_UPGRADE_CODE}</code>.
                      </p>
                      <div className="flex flex-wrap gap-2.5 pt-1">
                        {purchasedItems.map((item) => (
                          <button
                            key={`upgrade-${item.cartId}`}
                            type="button"
                            onClick={() => {
                              setPendingPromoCode(TRIAL_UPGRADE_CODE);
                              navigate(`/font/${getFontSlug({ name: item.name, id: item.id })}`);
                            }}
                            className="bg-[var(--ink)] text-[var(--canvas)] px-5 py-2.5 font-mono-tech text-[11px] font-semibold uppercase tracking-widest border border-[var(--ink)] hover:bg-[var(--accent)] hover:border-[var(--accent)] hover:!text-[var(--on-accent)] transition-colors cursor-pointer"
                          >
                            Upgrade {item.name} ({TRIAL_UPGRADE_DISCOUNT}% OFF) →
                          </button>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* FONT CANVAS USER VAULT PERKS */}
                  {purchasedItems.some(item => Number(item.price) > 0) && (
                    <div className="mt-4 p-6 md:p-8 border border-[var(--rule)] bg-[var(--surface)] text-left text-[var(--ink)] space-y-4">
                      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 border-b border-[var(--rule)] pb-4">
                        <div>
                          <span className="bg-[var(--accent)] !text-[var(--on-accent)] px-2.5 py-0.5 font-mono-tech text-[9px] font-semibold tracking-widest uppercase">VIP Bonus</span>
                          <h5 className="text-xl font-medium tracking-tight text-[var(--ink)] mt-2">FontCanvas &amp; User Vault Access</h5>
                        </div>
                        <a 
                          href="https://canvas.subqi.com" 
                          target="_blank" 
                          rel="noopener noreferrer" 
                          className="bg-[var(--ink)] !text-[var(--canvas)] px-5 py-3 font-mono-tech text-xs font-semibold uppercase tracking-widest hover:bg-[var(--accent)] hover:!text-[var(--on-accent)] border border-[var(--rule)] transition-colors flex items-center justify-center gap-2 w-fit self-start md:self-auto"
                        >
                          Open FontCanvas ↗
                        </a>
                      </div>

                      <div className="bg-[var(--canvas)] p-4 border border-[var(--rule)] text-xs font-mono-tech space-y-1.5 text-[var(--ink)]">
                        <p><span className="text-[var(--ink-muted)]">PORTAL URL :</span> <a href="https://canvas.subqi.com" target="_blank" rel="noopener noreferrer" className="underline font-semibold !text-[var(--accent)]">https://canvas.subqi.com</a></p>
                        <p><span className="text-[var(--ink-muted)]">USERNAME   :</span> <span className="font-semibold text-[var(--ink)]">{email}</span></p>
                        <p><span className="text-[var(--ink-muted)]">ORDER ID   :</span> <span className="font-semibold text-[var(--ink)]">{successfulOrderId || orderId}</span> <span className="text-[var(--ink-muted)] text-[10px]">(Initial password for first-time buyers; returning buyers use your existing password)</span></p>
                      </div>

                      <div className="space-y-2 pt-1 text-xs font-sans text-[var(--ink-secondary)]">
                        <p className="font-mono-tech text-[11px] font-semibold uppercase tracking-wider text-[var(--ink)]">Vault Perks Included:</p>
                        <ul className="space-y-1.5 list-disc list-inside">
                          <li><strong className="text-[var(--ink)]">Auto-Unlocked Fonts:</strong> All fonts you purchased are automatically unlocked in Canvas.</li>
                          <li><strong className="text-[var(--ink)]">Free Extras &amp; Dingbats:</strong> Full free access to all font extras, ornaments &amp; exclusive dingbats catalog-wide.</li>
                          <li><strong className="text-[var(--ink)]">Full Pro Creator Suite:</strong> Unrestricted access to locked features (Export, Save, Import &amp; more).</li>
                        </ul>
                      </div>
                    </div>
                  )}

                  <Link 
                    to={`/user/auth${email ? `?email=${encodeURIComponent(email)}` : ''}`}
                    className="w-full mt-2 bg-[var(--canvas)] border border-[var(--rule)] !text-[var(--ink)] py-4 text-center font-mono-tech text-xs sm:text-sm font-semibold uppercase tracking-[0.2em] hover:border-[var(--accent)] hover:bg-[var(--accent)] hover:!text-[var(--on-accent)] transition-colors flex items-center justify-center gap-3 group"
                  >
                    Sign In to Access Full Library <Plus size={16} className="group-hover:rotate-90 transition-transform"/>
                  </Link>
                </div>
              </div>
            )}
            
            {/* Dual Payment Gateway Section */}
            <div className="w-full flex flex-col gap-10 print:hidden">
              <div className="w-full">
                {/* GLOBAL PAYMENT (PAYPAL) */}
                <div className={`flex flex-col gap-4 p-6 border-2 border-[var(--rule)] border-dashed bg-[var(--surface-subtle)] relative ${finalTotal <= 0 ? 'opacity-20 pointer-events-none hidden' : ''}`}>
                  <div className="absolute -top-3 left-4 bg-[var(--canvas)] px-2 text-[10px] font-semibold tracking-widest border border-[var(--rule)]">
                    PAYMENT GATEWAY (USD)
                  </div>
                  <span className="text-[10px] font-semibold tracking-widest text-[var(--ink)]/40 px-2">PAYPAL / CREDIT CARD</span>
                  
                  <div className={`relative z-0 transition-all w-full flex justify-center ${(loading || blocked || isApplyingCoupon || !name || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || trialConflicts.length > 0) ? 'opacity-20 pointer-events-none grayscale' : 'opacity-100'}`}>
                    <div className="w-full max-w-[750px]">
                      <PayPalButtons 
                        style={{ layout: "vertical", shape: "rect", label: "pay", height: 55 }}
                        onClick={async (data, actions) => {
                          return await validatePayment() ? actions.resolve() : actions.reject();
                        }}
                        createOrder={(data, actions) => {
                          return actions.order.create({
                            intent: "CAPTURE",
                            purchase_units: [{
                              amount: { 
                                currency_code: "USD",
                                value: finalTotal.toFixed(2) 
                              },
                              description: `Subqi Studio Font Purchase - Order ${orderId}`
                            }]
                          });
                        }}
                        onApprove={async (data, actions) => {
                          if (isPaid || settlement.busy()) return;
                          const op = captureOp.start();
                          if (!op) return;
                          try {
                            const details = await op.wait(Promise.resolve(actions.order?.capture()), 60000);
                            if (!op.current()) return;
                            if (details?.status === "COMPLETED" && details.id) {
                              const capture = details?.purchase_units?.[0]?.payments?.captures?.[0];
                              const breakdown = capture?.seller_receivable_breakdown;
                              if (!await handlePurchaseSuccess(orderId, breakdown, details.id, capture?.id)) return;
                              alert(`TRANSACTION SUCCESSFUL! WELCOME, ${details?.payer?.name?.given_name || 'BUYER'}.`);
                            } else {
                              alert('Payment could not be confirmed. Check your order before paying again.');
                            }
                          } catch (captureError) {
                            console.error("Capture Error:", captureError);
                            if (op.current()) alert("Could not confirm payment. Check your order before retrying.");
                          } finally { op.finish(); }
                        }}
                        onError={(err) => {
                          console.error("PayPal Gateway Error:", err);
                          alert("PAYPAL_GATEWAY_ERROR: COULD NOT INITIALIZE TRANSACTION. CHECK YOUR EMAIL FORMAT OR PAYMENT METHOD.");
                        }}
                      />
                    </div>
                  </div>
                </div>

                {/* BUTTON UNTUK DISKON 100% */}
                {!isPaid && total > 0 && finalTotal === 0 && (
                  <div className="w-full p-6 border-2 border-[var(--rule)] border-dashed bg-emerald-500/10 text-center animate-in zoom-in-95">
                    <h4 className="text-xl font-semibold text-green-600 mb-2 italic">100% DISCOUNT GRANTED</h4>
                    <p className="text-[10px] font-bold mb-4 text-[var(--ink)]/60 uppercase tracking-widest">
                      NO PAYMENT GATEWAY REQUIRED. PROCEED TO CLAIM YOUR ASSETS.
                    </p>
                    <button 
                      onClick={async () => {
                        if (await validatePayment()) await handlePurchaseSuccess(orderId);
                      }}
                      disabled={loading || blocked || isApplyingCoupon || !name || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || trialConflicts.length > 0}
                      className="w-full bg-[var(--ink)] text-[var(--canvas)] py-5 text-sm font-semibold tracking-[0.2em] hover:bg-green-600 transition-all disabled:opacity-50"
                    >
                      {loading ? "PROCESSING..." : "COMPLETE FREE PURCHASE"}
                    </button>
                  </div>
                )}
              </div>
            </div>

            {/* Lubang karcis bawah */}
            <div className="absolute bottom-0 left-0 w-full z-20 rotate-180 flex">
              <TicketEdges />
            </div>
          </div>
          
          <div className="mt-10 text-[10px] opacity-40 print:hidden font-bold tracking-widest uppercase">Subqi Studio — Official Order Receipt</div>
        </div>
      </div>
    </PayPalScriptProvider>
  );
};

export default Checkout;
