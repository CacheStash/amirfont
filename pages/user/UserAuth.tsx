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
    <div className="max-w-md mx-auto my-20 p-8 border-2 border-black bg-white font-mono">
      <div className="flex justify-between items-baseline mb-6 border-b-2 border-black pb-2">
        <h2 className="text-3xl font-black uppercase tracking-tight">
          Buyer Login
        </h2>
        <span className="text-[10px] font-bold opacity-30">EXISTING_BUYER</span>
      </div>

      <form onSubmit={handleAuth} className="space-y-4 text-sm">
        <div>
          <label className="block mb-1 font-black text-[10px] uppercase tracking-wider text-gray-500">Email Address</label>
          <input 
            type="email" 
            value={email} 
            onChange={e => {
              setEmail(e.target.value);
              if (authState.status === 'error') dispatch({ type: 'CLEAR_ERROR' });
            }} 
            className="w-full border border-black p-3 outline-none font-bold focus:bg-yellow-50 transition-colors uppercase text-xs" 
            placeholder="YOUR@EMAIL.COM"
            required 
          />
        </div>
        <div>
          <label className="block mb-1 font-black text-[10px] uppercase tracking-wider text-gray-500">Password</label>
          <input 
            type="password" 
            value={password} 
            onChange={e => {
              setPassword(e.target.value);
              if (authState.status === 'error') dispatch({ type: 'CLEAR_ERROR' });
            }} 
            className="w-full border border-black p-3 outline-none font-bold focus:bg-yellow-50 transition-colors text-xs" 
            required 
          />
        </div>

        {authState.status === 'error' && (
          <div role="alert" className="border-2 border-red-600 bg-red-50 p-3 text-xs font-bold text-red-700">
            {authState.message}
          </div>
        )}

        <button 
          disabled={busy} 
          className="w-full bg-black text-white p-4 font-black uppercase hover:bg-gray-800 transition-all disabled:opacity-60"
        >
          {busy
            ? authState.status === 'recovering'
              ? 'Verifying Order Key...'
              : authState.status === 'redirecting'
              ? 'Opening Vault...'
              : 'Processing...'
            : 'Access My Fonts'}
        </button>
      </form>

      {/* FOOTER NOTICE - MENGARAHKAN USER BARU KE SHOP */}
      <div className="mt-6 pt-6 border-t border-black border-dashed flex flex-col items-center gap-2">
        <p className="text-[10px] font-bold text-gray-400 uppercase text-center">
          New buyer? Your account is created automatically during checkout.
        </p>
        <button 
          onClick={() => navigate('/fonts')}
          className="text-xs font-black uppercase underline hover:text-red-600 transition-colors"
        >
          Go to Font Collection
        </button>
      </div>
    </div>
  );
};

export default UserAuth;