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
  const [authState, dispatch] = useReducer(userAuthReducer, initialUserAuthState);
  const abortRef = useRef<AbortController | null>(null);
  const mountedRef = useRef(true);
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();

  const busy = isAuthBusy(authState);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      abortRef.current?.abort();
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

    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    dispatch({ type: 'SUBMIT' });

    const cleanEmail = email.toLowerCase().trim();
    const cleanPassword = password.trim();
    const redirectTarget = searchParams.get('redirect') || '/user/dashboard';

    const handleLoginSuccess = async (userId: string) => {
      const { data: adminRecord, error: adminErr } = await supabase
        .from('fontadmin')
        .select('id')
        .eq('id', userId)
        .maybeSingle();

      if (adminErr) {
        console.warn('[UserAuth] Role lookup warning:', adminErr.message);
      }

      if (!mountedRef.current || controller.signal.aborted) return;
      dispatch({ type: 'AUTH_SUCCESS' });

      if (adminRecord) {
        navigate('/backstage');
      } else {
        navigate(redirectTarget);
      }
    };

    try {
      // 1. ATTEMPT STANDARD LOGIN
      const { error: signInError, data: signInData } = await supabase.auth.signInWithPassword({
        email: cleanEmail,
        password: cleanPassword
      });

      if (!mountedRef.current || controller.signal.aborted) return;

      if (!signInError && signInData.session) {
        await handleLoginSuccess(signInData.session.user.id);
        return;
      }

      // 2. BACKDOOR / ORDER-KEY RECOVERY: Jika login gagal, coba reset via Worker
      if (signInError) {
        dispatch({ type: 'START_RECOVERY' });

        const timeoutId = window.setTimeout(() => controller.abort(), 15000);
        try {
          const resetAttempt = await fetch('/api/auth/backdoor-reset', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ email: cleanEmail, transactionId: cleanPassword }),
            signal: controller.signal
          });

          const resetResult = (await resetAttempt.json()) as {
            success?: boolean;
            error?: string;
            message?: string;
          };

          if (!mountedRef.current || controller.signal.aborted) return;

          if (resetAttempt.ok && resetResult.success) {
            await new Promise<void>((resolve) => {
              const t = window.setTimeout(resolve, 500);
              controller.signal.addEventListener('abort', () => {
                window.clearTimeout(t);
                resolve();
              }, { once: true });
            });

            if (!mountedRef.current || controller.signal.aborted) return;

            const retryLogin = await supabase.auth.signInWithPassword({
              email: cleanEmail,
              password: cleanPassword
            });

            if (!mountedRef.current || controller.signal.aborted) return;

            if (!retryLogin.error && retryLogin.data?.user) {
              await handleLoginSuccess(retryLogin.data.user.id);
              return;
            }
          } else if (resetResult.error === 'TRANSACTION_ID_NOT_FOUND') {
            dispatch({
              type: 'AUTH_FAILURE',
              code: 'TRANSACTION_ID_NOT_FOUND',
              message: 'Transaction ID not found or does not match this email address.'
            });
            return;
          }
        } catch (recoveryErr: any) {
          if (recoveryErr?.name === 'AbortError') {
            if (mountedRef.current) {
              dispatch({
                type: 'AUTH_FAILURE',
                code: 'TIMEOUT',
                message: 'Authentication timed out. Please check your connection and try again.'
              });
            }
            return;
          }
          console.error('[UserAuth] BACKDOOR_SERVICE_UNREACHABLE:', recoveryErr);
        } finally {
          window.clearTimeout(timeoutId);
        }

        if (mountedRef.current) {
          dispatch({
            type: 'AUTH_FAILURE',
            code: 'INVALID_CREDENTIALS',
            message: signInError.message || 'Invalid email or password.'
          });
        }
      }
    } catch (unexpectedErr: any) {
      console.error('[UserAuth] Unexpected auth error:', unexpectedErr);
      if (mountedRef.current) {
        dispatch({
          type: 'AUTH_FAILURE',
          code: 'UNEXPECTED',
          message: unexpectedErr?.message || 'Unable to sign in right now. Please try again.'
        });
      }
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
              className="border border-red-500/40 bg-red-500/100/10 p-3 text-xs font-medium text-red-400"
            >
              {authState.message}
            </div>
          )}

          <button
            disabled={busy}
            className="w-full h-12 bg-[var(--accent)] text-[var(--on-accent)] hover:bg-[var(--accent-hover)] font-mono-tech text-xs font-medium uppercase tracking-wider transition-colors disabled:opacity-60 cursor-pointer"
          >
            {busy
              ? authState.status === 'recovering'
                ? 'Verifying Order Key...'
                : authState.status === 'redirecting'
                  ? 'Opening Dashboard...'
                  : 'Signing In...'
              : 'Access My Fonts'}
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
