import { useOperation } from '../../lib/useOperation';
import { safeLocal } from '../../lib/safeStorage';
import { useEffect as useClaimEffect } from 'react';
import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { X, Download, ArrowRight, Loader2, Tag } from 'lucide-react';
import { supabase } from '../../lib/supabase';
import { getActiveStorePromo, TRIAL_UPGRADE_CODE, TRIAL_UPGRADE_DISCOUNT } from '../../utils/promoSchedule';
import { SlotRollText } from './SlotRollText';

interface TryFreeModalProps {
  font: any | null;
  onClose: () => void;
}

/**
 * 1-Field Email Gate for Free Personal Trial (0 GAS email sent).
 * After submitting email, immediately claims trial via /api/claim-trial and routes
 * straight to /checkout?trial_success=1 with instant ZIP download + dashboard login info
 * + commercial discount notice.
 */
export const TryFreeModal: React.FC<TryFreeModalProps> = ({ font, onClose }) => {
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [name, setName] = useState('');
  const [subscribe, setSubscribe] = useState(true);
  const [checkingMember, setCheckingMember] = useState(false);
  const [isLoggedInAccount, setIsLoggedInAccount] = useState(false);
  type Claim = { status: 'idle' | 'claiming' | 'downloading' | 'success' } | { status: 'error'; message: string; alreadyClaimed?: boolean };
  const [claim, setClaim] = useState<Claim>({ status: 'idle' });
  const loading = claim.status === 'claiming' || claim.status === 'downloading' || checkingMember;
  const error = claim.status === 'error' ? claim.message : null;
  const isAlreadyClaimedError = claim.status === 'error' && Boolean(claim.alreadyClaimed);
  const setError = (message: string, alreadyClaimed = false) => setClaim({ status: 'error', message, alreadyClaimed });
  const channel = useOperation();

  const executeTrialClaim = async (rawEmail: string, rawName: string, skipEmailValidation = false) => {
    if (!font || channel.busy() || claim.status === 'success') return;
    const cleanedEmail = rawEmail.trim().toLowerCase();
    const cleanedName = rawName.trim() || cleanedEmail.split('@')[0] || 'Designer';

    const op = channel.start();
    if (!op) return;
    setClaim({ status: 'claiming' });
    try {
      if (!skipEmailValidation) {
        const { validateLegitEmail } = await import('../../lib/emailValidator');
        const validation = await op.wait(validateLegitEmail(cleanedEmail));
        if (!validation.isValid) {
          throw new Error(validation.message || 'Please enter a valid email address.');
        }
      }

      const orderId = `SQ-${Math.floor(100000 + Math.random() * 900000)}`;
      const trialItem = {
        cartId: crypto.randomUUID(),
        id: font.id,
        fontId: font.name,
        name: font.name,
        price: 0,
        tier: 'DEMO',
        usages: ['PERSONAL USE'],
        font_files: font.font_files || [],
        trialFileUrl: font.trial_file_url || font.trialFileUrl || '',
        hasTrial: true,
      };

      const res = await op.wait(fetch('/api/claim-trial', {
        signal: op.signal,
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: cleanedEmail,
          name: cleanedName,
          address: '',
          type: 'trial',
          metadata: {
            order_id: orderId,
            cart_items: [trialItem],
            traffic_source: safeLocal.getItem('first_touch_source') || 'direct',
          },
        }),
      }), 30000);

      const result = await op.wait(res.json()) as { error?: string; transactionId?: string };
      let finalOrderId = result.transactionId || orderId;
      const { data: { session: activeSession } } = await op.wait(supabase.auth.getSession());

      if (!res.ok) {
        if (result.error === 'TRIAL_ALREADY_CLAIMED') {
          // If the user is already signed in, fetch their existing trial order ID and re-download immediately
          if (activeSession?.user?.id) {
            const { data: existingRows } = await op.wait(
              supabase
                .from('font_history')
                .select('transaction_id')
                .eq('user_id', activeSession.user.id)
                .eq('font_id', font.id)
                .eq('download_type', 'trial')
                .order('download_date', { ascending: false })
                .limit(1)
            );
            const existingTxId = existingRows?.[0]?.transaction_id;
            if (existingTxId) {
              finalOrderId = existingTxId;
            } else {
              setError('You have already claimed this trial. Open your User Dashboard to re-download it anytime.', true);
              return;
            }
          } else {
            setError('You have already claimed this trial with this email. Sign in to your User Dashboard to re-download it anytime.', true);
            return;
          }
        } else {
          throw new Error(result.error || 'Could not unlock trial download. Please try again.');
        }
      }

      if (subscribe) {
        void Promise.resolve(supabase
          .from('fontsubscribers')
          .upsert(
            { email: cleanedEmail, source: 'try_free_modal', status: 'active' },
            { onConflict: 'email' }
          )
          .select()).then(({ error }) => {
            if (error) console.warn('Trial subscription', error);
          }).catch(error => console.warn('Trial subscription', error));
      }

      // Langsung proses auto-download ZIP trial begitu claim valid (fallback button tetap tersedia di /checkout)
      if (op.current()) {
        setClaim({ status: 'downloading' });
        try {
          const targetFile = trialItem.trialFileUrl || trialItem.name;
          const dlUrl = `/api/download-zip?file=${encodeURIComponent(targetFile)}&order=${encodeURIComponent(finalOrderId)}&type=trial&email=${encodeURIComponent(cleanedEmail)}`;
          const dlHeaders: Record<string, string> = {};
          if (activeSession?.access_token) {
            dlHeaders['Authorization'] = `Bearer ${activeSession.access_token}`;
          }
          const dlRes = await op.wait(fetch(dlUrl, { signal: op.signal, headers: dlHeaders }), 30000);
          if (dlRes.ok) {
            const blob = await op.wait(dlRes.blob(), 60000);
            const urlBlob = window.URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = urlBlob;
            const cd = dlRes.headers.get('Content-Disposition');
            let downloadName = `SQ_${font.name.replace(/\s+/g, '_')}_Trial.zip`;
            if (cd && cd.includes('filename=')) {
              downloadName = cd.split('filename=')[1].split(';')[0].replace(/["']/g, '').trim();
            }
            a.download = downloadName;
            document.body.appendChild(a);
            a.click();
            a.remove();
            setTimeout(() => window.URL.revokeObjectURL(urlBlob), 4000);
          }
        } catch (dlErr) {
          console.warn('Auto trial download fallback to checkout button:', dlErr);
        }
      }

      if (!op.current()) return;
      setClaim({ status: 'success' });
      onClose();
      navigate('/checkout', {
        state: {
          trialSuccess: {
            orderId: finalOrderId,
            email: cleanedEmail,
            name: cleanedName,
            items: [trialItem],
          },
        },
      });
    } catch (err: any) {
      if (!op.current()) return;
      setError(err.message || 'Failed to unlock trial.');
    } finally {
      op.finish();
    }
  };

  useClaimEffect(() => {
    setClaim({ status: 'idle' });
    setIsLoggedInAccount(false);
    if (!font) return channel.cancel;

    let cancelled = false;
    (async () => {
      setCheckingMember(true);
      try {
        const { data: { user } } = await supabase.auth.getUser();
        if (cancelled || !user?.email) return;
        const userEmail = user.email.trim().toLowerCase();
        const userName = (user.user_metadata?.full_name || userEmail.split('@')[0] || 'Designer').trim();
        setIsLoggedInAccount(true);
        setEmail(userEmail);
        setName(userName);

        // Cek apakah user yang login sudah berstatus subscriber aktif
        const { data: subRow } = await supabase
          .from('fontsubscribers')
          .select('id, status')
          .eq('email', userEmail)
          .maybeSingle();

        if (!cancelled && subRow && subRow.status !== 'unsubscribed') {
          setCheckingMember(false);
          await executeTrialClaim(userEmail, userName, true);
          return;
        }
      } catch (_) {
      } finally {
        if (!cancelled) setCheckingMember(false);
      }
    })();

    return () => {
      cancelled = true;
      channel.cancel();
    };
  }, [font?.id, channel]);

  if (!font) return null;

  const activePromo = getActiveStorePromo();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!subscribe) {
      setError('Please check the subscription box to unlock your free personal trial.');
      return;
    }
    await executeTrialClaim(email, name, false);
  };

  return (
    <div
      className="fixed inset-0 z-[220] bg-black/75 backdrop-blur-sm flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-lg bg-[var(--surface)] text-[var(--ink)] border border-[var(--rule)] shadow-2xl p-6 sm:p-8 relative"
      >
        <button
          type="button"
          onClick={onClose}
          className="absolute top-5 right-5 w-8 h-8 border border-[var(--rule)] hover:border-[var(--ink)] flex items-center justify-center text-[var(--ink-muted)] hover:text-[var(--ink)] cursor-pointer"
          aria-label="Close modal"
        >
          <X size={16} />
        </button>

        <span className="font-mono-tech text-[10px] uppercase tracking-[0.22em] text-[var(--accent)] flex items-center gap-1.5 mb-2">
          <Download size={12} /> Free Personal Trial
        </span>

        <h3 className="text-2xl sm:text-3xl font-medium tracking-tight text-[var(--ink)]">
          Try <span className="font-serif-display italic text-[var(--accent)]">{font.name}</span> for Free
        </h3>

        <p className="text-sm text-[var(--ink-secondary)] leading-relaxed mt-2">
          Enter your email to download the trial ZIP for personal projects, portfolios, and client pitches. Your trial will also be saved in your User Dashboard for 24/7 re-download.
        </p>

        <form onSubmit={handleSubmit} className="mt-6 space-y-4">
          <div className="space-y-3">
            <input
              type="email"
              required
              autoFocus
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="Enter your email address *"
              className="w-full h-12 px-4 bg-[var(--canvas)] border border-[var(--rule)] focus:border-[var(--accent)] text-sm font-mono-tech text-[var(--ink)] placeholder:text-[var(--ink-muted)] outline-none"
            />
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value.replace(/(^|\s)([a-z])/g, (_, s, c) => s + c.toUpperCase()))}
              placeholder="Your name or studio (optional)"
              className="w-full h-11 px-4 bg-[var(--canvas)] border border-[var(--rule)] focus:border-[var(--accent)] text-sm font-mono-tech text-[var(--ink)] placeholder:text-[var(--ink-muted)] outline-none"
            />
          </div>

          <label className="flex items-start gap-3 cursor-pointer select-none text-xs text-[var(--ink-secondary)]">
            <input
              type="checkbox"
              required
              checked={subscribe}
              onChange={(e) => setSubscribe(e.target.checked)}
              className="mt-0.5 accent-[var(--accent)]"
            />
            <span>
              Subscribe to receive new typeface releases, updates, and private foundry discount codes{' '}
              <strong className="text-[var(--ink)]">(required for free trial)</strong>.
            </span>
          </label>

          {error && (
            <div className="p-3 border border-red-500/40 bg-red-500/10 text-red-400 text-xs font-mono-tech space-y-2.5">
              <p>{error}</p>
              {isAlreadyClaimedError && (
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    navigate(`/user/auth?email=${encodeURIComponent(email.trim().toLowerCase())}`);
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-[var(--accent)] text-[var(--on-accent)] text-[10px] font-semibold uppercase tracking-widest cursor-pointer hover:opacity-90"
                >
                  Sign In to User Vault <ArrowRight size={12} />
                </button>
              )}
            </div>
          )}

          <button
            type="submit"
            disabled={loading || !email.trim() || !subscribe}
            className="group w-full h-12 bg-[var(--accent)] text-[var(--on-accent)] hover:bg-[var(--accent-hover)] font-mono-tech text-xs font-semibold uppercase tracking-widest flex items-center justify-center gap-2 transition-colors disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
          >
            {loading ? (
              <>
                <Loader2 size={15} className="animate-spin" /> {claim.status === 'downloading' ? 'Downloading Trial ZIP...' : 'Preparing Trial...'}
              </>
            ) : (
              <>
                <SlotRollText text="Download Free Trial" />
                <ArrowRight size={14} />
              </>
            )}
          </button>
          {!isLoggedInAccount && (
            <div className="pt-1 text-center">
              <button
                type="button"
                onClick={() => {
                  onClose();
                  navigate('/user/auth');
                }}
                className="font-mono-tech text-[11px] text-[var(--ink-muted)] hover:text-[var(--accent)] transition-colors cursor-pointer"
              >
                Already subscribed? <span className="underline text-[var(--ink)]">Sign in for 1-click trial downloads</span>
              </button>
            </div>
          )}
        </form>

        <div className="mt-5 pt-4 border-t border-[var(--rule)] flex items-start gap-2.5 text-xs text-[var(--ink-muted)]">
          <Tag size={14} className="text-[var(--accent)] shrink-0 mt-0.5" />
          <p className="leading-relaxed">
            Need commercial rights later? Paid licenses always include active store savings (currently <strong className="text-[var(--ink)]">{activePromo.discountPercent}% OFF</strong> with <code className="font-mono-tech text-[var(--ink)]">{activePromo.code}</code> or <code className="font-mono-tech text-[var(--ink)]">{TRIAL_UPGRADE_CODE}</code> for {TRIAL_UPGRADE_DISCOUNT}% off).
          </p>
        </div>
      </div>
    </div>
  );
};

export default TryFreeModal;
