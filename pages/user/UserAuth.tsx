import { useOperation } from '../../lib/useOperation';
import React, { useState, useEffect, useReducer, useRef } from 'react';
import { supabase } from '../../lib/supabase';
import { useNavigate, useSearchParams } from 'react-router-dom';
import {
  userAuthReducer,
  initialUserAuthState,
  isAuthBusy
} from '../../lib/machines/userAuthMachine';

type AuthViewMode = 'login' | 'forgot' | 'reset';

const UserAuth = () => {
  const [mode, setMode] = useState<AuthViewMode>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [resetCode, setResetCode] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [resetBusy, setResetBusy] = useState(false);
  const [resetNotice, setResetNotice] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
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

  // Sync URL query params (?mode=reset&email=...&code=... or ?email=...&key=...)
  useEffect(() => {
    const preMode = searchParams.get('mode');
    const preEmail = searchParams.get('email');
    const preKey = searchParams.get('key');
    const preCode = searchParams.get('code');
    if (preEmail) setEmail(preEmail);
    if (preKey) setPassword(preKey);
    if (preCode) setResetCode(preCode.toUpperCase());
    if (preMode === 'reset' || preCode) {
      setMode('reset');
    } else if (preMode === 'forgot') {
      setMode('forgot');
    }
  }, [searchParams]);

  const handleLoginSuccess = async (userId: string, op: ReturnType<typeof auth.start>) => {
    const redirectTarget = searchParams.get('redirect') || '/user/dashboard';
    const { data: adminRecord, error: adminErr } = op
      ? await op.wait(
          supabase
            .from('fontadmin')
            .select('id')
            .eq('id', userId)
            .abortSignal(op.signal)
            .maybeSingle()
        )
      : await supabase.from('fontadmin').select('id').eq('id', userId).maybeSingle();

    if (adminErr) {
      console.warn('[UserAuth] Role lookup warning:', adminErr.message);
    }

    if (!mountedRef.current || (op && op.signal.aborted)) return;
    dispatch({ type: 'AUTH_SUCCESS' });

    if (adminRecord) {
      navigate('/backstage');
    } else {
      navigate(redirectTarget);
    }
  };

  const handleAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    if (busy) return;

    const op = auth.start();
    if (!op) return;

    dispatch({ type: 'SUBMIT' });
    setResetNotice(null);

    const cleanEmail = email.toLowerCase().trim();
    const cleanPassword = password.trim();

    try {
      const { error: signInError, data: signInData } = await op.wait(
        supabase.auth.signInWithPassword({
          email: cleanEmail,
          password: cleanPassword
        })
      );

      if (!mountedRef.current || op.signal.aborted) return;

      if (!signInError && signInData.session) {
        await handleLoginSuccess(signInData.session.user.id, op);
        return;
      }

      if (signInError && mountedRef.current && op.current()) {
        dispatch({
          type: 'AUTH_FAILURE',
          code: 'INVALID_CREDENTIALS',
          message:
            'Invalid email or password. Returning buyers keep their existing password (or first Order ID) — use Forgot Password below to reset via email.'
        });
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
    } finally {
      op.finish();
    }
  };

  const handleRequestReset = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanEmail = email.toLowerCase().trim();
    if (!cleanEmail || !cleanEmail.includes('@')) {
      setResetNotice({ type: 'error', text: 'Please enter your buyer email address.' });
      return;
    }

    setResetBusy(true);
    setResetNotice(null);
    try {
      const res = await fetch('/api/auth/request-reset', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: cleanEmail })
      });
      const data = (await res.json()) as { success?: boolean; message?: string };
      if (!mountedRef.current) return;

      if (!res.ok) {
        setResetNotice({
          type: 'error',
          text: data?.message || 'Unable to send reset code right now. Please email subqistudio@gmail.com.'
        });
      } else {
        setResetNotice({
          type: 'success',
          text: data?.message || `Reset code sent to ${cleanEmail}. Enter it below with your new password.`
        });
        setMode('reset');
      }
    } catch (err: any) {
      if (mountedRef.current) {
        setResetNotice({
          type: 'error',
          text: err?.message || 'Network error. Please try again or email subqistudio@gmail.com.'
        });
      }
    } finally {
      if (mountedRef.current) setResetBusy(false);
    }
  };

  const handleConfirmReset = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanEmail = email.toLowerCase().trim();
    const cleanCode = resetCode.toUpperCase().trim();
    const cleanNewPass = newPassword.trim();

    if (!cleanEmail || !cleanCode || cleanNewPass.length < 6) {
      setResetNotice({
        type: 'error',
        text: 'Please enter your email, the one-time reset code, and a new password (min. 6 characters).'
      });
      return;
    }

    setResetBusy(true);
    setResetNotice(null);
    try {
      const res = await fetch('/api/auth/confirm-reset', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: cleanEmail,
          code: cleanCode,
          newPassword: cleanNewPass
        })
      });
      const data = (await res.json()) as { success?: boolean; message?: string };
      if (!mountedRef.current) return;

      if (!res.ok || !data?.success) {
        setResetNotice({
          type: 'error',
          text: data?.message || 'Invalid or expired reset code.'
        });
        return;
      }

      // Auto sign-in with the freshly updated password
      const { data: signInData, error: signInErr } = await supabase.auth.signInWithPassword({
        email: cleanEmail,
        password: cleanNewPass
      });

      if (!mountedRef.current) return;
      if (!signInErr && signInData?.session) {
        await handleLoginSuccess(signInData.session.user.id, undefined);
      } else {
        setPassword(cleanNewPass);
        setMode('login');
        setResetNotice({
          type: 'success',
          text: 'Password updated! You can now sign in with your new password.'
        });
      }
    } catch (err: any) {
      if (mountedRef.current) {
        setResetNotice({
          type: 'error',
          text: err?.message || 'Could not reset password. Please try again.'
        });
      }
    } finally {
      if (mountedRef.current) setResetBusy(false);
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
              {mode === 'login' ? (
                <>Buyer <span className="font-serif-display italic font-normal text-[var(--accent)]">Sign In</span></>
              ) : (
                <>Reset <span className="font-serif-display italic font-normal text-[var(--accent)]">Password</span></>
              )}
            </h2>
          </div>
          <span className="font-mono-tech text-[10px] uppercase tracking-wider text-[var(--ink-muted)]">
            Vault Access
          </span>
        </div>

        {mode === 'login' && (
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
              <div className="flex items-center justify-between mb-1.5">
                <label className="font-mono-tech text-[10px] uppercase tracking-wider text-[var(--ink-muted)]">
                  Password (or First Order ID)
                </label>
                <button
                  type="button"
                  onClick={() => {
                    setResetNotice(null);
                    setMode('forgot');
                  }}
                  className="font-mono-tech text-[10px] uppercase tracking-wider text-[var(--accent)] hover:underline cursor-pointer"
                >
                  Forgot Password?
                </button>
              </div>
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

            {resetNotice && (
              <div
                role="status"
                className={`border p-3 text-xs font-medium leading-relaxed ${
                  resetNotice.type === 'success'
                    ? 'border-[var(--accent)]/40 bg-[var(--accent-tint)] text-[var(--ink)]'
                    : 'border-red-500/40 bg-red-500/10 text-red-400'
                }`}
              >
                {resetNotice.text}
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
          </form>
        )}

        {mode === 'forgot' && (
          <form onSubmit={handleRequestReset} className="space-y-5 text-sm">
            <p className="text-xs text-[var(--ink-secondary)] leading-relaxed">
              Enter your buyer email and we will send a one-time recovery code (up to 2 requests per day).
            </p>
            <div>
              <label className="block mb-1.5 font-mono-tech text-[10px] uppercase tracking-wider text-[var(--ink-muted)]">
                Buyer Email Address
              </label>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full h-11 px-3.5 border border-[var(--rule)] bg-[var(--canvas)] text-[var(--ink)] placeholder:text-[var(--ink-muted)] text-sm focus:outline-none focus:border-[var(--accent)] transition-colors"
                placeholder="you@studio.com"
                required
              />
            </div>

            {resetNotice && (
              <div
                role="status"
                className={`border p-3 text-xs font-medium leading-relaxed ${
                  resetNotice.type === 'success'
                    ? 'border-[var(--accent)]/40 bg-[var(--accent-tint)] text-[var(--ink)]'
                    : 'border-red-500/40 bg-red-500/10 text-red-400'
                }`}
              >
                {resetNotice.text}
              </div>
            )}

            <button
              disabled={resetBusy}
              className="w-full h-12 bg-[var(--accent)] text-[var(--on-accent)] hover:bg-[var(--accent-hover)] font-mono-tech text-xs font-medium uppercase tracking-wider transition-colors disabled:opacity-60 cursor-pointer"
            >
              {resetBusy ? 'Sending Reset Code...' : 'Send Reset Code to Email'}
            </button>

            <div className="flex items-center justify-between pt-1">
              <button
                type="button"
                onClick={() => {
                  setResetNotice(null);
                  setMode('login');
                }}
                className="font-mono-tech text-[10px] uppercase tracking-wider text-[var(--ink-muted)] hover:text-[var(--ink)] cursor-pointer"
              >
                ← Back to Sign In
              </button>
              <button
                type="button"
                onClick={() => {
                  setResetNotice(null);
                  setMode('reset');
                }}
                className="font-mono-tech text-[10px] uppercase tracking-wider text-[var(--accent)] hover:underline cursor-pointer"
              >
                Already have a code?
              </button>
            </div>
          </form>
        )}

        {mode === 'reset' && (
          <form onSubmit={handleConfirmReset} className="space-y-4 text-sm">
            <div>
              <label className="block mb-1.5 font-mono-tech text-[10px] uppercase tracking-wider text-[var(--ink-muted)]">
                Buyer Email Address
              </label>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full h-11 px-3.5 border border-[var(--rule)] bg-[var(--canvas)] text-[var(--ink)] placeholder:text-[var(--ink-muted)] text-sm focus:outline-none focus:border-[var(--accent)] transition-colors"
                placeholder="you@studio.com"
                required
              />
            </div>

            <div>
              <label className="block mb-1.5 font-mono-tech text-[10px] uppercase tracking-wider text-[var(--ink-muted)]">
                One-Time Reset Code
              </label>
              <input
                type="text"
                value={resetCode}
                onChange={(e) => setResetCode(e.target.value.toUpperCase())}
                className="w-full h-11 px-3.5 border border-[var(--rule)] bg-[var(--canvas)] text-[var(--ink)] placeholder:text-[var(--ink-muted)] font-mono text-sm uppercase tracking-wider focus:outline-none focus:border-[var(--accent)] transition-colors"
                placeholder="SQ-XXXX-XXXX"
                required
              />
            </div>

            <div>
              <label className="block mb-1.5 font-mono-tech text-[10px] uppercase tracking-wider text-[var(--ink-muted)]">
                New Password (min. 6 chars)
              </label>
              <input
                type="password"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                className="w-full h-11 px-3.5 border border-[var(--rule)] bg-[var(--canvas)] text-[var(--ink)] placeholder:text-[var(--ink-muted)] text-sm focus:outline-none focus:border-[var(--accent)] transition-colors"
                placeholder="Enter new password"
                minLength={6}
                required
              />
            </div>

            {resetNotice && (
              <div
                role="status"
                className={`border p-3 text-xs font-medium leading-relaxed ${
                  resetNotice.type === 'success'
                    ? 'border-[var(--accent)]/40 bg-[var(--accent-tint)] text-[var(--ink)]'
                    : 'border-red-500/40 bg-red-500/10 text-red-400'
                }`}
              >
                {resetNotice.text}
              </div>
            )}

            <button
              disabled={resetBusy}
              className="w-full h-12 bg-[var(--accent)] text-[var(--on-accent)] hover:bg-[var(--accent-hover)] font-mono-tech text-xs font-medium uppercase tracking-wider transition-colors disabled:opacity-60 cursor-pointer"
            >
              {resetBusy ? 'Updating Password...' : 'Set New Password & Sign In'}
            </button>

            <div className="flex items-center justify-between pt-1">
              <button
                type="button"
                onClick={() => {
                  setResetNotice(null);
                  setMode('login');
                }}
                className="font-mono-tech text-[10px] uppercase tracking-wider text-[var(--ink-muted)] hover:text-[var(--ink)] cursor-pointer"
              >
                ← Back to Sign In
              </button>
              <button
                type="button"
                onClick={() => {
                  setResetNotice(null);
                  setMode('forgot');
                }}
                className="font-mono-tech text-[10px] uppercase tracking-wider text-[var(--accent)] hover:underline cursor-pointer"
              >
                Request New Code
              </button>
            </div>
          </form>
        )}

        <div className="mt-7 pt-6 border-t border-[var(--rule)] flex flex-col items-center gap-2">
          <p className="font-mono-tech text-[10px] text-[var(--ink-muted)] uppercase tracking-wider text-center">
            Still having trouble? Contact{' '}
            <a href="mailto:subqistudio@gmail.com" className="text-[var(--accent)] hover:underline">
              subqistudio@gmail.com
            </a>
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
