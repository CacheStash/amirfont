import { useOperation } from '../../lib/useOperation';
/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useReducer, useRef } from 'react';
import { supabase } from '../../lib/supabase';
import { 
  ShieldCheck, 
  Key, 
  Copy, 
  RefreshCcw, 
  ShoppingBag, 
  UserCheck, 
  Mail, 
  MapPin, 
  AlertCircle, 
  CheckCircle,
  FileText
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { CountryCombobox } from '../../components/CountryCombobox';
import { COUNTRIES, PROVINCES_BY_COUNTRY, findCountryByName, getCitiesForState, detectClientLocation } from '../../utils/affiliateGeo';
import { validateLegitEmail } from '../../lib/emailValidator';
import {
  accountSettingsReducer,
  initialAccountSettingsState
} from '../../lib/machines/accountSettingsMachine';

const AccountSettings = () => {
  const load = useOperation();
  const profile = useOperation();
  const passwordOp = useOperation();
  const [machine, dispatch] = useReducer(accountSettingsReducer, initialAccountSettingsState);
  const mountedRef = useRef(true);

  const profileLoading =
    machine.profilePhase.status === 'validating_email' ||
    machine.profilePhase.status === 'saving';
  const profileSuccess =
    machine.profilePhase.status === 'success' ? machine.profilePhase.message : '';
  const profileError =
    machine.profilePhase.status === 'error' ? machine.profilePhase.message : '';

  const passwordLoading = machine.passwordPhase.status === 'saving';
  const passwordSuccess =
    machine.passwordPhase.status === 'success' ? machine.passwordPhase.message : '';
  const passwordError =
    machine.passwordPhase.status === 'error' ? machine.passwordPhase.message : '';

  // Password State
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');

  // Transaction Keys State
  const [checkoutCodes, setCheckoutCodes] = useState<string[]>([]);
  const [selectedCode, setSelectedCode] = useState('');

  // Profile Details State (Defaulted to US)
  const [currentUser, setCurrentUser] = useState<any>(null);
  const [userEmail, setUserEmail] = useState('');
  const [editEmail, setEditEmail] = useState('');
  const [fullName, setFullName] = useState('');
  const [country, setCountry] = useState('United States');
  const [stateProvince, setStateProvince] = useState('California');
  const [city, setCity] = useState('');
  const [postalCode, setPostalCode] = useState('');
  const [streetAddress, setStreetAddress] = useState('');
  const [isAffiliate, setIsAffiliate] = useState(false);

  useEffect(() => {
    mountedRef.current = true;
    let cancelled = false;
    const op = load.start(true)!;

    const loadUserData = async () => {
      dispatch({ type: 'LOAD_START' });
      try {
        const { data: { user }, error: authErr } = await op.wait(supabase.auth.getUser());
        if (authErr) throw authErr;
        if (cancelled || !user) {
          if (!cancelled) dispatch({ type: 'LOAD_SUCCESS' });
          return;
        }
        setCurrentUser(user);
        const emailVal = user.email || '';
        setUserEmail(emailVal);
        setEditEmail(emailVal);

        const [buyerRes, affRes, historyRes] = await op.wait(Promise.all([
          supabase.from('fontbuyer').select('full_name, address, email').eq('id', user.id).maybeSingle(),
          supabase.from('affiliates').select('*').eq('user_id', user.id).maybeSingle(),
          supabase.from('font_history').select('transaction_id').eq('user_id', user.id).order('download_date', { ascending: false })
        ]));
        for (const response of [buyerRes, affRes, historyRes]) {
          if (response.error) throw response.error;
        }

        if (cancelled) return;

        const buyer = buyerRes.data;
        const resolvedFullName = buyer?.full_name || user.user_metadata?.full_name || user.user_metadata?.name || '';
        if (resolvedFullName) {
          setFullName(resolvedFullName);
        }

        if (buyer?.email && !emailVal) {
          setUserEmail(buyer.email);
          setEditEmail(buyer.email);
        }

        const aff = affRes.data;
        if (aff) {
          setIsAffiliate(true);
          if (aff.country) setCountry(aff.country);
          if (aff.state_province) setStateProvince(aff.state_province);
          if (aff.city) setCity(aff.city);
          if (aff.postal_code) setPostalCode(aff.postal_code);
          if (aff.street_address) setStreetAddress(aff.street_address);
        } else if (buyer?.address) {
          setStreetAddress(buyer.address);
        } else {
          detectClientLocation()
            .then(geo => {
              if (cancelled || !geo) return;
              if (geo.countryName) {
                setCountry(prev => (prev === 'United States' ? geo.countryName! : prev));
              }
              if (geo.region) {
                setStateProvince(prev => (prev === 'California' ? geo.region! : prev));
              }
            })
            .catch(err => console.warn('[AccountSettings] Geo auto-detect skipped:', err));
        }

        const history = historyRes.data;
        if (history && history.length > 0) {
          const codes = history.map((item: any) => item.transaction_id);
          setCheckoutCodes(codes);
          setSelectedCode(codes[0]);
        }

        dispatch({ type: 'LOAD_SUCCESS' });
      } catch (err: any) {
        console.error('[AccountSettings] Failed to load account data:', err);
        if (!cancelled) {
          dispatch({ type: 'LOAD_ERROR', message: err?.message || 'Unable to load account details.' });
        }
      }
    };

    loadUserData();
    return () => {
      op.finish();
      cancelled = true;
      mountedRef.current = false;
    };
  }, []);

  const handleCountryChange = (selectedCountry: string) => {
    setCountry(selectedCountry);
    const provinces = PROVINCES_BY_COUNTRY[selectedCountry];
    if (provinces && provinces.length > 0) {
      setStateProvince(provinces[0]);
    } else {
      setStateProvince('');
    }
    setCity('');
  };

  const handleCopy = () => {
    if (!selectedCode) return;
    navigator.clipboard.writeText(selectedCode).catch(err =>
      console.warn('[AccountSettings] Clipboard copy failed:', err)
    );
    alert("KEY COPIED TO CLIPBOARD: " + selectedCode);
  };

  const handleUpdateProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (profileLoading) return;

    if (!fullName.trim()) {
      dispatch({ type: 'PROFILE_SAVE_ERROR', message: 'Full Name is required for commercial licensing.' });
      return;
    }

    const cleanEmail = editEmail.trim().toLowerCase();
    if (!cleanEmail) {
      dispatch({ type: 'PROFILE_SAVE_ERROR', message: 'Email address is required.' });
      return;
    }

    if (!currentUser?.id) {
      dispatch({ type: 'PROFILE_SAVE_ERROR', message: 'Session not ready. Please reload the page.' });
      return;
    }

    const op = profile.start();
    if (!op) return;
    let stage = 'Profile';
    try {
      // Layered Anti-Dummy Email Validation (Disposable domains, typos, live MX check)
      if (cleanEmail !== userEmail) {
        dispatch({ type: 'PROFILE_VALIDATE_EMAIL' });
        try {
          const emailCheck = await op.wait(validateLegitEmail(cleanEmail));
          if (!mountedRef.current) return;
          if (!emailCheck.isValid) {
            dispatch({
              type: 'PROFILE_SAVE_ERROR',
              message: emailCheck.message || 'DISPOSABLE OR INVALID EMAIL DETECTED. PLEASE PROVIDE A REAL INBOX.'
            });
            return;
          }
        } catch (emailErr: any) {
          console.error('[AccountSettings] Email validation error:', emailErr);
          if (mountedRef.current) {
            dispatch({ type: 'PROFILE_SAVE_ERROR', message: 'Could not verify email domain. Please try again.' });
          }
          return;
        }
      }

      dispatch({ type: 'PROFILE_SAVE_START' });

      try {
        const fullAddress = [
          streetAddress.trim(),
          city.trim(),
          [stateProvince.trim(), postalCode.trim()].filter(Boolean).join(' '),
          country.trim()
        ].filter(Boolean).join(', ');

        // 1. Update fontbuyer profile
        const { error: buyerError } = await op.wait(supabase
          .from('fontbuyer')
          .upsert({
            id: currentUser.id,
            email: cleanEmail,
            full_name: fullName.trim(),
            address: fullAddress
          }).abortSignal(op.signal));

        if (buyerError) throw buyerError;

        // 2. Two-Way Sync: If user is also an affiliate, sync structured address to affiliates table
        stage = 'Profile saved. Affiliate address sync';
        if (isAffiliate) {
          const { error: affSyncErr } = await op.wait(supabase
            .from('affiliates')
            .update({
              country: country.trim(),
              state_province: stateProvince.trim(),
              city: city.trim(),
              postal_code: postalCode.trim(),
              street_address: streetAddress.trim(),
              updated_at: new Date().toISOString()
            })
            .eq('user_id', currentUser.id).abortSignal(op.signal));
          if (affSyncErr) throw affSyncErr;
        }

        // 3. Update Supabase Auth user metadata & login credential if changed
        const authUpdatePayload: any = { data: { full_name: fullName.trim() } };
        if (cleanEmail !== userEmail) {
          authUpdatePayload.email = cleanEmail;
        }
        stage = 'Profile saved. Login email and account details update';
        const { data: authResult, error: authError } = await op.wait(supabase.auth.updateUser(authUpdatePayload));
        if (authError) throw authError;

        if (!mountedRef.current) return;

        if (cleanEmail !== userEmail) {
          const confirmed = authResult.user?.email === cleanEmail;
          if (confirmed) setUserEmail(cleanEmail);
          dispatch({
            type: 'PROFILE_SAVE_SUCCESS',
            message: confirmed ? 'Profile and login email updated.' : 'Profile saved. Check your inbox to confirm the login email change.'
          });
        } else {
          dispatch({
            type: 'PROFILE_SAVE_SUCCESS',
            message: 'PROFILE & BILLING DETAILS UPDATED SUCCESSFULLY. FUTURE LICENSES WILL REFLECT THIS INFO.'
          });
        }
      } catch (err: any) {
        console.error('[AccountSettings] Profile update error:', err);
        if (mountedRef.current) {
          dispatch({ type: 'PROFILE_SAVE_ERROR', message: stage + ' failed: ' + (err?.message || 'Unknown error') });
        }
      }
    } finally { op.finish(); }
  };

  const handleUpdatePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (passwordLoading) return;

    if (newPassword !== confirmPassword) {
      dispatch({ type: 'PASSWORD_SAVE_ERROR', message: 'PASSWORDS DO NOT MATCH!' });
      return;
    }
    if (newPassword.length < 6) {
      dispatch({ type: 'PASSWORD_SAVE_ERROR', message: 'PASSWORD MUST BE AT LEAST 6 CHARACTERS.' });
      return;
    }

    const op = passwordOp.start();
    if (!op) return;
    dispatch({ type: 'PASSWORD_SAVE_START' });
    try {
      const { error } = await op.wait(supabase.auth.updateUser({ password: newPassword }));
      if (!mountedRef.current) return;
      if (error) {
        dispatch({ type: 'PASSWORD_SAVE_ERROR', message: error.message });
      } else {
        dispatch({ type: 'PASSWORD_SAVE_SUCCESS', message: 'PASSWORD UPDATED SUCCESSFULLY!' });
        setNewPassword('');
        setConfirmPassword('');
      }
    } catch (err: any) {
      console.error('[AccountSettings] Password update error:', err);
      if (mountedRef.current) {
        dispatch({ type: 'PASSWORD_SAVE_ERROR', message: err?.message || 'FAILED TO UPDATE PASSWORD.' });
      }
    } finally { op.finish(); }
  };

  const provinceOptions = PROVINCES_BY_COUNTRY[country] || [];
  const cityOptions = getCitiesForState(country, stateProvince);

  if (machine.loadPhase.status === 'error') return <p role="alert">{machine.loadPhase.message}</p>;
  if (machine.loadPhase.status === 'loading') return <p role="status">Loading account…</p>;
  return (
    <div className="max-w-2xl font-mono space-y-10 uppercase pb-20">
      
      {/* 1. PURCHASER & BILLING PROFILE CARD */}
      <div className="p-6 border border-[var(--rule)] bg-[var(--surface)] space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-[var(--rule)] pb-4">
          <div className="flex items-center gap-2">
            <UserCheck size={18} className="text-[var(--accent)]" />
            <h3 className="text-sm font-semibold tracking-wider text-[var(--ink)]">
              PURCHASER & BILLING PROFILE
            </h3>
          </div>
          {isAffiliate && (
            <span className="text-[9px] font-semibold tracking-widest px-2 py-0.5 bg-[var(--accent)] !text-[var(--on-accent)] border border-[var(--rule)] self-start sm:self-auto">
              AFFILIATE_SYNCED
            </span>
          )}
        </div>

        {/* Informative Guidance Banner */}
        <div className="p-4 bg-[var(--surface-subtle)] border border-[var(--rule)] text-xs font-mono normal-case space-y-2">
          <div className="flex items-start gap-2">
            <FileText size={16} className="text-[var(--accent)] shrink-0 mt-0.5" />
            <p className="leading-relaxed">
              <strong className="text-[var(--ink)] uppercase font-mono">License Updates:</strong> Any changes to your Full Name or Billing Address will automatically apply to future licenses. You can also re-download past font packages and updated license certificates anytime from <Link to="/dashboard" onClick={() => window.location.hash = 'library'} className="underline font-bold text-[var(--accent)]">Purchase History</Link>.
            </p>
          </div>
          <div className="flex items-start gap-2 pt-2 border-t border-[var(--rule)]">
            <Mail size={16} className="text-[var(--accent)] shrink-0 mt-0.5" />
            <p className="leading-relaxed">
              <strong className="text-[var(--ink)] uppercase font-mono">Login Username:</strong> Your email address serves as your account login username. If changed, your old email will immediately become invalid for signing in.
            </p>
          </div>
        </div>

        {profileSuccess && (
          <div className="p-4 bg-emerald-500/10 border border-[var(--rule)] text-emerald-500 text-xs font-semibold flex items-center gap-2">
            <CheckCircle size={16} className="text-emerald-500 shrink-0" />
            <span>{profileSuccess}</span>
          </div>
        )}

        {profileError && (
          <div className="p-4 bg-red-500/10 border border-[var(--rule)] text-red-500 text-xs font-semibold flex items-center gap-2">
            <AlertCircle size={16} className="text-red-500 shrink-0" />
            <span>{profileError}</span>
          </div>
        )}

        <form onSubmit={handleUpdateProfile} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {/* Full Name */}
            <div className="space-y-1">
              <label className="text-[10px] font-semibold text-[var(--ink)] block tracking-wider">
                LEGAL FULL NAME *
              </label>
              <input 
                type="text" 
                value={fullName} 
                onChange={e => setFullName(e.target.value.replace(/\b\w/g, l => l.toUpperCase()))} 
                placeholder="JOHNATHAN DOE" 
                required 
                className="w-full border border-[var(--rule)] p-3 bg-[var(--surface)] outline-none font-bold text-xs focus:border-[var(--accent)] text-[var(--ink)]"
              />
              <span className="text-[9px] text-[var(--ink-muted)] normal-case block">
                Printed on commercial license certificates.
              </span>
            </div>

            {/* Email / Username */}
            <div className="space-y-1">
              <label className="text-[10px] font-semibold text-[var(--ink)] block tracking-wider">
                ACCOUNT EMAIL / USERNAME *
              </label>
              <input 
                type="email" 
                value={editEmail} 
                onChange={e => setEditEmail(e.target.value.toLowerCase())} 
                placeholder="NAME@DOMAIN.COM" 
                required 
                className="w-full border border-[var(--rule)] p-3 bg-[var(--surface)] outline-none font-bold text-xs focus:border-[var(--accent)] text-[var(--ink)] lowercase"
              />
              <span className="text-[9px] text-[var(--ink-muted)] normal-case block">
                Used to log in. Anti-dummy email verification active.
              </span>
            </div>
          </div>

          {/* Structured Address */}
          <div className="p-4 border border-[var(--rule)] bg-[var(--surface-subtle)] space-y-3">
            <span className="text-[10px] font-semibold text-[var(--accent)] block flex items-center gap-1.5 tracking-wider">
              <MapPin size={12} /> COMMERCIAL BILLING ADDRESS
            </span>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1">
                <label className="text-[9px] font-semibold text-[var(--ink)] block">COUNTRY</label>
                <CountryCombobox 
                  value={country} 
                  onChange={(c) => handleCountryChange(c)}
                  theme="brutalist"
                />
              </div>

              <div className="space-y-1">
                <label className="text-[9px] font-semibold text-[var(--ink)] block">STATE / PROVINCE</label>
                {provinceOptions.length > 0 ? (
                  <select
                    value={stateProvince}
                    onChange={(e) => setStateProvince(e.target.value)}
                    className="w-full p-2.5 border border-[var(--rule)] bg-[var(--surface)] font-mono text-xs font-bold outline-none cursor-pointer text-[var(--ink)]"
                  >
                    {provinceOptions.map((p) => (
                      <option key={p} value={p}>{p}</option>
                    ))}
                  </select>
                ) : (
                  <input 
                    type="text" 
                    value={stateProvince}
                    onChange={(e) => setStateProvince(e.target.value)}
                    placeholder="STATE / PROVINCE" 
                    className="w-full p-2.5 border border-[var(--rule)] bg-[var(--surface)] font-mono text-xs font-bold outline-none text-[var(--ink)]"
                  />
                )}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1">
                <label className="text-[9px] font-semibold text-[var(--ink)] block">CITY</label>
                <input 
                  type="text" 
                  list="subqi-account-city-list"
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  placeholder="e.g. San Francisco" 
                  className="w-full p-2.5 border border-[var(--rule)] bg-[var(--surface)] font-mono text-xs font-bold outline-none text-[var(--ink)]"
                />
                {cityOptions.length > 0 && (
                  <datalist id="subqi-account-city-list">
                    {cityOptions.map((c) => (
                      <option key={c} value={c} />
                    ))}
                  </datalist>
                )}
              </div>

              <div className="space-y-1">
                <label className="text-[9px] font-semibold text-[var(--ink)] block">POSTAL / ZIP</label>
                <input 
                  type="text" 
                  value={postalCode}
                  onChange={(e) => setPostalCode(e.target.value)}
                  placeholder="e.g. 94105" 
                  className="w-full p-2.5 border border-[var(--rule)] bg-[var(--surface)] font-mono text-xs font-bold outline-none text-[var(--ink)]"
                />
              </div>
            </div>

            <div className="space-y-1">
              <label className="text-[9px] font-semibold text-[var(--ink)] block">STREET ADDRESS</label>
              <input 
                type="text" 
                value={streetAddress}
                onChange={(e) => setStreetAddress(e.target.value)}
                placeholder="e.g. 525 Market St, Suite 3200" 
                className="w-full p-2.5 border border-[var(--rule)] bg-[var(--surface)] font-mono text-xs font-bold outline-none text-[var(--ink)]"
              />
            </div>
          </div>

          <button 
            type="submit"
            disabled={profileLoading} 
            className="w-full p-3.5 bg-[var(--ink)] text-[var(--canvas)] border border-[var(--rule)] font-semibold text-xs hover:bg-[var(--accent)] hover:text-[var(--ink)] transition-colors flex items-center justify-center gap-2"
          >
            {profileLoading ? (
              <RefreshCcw className="animate-spin" size={16} />
            ) : (
              <>
                <UserCheck size={16} /> SAVE_PROFILE_&_BILLING_DETAILS
              </>
            )}
          </button>
        </form>
      </div>

      {/* 2. TRANSACTION KEYS */}
      <div className="p-6 border border-[var(--rule)] bg-[var(--surface-subtle)]">
        <label className="block text-[10px] font-mono-tech font-semibold tracking-widest mb-2 text-[var(--ink-muted)] flex items-center gap-2 uppercase">
          <Key size={12} /> Your Order Transaction IDs
        </label>
        {checkoutCodes.length > 0 ? (
          <>
            <div className="flex gap-2">
              <div className="relative flex-grow">
                <select 
                  value={selectedCode}
                  onChange={(e) => setSelectedCode(e.target.value)}
                  className="w-full text-base font-semibold tracking-tighter bg-[var(--surface)] border border-[var(--rule)] p-3 outline-none appearance-none cursor-pointer focus:bg-[var(--surface)]"
                >
                  {checkoutCodes.map((code: string, idx: number) => (
                    <option key={idx} value={code}>{code}</option>
                  ))}
                </select>
                <div className="absolute right-4 top-1/2 -translate-y-1/2 pointer-events-none font-semibold text-xs">
                  ▼
                </div>
              </div>
              
              <button 
                type="button"
                onClick={handleCopy}
                className="bg-[var(--ink)] text-[var(--canvas)] px-4 border border-[var(--rule)] font-semibold text-[10px] hover:bg-[var(--surface)] hover:text-[var(--ink)] transition-colors"
              >
                COPY
              </button>
            </div>

            <p className="text-[10px] mt-3 font-mono-tech text-[var(--ink-muted)] leading-relaxed">
              • All IDs listed above are your official proof of purchase and license records.
              <br />
              • If you ever forget your password, use <strong>Forgot Password</strong> on the Sign In page (up to 2 requests/day) or email subqistudio@gmail.com.
            </p>
          </>
        ) : (
          <div className="p-4 border border-dashed border-[var(--rule)] bg-[var(--surface)] text-center space-y-3">
            <p className="text-xs font-semibold text-[var(--ink)]">NO PURCHASE KEYS RECORDED</p>
            <p className="text-[10px] text-[var(--ink-secondary)] font-sans normal-case font-bold leading-relaxed">
              You haven't bought any fonts on this account yet. License typefaces to unlock permanent direct downloads and license accession keys.
            </p>
            <div>
              <Link 
                to="/fonts" 
                className="inline-flex items-center gap-2 px-4 py-2 bg-[var(--ink)] text-[var(--canvas)] border border-[var(--rule)] font-semibold text-xs hover:bg-[var(--accent)] hover:text-[var(--ink)] transition-colors"
              >
                <ShoppingBag size={14} /> BUY FONTS NOW
              </Link>
            </div>
          </div>
        )}
      </div>

      {/* 3. CHANGE PASSWORD */}
      <div className="p-6 border border-[var(--rule)] bg-[var(--surface)] space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-[var(--rule)] pb-3">
          <label className="text-xs font-semibold tracking-widest text-[var(--ink)] flex items-center gap-2">
            <ShieldCheck size={14} className="text-[var(--accent)]" /> UPDATE_PASSWORD
          </label>
          {userEmail && (
            <span className="text-[10px] font-mono text-[var(--ink)] font-bold bg-[var(--surface-subtle)] px-2 py-0.5 border border-[var(--rule)] self-start sm:self-auto lowercase">
              {userEmail}
            </span>
          )}
        </div>

        {passwordSuccess && (
          <div className="p-3 bg-emerald-500/10 border border-[var(--rule)] text-emerald-500 text-xs font-semibold flex items-center gap-2">
            <CheckCircle size={14} className="text-emerald-500 shrink-0" />
            <span>{passwordSuccess}</span>
          </div>
        )}

        {passwordError && (
          <div className="p-3 bg-red-500/10 border border-[var(--rule)] text-red-500 text-xs font-semibold flex items-center gap-2">
            <AlertCircle size={14} className="text-red-500 shrink-0" />
            <span>{passwordError}</span>
          </div>
        )}

        <form onSubmit={handleUpdatePassword} className="space-y-4">
          <div>
            <label className="block text-[9px] font-semibold mb-1 opacity-60">NEW_PASSWORD</label>
            <input 
              type="password" 
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              className="w-full p-3 font-bold border border-[var(--rule)] text-sm outline-none focus:border-[var(--accent)]"
              placeholder="••••••••••••"
              required
            />
          </div>

          <div>
            <label className="block text-[9px] font-semibold mb-1 opacity-60">CONFIRM_NEW_PASSWORD</label>
            <input 
              type="password" 
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              className="w-full p-3 font-bold border border-[var(--rule)] text-sm outline-none focus:border-[var(--accent)]"
              placeholder="••••••••••••"
              required
            />
          </div>

          <button 
            type="submit" 
            disabled={passwordLoading}
            className="w-full p-3.5 bg-[var(--ink)] text-[var(--canvas)] border border-[var(--rule)] font-semibold text-xs hover:bg-[var(--accent)] hover:text-[var(--ink)] transition-colors flex items-center justify-center gap-2"
          >
            {passwordLoading ? (
              <RefreshCcw className="animate-spin" size={16} />
            ) : (
              <>
                <ShieldCheck size={16} /> COMMIT_NEW_PASSWORD
              </>
            )}
          </button>
        </form>
      </div>

    </div>
  );
};

export default AccountSettings;
