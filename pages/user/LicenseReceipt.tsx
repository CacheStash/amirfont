import React, { useEffect, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import { supabase } from '../../lib/supabase';
import { Printer, ArrowLeft } from 'lucide-react';

const LicenseReceipt = () => {
  const { orderId } = useParams();
  const [data, setData] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [userEmail, setUserEmail] = useState('');
  const [buyerInfo, setBuyerInfo] = useState<{name: string, address: string}>({ name: 'N/A', address: 'N/A' });
  const [isAdmin, setIsAdmin] = useState(false);
  const [accessState, setAccessState] = useState<'ok' | 'unauthenticated' | 'denied'>('ok');

  useEffect(() => {
    const fetchReceipt = async () => {
      // 1. Ambil email user aktif & cek status admin
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) {
        setAccessState('unauthenticated');
        setLoading(false);
        return;
      }
      if (user.email) setUserEmail(user.email);

      const { data: adminData } = await supabase
        .from('fontadmin')
        .select('id')
        .eq('id', user.id)
        .maybeSingle();
      const userIsAdmin = !!adminData;
      setIsAdmin(userIsAdmin);

      // 2. Ambil detail transaksi + Data Pembeli (Join fontbuyer)
      let query = supabase
        .from('font_history')
        .select(`
          *, 
          fonts(name),
          fontbuyer(full_name, address, email)
        `)
        .eq('transaction_id', orderId);

      if (!userIsAdmin) {
        query = query.eq('user_id', user.id);
      }

      const { data, error } = await query;
      
      if (!error && data && data.length > 0) {
        const isAuthorized = userIsAdmin || data.every((r: any) => r.user_id === user.id);
        if (!isAuthorized) {
          setAccessState('denied');
          setLoading(false);
          return;
        }
        setData(data);
        // Ambil info pembeli dari baris pertama (fontbuyer adalah relasi object)
        const buyer = data[0].fontbuyer;
        if (buyer) {
          setBuyerInfo({
            name: buyer.full_name || 'N/A',
            address: buyer.address || 'N/A'
          });
          if (buyer.email) {
            setUserEmail(buyer.email);
          }
        }
      } else {
        setAccessState('denied');
      }
      setLoading(false);
    };
    fetchReceipt();
  }, [orderId]);

  if (loading) return <div className="p-10 font-mono">LOADING_RECEIPT...</div>;

  if (accessState === 'unauthenticated') {
    return (
      <div className="min-h-[60vh] flex flex-col items-center justify-center px-6 py-20 text-center space-y-4 font-mono">
        <h1 className="text-3xl font-semibold uppercase tracking-tight">Sign In Required</h1>
        <p className="text-xs text-[var(--ink-secondary)] max-w-md normal-case font-sans">
          Please sign in with the account that purchased this order to view the license certificate.
        </p>
        <Link to="/user/auth" className="inline-flex items-center gap-2 bg-[var(--ink)] text-[var(--canvas)] px-6 py-2.5 text-[10px] font-semibold uppercase tracking-widest border border-black hover:bg-[var(--accent)] hover:border-[var(--accent)] transition-colors">
          Sign In
        </Link>
      </div>
    );
  }

  if (accessState === 'denied' || data.length === 0) {
    return (
      <div className="min-h-[60vh] flex flex-col items-center justify-center px-6 py-20 text-center space-y-4 font-mono">
        <h1 className="text-3xl font-semibold uppercase tracking-tight">Access Denied</h1>
        <p className="text-xs text-[var(--ink-secondary)] max-w-md normal-case font-sans">
          You do not have permission to view this license certificate, or order <span className="font-mono font-bold">{orderId}</span> was not found in your account.
        </p>
        <Link to={isAdmin ? "/backstage" : "/user/dashboard"} className="inline-flex items-center gap-2 bg-[var(--ink)] text-[var(--canvas)] px-6 py-2.5 text-[10px] font-semibold uppercase tracking-widest border border-black hover:bg-[var(--accent)] hover:border-[var(--accent)] transition-colors">
          <ArrowLeft size={14} /> {isAdmin ? "Back to Admin" : "Back to Dashboard"}
        </Link>
      </div>
    );
  }

  // DATABASE TEKS LISENSI STATIS
  const LICENSE_DB: any = {
    trial: {
      title: 'PERSONAL USE (DEMO)',
      grant: 'Permitted exclusively for personal, non-commercial use (e.g. educational assignments, portfolio pieces, or non-profit testing).',
      charSet: 'The Demo version is a trial asset and contains a limited glyph set.',
      restrictions: 'Commercial utilization, business promotion, or revenue-generating activities are strictly prohibited.'
    },
    desktop: 'PRINT & MERCH LICENSE: Commercial print production, packaging, posters, stationery, and physical merchandise within the licensed copy/unit volume.',
    web: 'WEB LICENSE: Embed font software on websites using @font-face (WOFF/WOFF2) within the licensed monthly pageview tier.',
    social: 'SOCIAL MEDIA LICENSE: Use the font in organic and paid social media posts, thumbnails, stories, and video graphics within the licensed follower tier.',
    logo_branding: 'LOGO & BRANDING: Utilize the font as a core element of a visual identity system (Logos, Wordmarks).',
    social_web: 'DIGITAL MEDIA (SOCIAL/WEB): Specifically for digital platforms, including website embedding and social media advertising.',
    app: 'APP / GAME / EBOOK: Embed font software into mobile applications, software, games, or electronic publications.',
    broadcast: 'BROADCAST: For motion graphics, television, cinema, streaming, and video advertisements.',
    server: 'SERVER: Install on a server to facilitate automated end-user customization (Web-to-Print).',
    corporate: 'CORPORATE ALL-IN-ONE: A comprehensive license covering all categories for an entire organization with no limits on seats or impressions.'
  };

  // FIXED: Master Tier Labels disesuaikan dengan index.js terbaru
  const MASTER_TIER_LABELS: any = {
    desktop: { solo: 'UP TO 1,000 COPIES / UNITS', ws3: 'UP TO 10,000 COPIES / UNITS', ws10: 'UP TO 50,000 COPIES / UNITS', team: 'UP TO 250,000 COPIES / UNITS', studio: 'UP TO 1M COPIES / UNITS', enterprise: 'UNLIMITED PRINT & MERCH' },
    web: { small_10k: 'UP TO 10K PAGEVIEWS/MO', small_50k: 'UP TO 50K PAGEVIEWS/MO', medium_250k: 'UP TO 250K PAGEVIEWS/MO', medium_500k: 'UP TO 500K PAGEVIEWS/MO', large_2m: 'UP TO 2M PAGEVIEWS/MO', enterprise_unlimited: 'UNLIMITED PAGEVIEWS' },
    social_web: { small_50k: '50K VIEWS', medium_500k: '500K VIEWS', large_5m: '2M VIEWS', enterprise_unlimited: 'UNLIMITED VIEWS' },
    social: { soc_10k: 'UP TO 10K FOLLOWERS', soc_50k: 'UP TO 50K FOLLOWERS', soc_250k: 'UP TO 250K FOLLOWERS', soc_1m: 'UP TO 1M FOLLOWERS', soc_5m: 'UP TO 5M FOLLOWERS', soc_10m: 'UP TO 10M FOLLOWERS', soc_50m: 'UP TO 50M FOLLOWERS', soc_unlimited: 'UNLIMITED FOLLOWERS' },
    logo_branding: { personal: 'PERSONAL / SOLO BRAND', solo: '1-10 EMPLOYEES', team: '11-50 EMPLOYEES', studio: '51-250 EMPLOYEES', enterprise: '251+ EMPLOYEES' },
    app: { app_10k: 'UP TO 10K ACTIVE USERS/MO', app_50k: 'UP TO 50K ACTIVE USERS/MO', app_250k: 'UP TO 250K ACTIVE USERS/MO', app_1m: 'UP TO 1M ACTIVE USERS/MO', solo: '1 TITLE', team: 'UP TO 10 TITLES', studio: 'UP TO 50 TITLES', enterprise: 'UNLIMITED ACTIVE USERS' },
    server: { solo: 'SINGLE', studio: 'UP TO 50 SERVERS', enterprise: 'UNLIMITED' },
    broadcast: { bc_100k: 'UP TO 100K IMPRESSIONS', bc_1m: 'UP TO 1M IMPRESSIONS', bc_5m: 'UP TO 5M IMPRESSIONS', solo: 'REGIONAL', studio: 'NATIONAL', enterprise: 'WORLDWIDE BROADCAST' }
  };
// --- END FIX ---

// --- Context Anchor (Below) --- 
  return (
    <div className="min-h-screen bg-[#EDEBE6] py-12 px-4 font-mono uppercase text-[var(--ink)]">
     
      <style dangerouslySetInnerHTML={{ __html: `
        @media print {
          nav, footer, header:not(.receipt-header), .print\\:hidden { display: none !important; }
          body { background: white !important; }
          .min-h-screen { min-height: 0 !important; padding: 0 !important; }
          .shadow-\\[12px_12px_0px_0px_rgba\\(0\\,0\\,0\\,1\\)\\] { shadow: none !important; border: 1px solid black !important; }
        }
      `}} />

      {/* TOOLBAR */}
      <div className="max-w-2xl mx-auto mb-8 flex justify-between items-center print:hidden">
        <Link to={isAdmin ? "/admin" : "/user/dashboard"} className="flex items-center gap-2 text-[10px] font-bold">
          <ArrowLeft size={14} /> {isAdmin ? "BACK_TO_ADMIN" : "BACK_TO_DASHBOARD"}
        </Link>
        <button 
          onClick={() => window.print()}
          className="flex items-center gap-2 bg-[var(--ink)] text-[var(--canvas)] px-4 py-2 text-[10px] font-bold"
        >
          <Printer size={14} /> PRINT_LICENSE_PDF
        </button>
      </div>

      <div className="max-w-2xl mx-auto bg-[var(--surface)] border border-[var(--rule)] p-8 md:p-16 print:shadow-none">
        <header className="receipt-header text-center border-b border-[var(--rule)] border-dashed pb-8 mb-8">
          <h1 className="text-4xl font-semibold italic">SUBQI STUDIO</h1>
          <p className="text-[10px] tracking-widest mt-2">OFFICIAL_LICENSE_CERTIFICATE</p>
        </header>

        <div className="space-y-4 mb-10 text-xs">
          <div className="flex justify-between"><span>ORDER_ID</span> <span>{orderId}</span></div>
          <div className="flex justify-between"><span>LICENSE_HOLDER</span> <span>{userEmail || 'N/A'}</span></div>
          <div className="flex justify-between"><span>LICENSEE_NAME</span> <span className="font-semibold underline">{buyerInfo.name}</span></div>
          <div className="flex justify-between gap-8"><span className="shrink-0">LICENSEE_ADDRESS</span> <span className="text-right italic">{buyerInfo.address}</span></div>
          <div className="flex justify-between"><span>ISSUE_DATE</span> <span>{new Date(data[0]?.download_date).toLocaleDateString()}</span></div>
        </div>

        <div className="border-y border-[var(--rule)] py-8 mb-10 space-y-12">
          {data.map((item: any) => {
            const isTrial = item.download_type === 'trial';
            const usages = isTrial ? ['trial'] : (item.usages || ['desktop']);
            const currentTier = isTrial ? 'SOLO' : (item.tier || 'SOLO');

            return (
              <div key={item.id} className="space-y-8">
                <div className="flex justify-between items-baseline gap-4">
                  <div className="flex flex-col gap-1">
                    <span className="text-3xl md:text-5xl font-semibold italic tracking-tighter leading-none">{item.fonts.name}</span>
                    {!isTrial && (
                      <span className="text-[10px] font-bold tracking-widest opacity-60">
                        {item.metadata?.is_single_style && item.metadata?.selected_style_label
                          ? `SCOPE: SINGLE STYLE (${item.metadata.selected_style_label})`
                          : 'SCOPE: FULL FAMILY'}
                        {' · '}
                        DEVICES: {(item.tier === 'CORPORATE' || item.metadata?.is_corporate) ? 'UNLIMITED' : (item.metadata?.device_label || '1 DEVICE (INCLUDED)')}
                      </span>
                    )}
                  </div>
                  <span className={`text-[10px] font-bold border border-[var(--rule)] px-2 py-1 shrink-0 ${isTrial ? 'bg-[var(--accent)] !text-[var(--on-accent)] !text-[var(--on-accent)]' : 'bg-[var(--ink)] text-[var(--canvas)]'}`}>
                    {isTrial ? 'DEMO' : 'COMMERCIAL'}
                  </span>
                </div>
                
                {/* FIXED: Logika penamaan Tier & Usage disesuaikan dengan format baru index.js */}
                <div className="space-y-6">
                  <span className="text-[10px] font-semibold opacity-40 block uppercase">01. Licensed Usage Terms:</span>
                  {usages.map((u: string, idx: number) => {
                    // Ambil label tier spesifik per kategori dari metadata.selected_scales (fallback currentTier)
                    const scaleKey = String(item.metadata?.selected_scales?.[u] || currentTier || 'solo').toLowerCase();
                    const specificLabel = isTrial ? 'PERSONAL USE ONLY' : (MASTER_TIER_LABELS[u]?.[scaleKey] || scaleKey.toUpperCase());
                    
                    return (
                      <div key={idx} className="space-y-4">
                        <div className="text-[13px] md:text-base normal-case space-y-3 leading-relaxed">
                          <p className="font-semibold text-xs md:text-sm underline uppercase italic">
                            {isTrial ? LICENSE_DB.trial.title : `${u.replace('_', ' & ').toUpperCase()} LICENSE: ( ${specificLabel} )`}
                          </p>
                          {isTrial ? (
                            <>
                              <p>{LICENSE_DB.trial.grant}</p>
                              <p><span className="font-semibold underline uppercase">Character Set:</span> {LICENSE_DB.trial.charSet}</p>
                              <p><span className="font-semibold underline uppercase">Restrictions:</span> {LICENSE_DB.trial.restrictions}</p>
                            </>
                          ) : (
                            <p>{LICENSE_DB[u] || LICENSE_DB.desktop}</p>
                          )}
                        </div>
                        {idx < usages.length - 1 && <div className="h-2 bg-[var(--ink)] w-full" />}
                      </div>
                    );
                  })}
                </div>
                <div className="h-2 bg-[var(--ink)] w-full" />
              </div>
            );
          })}
        </div>

        <div className="space-y-6 text-[11px] md:text-[13px] normal-case leading-snug">
          <p className="font-semibold uppercase italic text-sm border-b border-[var(--rule)] pb-2">GENERAL_RULES:</p>
          <div className="space-y-4 opacity-80">
            <p>1. You may not sell, rent, sublicense, or redistribute the font files to any third party.</p>
            <p>2. You may not modify, adapt, or decompile the font software.</p>
            <p>3. The font software and its intellectual property remain the sole property of Subqi Studio.</p>
          </div>
        </div>

        <div className="mt-16 text-center border-t border-[var(--rule)] border-dashed pt-8">
          <p className="text-[10px] font-semibold">SUBQI-STUDIO</p>
        </div>
      </div>
    </div>
  );
};

export default LicenseReceipt;
