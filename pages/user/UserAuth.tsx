import { useOperation } from '../../lib/useOperation';
import React, { useState, useEffect, useReducer, useRef } from 'react';
import { supabase } from '../../lib/supabase';
import { useNavigate, useSearchParams } from 'react-router-dom';
import {
  userAuthReducer,
  initialUserAuthState,
  isAuthBusy
} from '../../lib/machines/userAuthMachine';

const UserAuth = () => {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [magicLinkBusy, setMagicLinkBusy] = useState(false);
  const [magicLinkMsg, setMagicLinkMsg] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [authState, dispatch] = useReducer(userAuthReducer, initialUserAuthState);
  const auth = useOperation();
  const mountedRef = useRef(true);
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();

  const busy = isAuthBusy(authState);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  // Sinkronisasi data dari URL ke dalam form
  useEffect(() => {
    const preEmail = searchParams.get('email');
    const preKey = searchParams.get('key');
    if (preEmail) setEmail(preEmail);
    if (preKey) setPassword(preKey);
  }, [searchParams]);

  const handleAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    if (busy) return;

    const op = auth.start();
    if (!op) return;

    dispatch({ type: 'SUBMIT' });

    const cleanEmail = email.toLowerCase().trim();
    const cleanPassword = password.trim();
    const redirectTarget = searchParams.get('redirect') || '/user/dashboard';

    const handleLoginSuccess = async (userId: string) => {
      const { data: adminRecord, error: adminErr } = await op.wait(supabase
        .from('fontadmin')
        .select('id')
        .eq('id', userId)
        .abortSignal(op.signal).maybeSingle());

      if (adminErr) {
        console.warn('[UserAuth] Role lookup warning:', adminErr.message);
      }

      if (!mountedRef.current || op.signal.aborted) return;
      dispatch({ type: 'AUTH_SUCCESS' });

      if (adminRecord) {
        navigate('/backstage');
      } else {
        navigate(redirectTarget);
      }
    };

    try {
      // 1. ATTEMPT STANDARD LOGIN
      const { error: signInError, data: signInData } = await op.wait(supabase.auth.signInWithPassword({
        email: cleanEmail,
        password: cleanPassword
      }));

      if (!mountedRef.current || op.signal.aborted) return;

      if (!signInError && signInData.session) {
        await handleLoginSuccess(signInData.session.user.id);
        return;
      }

      if (signInError) {
        if (mountedRef.current && op.current()) {
          dispatch({
            type: 'AUTH_FAILURE',
            code: 'INVALID_CREDENTIALS',
            message: 'Invalid email or password. Returning buyers keep their original password (or first Order Key) — use the one-time email link below if you forgot it.'
          });
        }
      }
    } catch (unexpectedErr: any) {
      console.error('[UserAuth] Unexpected auth error:', unexpectedErr);
      if (mountedRef.current && op.current()) {
        dispatch({
          type: 'AUTH_FAILURE',
          code: op.signal.aborted ? 'TIMEOUT' : 'UNEXPECTED',
          message: unexpectedErr?.message || 'Unable to sign in right now. Please try again.'
        });
      }
    } finally { op.finish(); }
  };

  const handleMagicLink = async () => {
    const cleanEmail = email.toLowerCase().trim();
    if (!cleanEmail || !cleanEmail.includes('@')) {
      setMagicLinkMsg({ type: 'error', text: 'Enter your email address above first.' });
      return;
    }
    setMagicLinkBusy(true);
    setMagicLinkMsg(null);
    try {
      const redirectTarget = searchParams.get('redirect') || '/user/dashboard';
      const { error } = await supabase.auth.signInWithOtp({
        email: cleanEmail,
        options: {
          shouldCreateUser: false,
          emailRedirectTo: `${window.location.origin}${redirectTarget}`
        }
      });
      if (error) {
        setMagicLinkMsg({
          type: 'error',
          text: error.message.toLowerCase().includes('signups not allowed')
            ? 'No buyer account found for this email yet.'
            : error.message
        });
      } else {
        setMagicLinkMsg({
          type: 'success',
          text: `One-time sign-in link sent to ${cleanEmail}. Check your inbox (and spam folder).`
        });
      }
    } catch (err: any) {
      setMagicLinkMsg({ type: 'error', text: err?.message || 'Could not send login link. Please try again.' });
    } finally {
      if (mountedRef.current) setMagicLinkBusy(false);
    }
  };

  return (
    <div className="min-h-[75vh] flex items-center justify-center px-5 py-16 relative z-10">
      <div className="w-full max-w-md border border-[var(--rule)] bg-[var(--surface-opaque)] backdrop-blur-md p-8 sm:p-10 shadow-2xl">
        <div className="flex justify-between items-baseline mb-7 border-b border-[var(--rule)] pb-4">
          <div>
            <span className="font-mono-tech text-[10px] uppercase tracking-widest text-[var(--accent)] block mb-1.5">
              Subqi Studio Account
            </span>
            <h2 className="text-3xl font-medium tracking-[-0.03em] text-[var(--ink)]">
              Buyer <span className="font-serif-display italic font-normal text-[var(--accent)]">Sign In</span>
            </h2>
          </div>
          <span className="font-mono-tech text-[10px] uppercase tracking-wider text-[var(--ink-muted)]">
            Vault Access
          </span>
        </div>

        <form onSubmit={handleAuth} className="space-y-5 text-sm">
          <div>
            <label className="block mb-1.5 font-mono-tech text-[10px] uppercase tracking-wider text-[var(--ink-muted)]">
              Email Address
            </label>
            <input
              type="email"
              value={email}
              onChange={(e) => {
                setEmail(e.target.value);
                if (authState.status === 'error') dispatch({ type: 'CLEAR_ERROR' });
              }}
              className="w-full h-11 px-3.5 border border-[var(--rule)] bg-[var(--canvas)] text-[var(--ink)] placeholder:text-[var(--ink-muted)] text-sm focus:outline-none focus:border-[var(--accent)] transition-colors"
              placeholder="you@studio.com"
              required
            />
          </div>
          <div>
            <label className="block mb-1.5 font-mono-tech text-[10px] uppercase tracking-wider text-[var(--ink-muted)]">
              Password or Order Key
            </label>
            <input
              type="password"
              value={password}
              onChange={(e) => {
                setPassword(e.target.value);
                if (authState.status === 'error') dispatch({ type: 'CLEAR_ERROR' });
              }}
              className="w-full h-11 px-3.5 border border-[var(--rule)] bg-[var(--canvas)] text-[var(--ink)] placeholder:text-[var(--ink-muted)] text-sm focus:outline-none focus:border-[var(--accent)] transition-colors"
              placeholder="••••••••"
              required
            />
          </div>

          {authState.status === 'error' && (
            <div
              role="alert"
              className="border border-red-500/40 bg-red-500/10 p-3 text-xs font-medium text-red-400 leading-relaxed"
            >
              {authState.message}
            </div>
          )}

          {magicLinkMsg && (
            <div
              role="status"
              className={`border p-3 text-xs font-medium leading-relaxed ${
                magicLinkMsg.type === 'success'
                  ? 'border-[var(--accent)]/40 bg-[var(--accent-tint)] text-[var(--ink)]'
                  : 'border-red-500/40 bg-red-500/10 text-red-400'
              }`}
            >
              {magicLinkMsg.text}
            </div>
          )}

          <button
            disabled={busy}
            className="w-full h-12 bg-[var(--accent)] text-[var(--on-accent)] hover:bg-[var(--accent-hover)] font-mono-tech text-xs font-medium uppercase tracking-wider transition-colors disabled:opacity-60 cursor-pointer"
          >
            {busy
              ? authState.status === 'redirecting'
                ? 'Opening Dashboard...'
                : 'Signing In...'
              : 'Access My Fonts'}
          </button>

          <button
            type="button"
            disabled={magicLinkBusy || busy}
            onClick={handleMagicLink}
            className="w-full h-10 border border-[var(--rule)] bg-transparent text-[var(--ink-secondary)] hover:border-[var(--accent)] hover:text-[var(--accent)] font-mono-tech text-[11px] uppercase tracking-wider transition-colors disabled:opacity-50 cursor-pointer"
          >
            {magicLinkBusy ? 'Sending Login Link...' : 'Forgot Password? Email One-Time Login Link'}
          </button>
        </form>

        <div className="mt-7 pt-6 border-t border-[var(--rule)] flex flex-col items-center gap-2.5">
          <p className="font-mono-tech text-[10px] text-[var(--ink-muted)] uppercase tracking-wider text-center">
            New buyer? Your account is created automatically at checkout.
          </p>
          <button
            type="button"
            onClick={() => navigate('/fonts')}
            className="font-mono-tech text-xs text-[var(--accent)] hover:underline transition-colors cursor-pointer"
          >
            Browse Font Catalog →
          </button>
        </div>
      </div>
    </div>
  );
};

export default UserAuth;
