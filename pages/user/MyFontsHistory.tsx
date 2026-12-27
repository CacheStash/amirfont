import React, { useEffect, useState, useReducer } from 'react';
import { supabase } from '../../lib/supabase';
import { Link, useNavigate } from 'react-router-dom';
import { Download, Info, ShoppingBag, Loader2, Sparkles, Receipt } from 'lucide-react';
import { downloadMachineReducer, initialDownloadMachineState } from '../../lib/machines/downloadMachine';
import { SubqiPolygonalLoader } from '../../components/SubqiPolygonalLoader';
import { useCart } from '../../context/CartContext';
import { getFontSlug } from '../../utils/fontCache';
import { TRIAL_UPGRADE_CODE, TRIAL_UPGRADE_DISCOUNT } from '../../utils/promoSchedule';


const MyFontsHistory = () => {
  const [history, setHistory] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [downloadMachine, dispatchDownload] = useReducer(downloadMachineReducer, initialDownloadMachineState);
  const { setPendingPromoCode } = useCart();
  const navigate = useNavigate();

  const fullOwnedFontNames = new Set(
    history
      .filter((h) => h.download_type !== 'trial' && h.fonts?.name)
      .map((h) => String(h.fonts.name).toLowerCase())
  );

  useEffect(() => {
    fetchHistory();
  }, []);

  const fetchHistory = async () => {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return;

    // Join tabel font_history dengan fonts untuk ambil nama dan link
    const { data, error } = await supabase
      .from('font_history')
      .select(`
        id,
        transaction_id, 
        download_type,
        download_date,
        metadata,
        fonts (
          name,
          trial_file_url,
          font_files
        )
      `)
      .eq('user_id', user.id)
      .order('download_date', { ascending: false });

    if (!error) setHistory(data);
    setLoading(false);
  };

  const handleSecureDownload = async (fileName: string, orderId: string, downloadType: string, rowId?: string) => { 
    const { data: { session } } = await supabase.auth.getSession();
    
    if (!session) return alert("Session expired. Please login again.");

    dispatchDownload({ type: 'START_DOWNLOAD', target: rowId || orderId });
    try {
      // FIXED: Masukkan &type=${downloadType} ke URL agar Worker langsung tau status filenya
      const res = await fetch(`/api/download-zip?file=${encodeURIComponent(fileName)}&order=${encodeURIComponent(orderId)}&type=${encodeURIComponent(downloadType)}`, {
        headers: {
          'Authorization': `Bearer ${session.access_token}`
        }
      });
      
      if (!res.ok) throw new Error("Unauthorized or File not found.");

      const blob = await res.blob();

      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      const contentDisposition = res.headers.get('Content-Disposition');

      let downloadName = `DEBUG_FALLBACK_NAME.zip`; // Ubah fallback agar ketahuan jika gagal
      
      if (contentDisposition && contentDisposition.includes('filename=')) {
        downloadName = contentDisposition.split('filename=')[1].split(';')[0].replace(/["']/g, '').trim();
      }

      
      a.download = downloadName;
    
      document.body.appendChild(a);
      a.click();
      window.URL.revokeObjectURL(url);
      a.remove();
      dispatchDownload({ type: 'DOWNLOAD_SUCCESS' });
    } catch (err: any) {
      dispatchDownload({ type: 'DOWNLOAD_ERROR', message: err.message });
      alert("DOWNLOAD_ERROR: " + err.message);
    }
  };

  if (loading) return <SubqiPolygonalLoader label="Loading Library" compact />;

  return (
    <div className="space-y-8 font-mono">
      <div className="border-b border-[var(--rule)] pb-4">
        <h2 className="text-4xl font-semibold italic">MY_LIBRARY</h2>
        <p className="text-[10px] opacity-40">All your fonts / Trial & Full version</p>
      </div>

      {history.length === 0 ? (
        <div className="border border-[var(--rule)] p-12 text-center bg-[var(--surface)] space-y-4">
          <span className="text-[10px] font-semibold tracking-[0.25em] text-[var(--accent)] block uppercase">
            Type Catalog
          </span>
          <h3 className="text-3xl font-semibold italic uppercase">
            YOUR LIBRARY IS CURRENTLY EMPTY
          </h3>
          <p className="text-xs text-[var(--ink-secondary)] font-sans normal-case font-bold max-w-md mx-auto leading-relaxed">
            Explore our bold font catalog to test in real-time or license professional typefaces for your brand, merchandise, and client projects.
          </p>
          <div className="pt-2">
            <Link 
              to="/fonts" 
              className="inline-flex items-center gap-2 bg-[var(--accent)] !text-[var(--on-accent)] px-8 py-3.5 text-xs font-semibold uppercase tracking-widest border border-[var(--rule)] hover:bg-[var(--accent)] hover:text-white transition-all cursor-pointer"
            >
              <ShoppingBag size={15} /> EXPLORE CATALOG & BUY FONTS
            </Link>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4">
          {history.map((item) => (
            <div key={item.id} className="border border-[var(--rule)] p-6 bg-[var(--surface)] flex flex-col md:flex-row md:justify-between md:items-center gap-6 group hover:bg-[var(--accent)] hover:text-white transition-all">
              <div className="flex flex-col gap-2">
                {/* 1. Font Name (Top) */}
                <h3 className="text-2xl font-semibold italic">
                  {item.fonts.name}
                  {item.download_type !== 'trial' && item.metadata?.is_single_style && item.metadata?.selected_style_label && (
                    <span className="ml-2 text-xs font-mono not-italic uppercase px-2 py-0.5 border border-[var(--rule)] opacity-80">
                      {item.metadata.selected_style_label}
                    </span>
                  )}
                </h3>
                
                {/* 2. Info Labels (Below Name) */}
                <div className="flex flex-wrap items-center gap-3">
                  <span className="text-[10px] font-semibold bg-[var(--ink)] text-[var(--canvas)] px-2 py-1 border border-[var(--rule)] group-hover:bg-[var(--surface)] group-hover:text-[var(--ink)] transition-all">
                    {item.transaction_id}
                  </span>
                  <div className={`px-3 py-1 text-[10px] font-semibold border border-[var(--rule)] ${item.download_type === 'trial' ? 'bg-[var(--accent)] !text-[var(--on-accent)] !text-[var(--on-accent)]' : 'bg-emerald-500/100 text-white'}`}>
                    {item.download_type === 'trial' ? 'DEMO' : 'FULL'}
                  </div>
                  <span className="text-[10px] font-semibold opacity-40 group-hover:text-white/50">
                    {new Date(item.download_date).toLocaleDateString()} — {item.download_type}
                  </span>
                </div>
              </div>
              
              {/* 3. Action Buttons (Bottom on Mobile) */}
              <div className="flex flex-wrap items-center gap-3 md:gap-4">
                <button 
                  onClick={() => handleSecureDownload(
                    item.download_type === 'trial'
                      ? (item.fonts?.trial_file_url || item.fonts?.name)
                      : ((item.metadata?.is_single_style && item.metadata?.selected_style_file)
                          ? item.metadata.selected_style_file
                          : item.fonts?.font_files?.[0]),
                    item.transaction_id,
                    item.download_type,
                    item.id
                  )}
                  disabled={downloadMachine.status === 'preparing' && downloadMachine.activeTarget === item.id}
                  className="bg-[var(--ink)] text-[var(--canvas)] py-2 px-4 border border-white group-hover:bg-[var(--surface)] group-hover:text-[var(--ink)] transition-all flex items-center gap-2 disabled:opacity-50"
                >
                  {downloadMachine.status === 'preparing' && downloadMachine.activeTarget === item.id ? (
                    <>
                      <Loader2 size={18} className="animate-spin" />
                      <span className="text-[10px] font-semibold uppercase">Packaging...</span>
                    </>
                  ) : (
                    <>
                      <Download size={18} />
                      <span className="text-[10px] font-semibold uppercase">Download</span>
                    </>
                  )}
                </button>

                <Link 
                  to={`/user/receipt/${item.transaction_id}`}
                  className="bg-[var(--surface)] text-[var(--ink)] py-2 px-4 border border-[var(--rule)] hover:bg-[var(--accent)] text-white transition-all flex items-center gap-2"
                  title="View Official License"
                >
                  <Info size={18} />
                  <span className="text-[10px] font-semibold uppercase">License Details</span>
                </Link>

                <Link 
                  to={`/user/invoice/${item.transaction_id}`}
                  className="bg-[var(--surface)] text-[var(--ink)] py-2 px-4 border border-[var(--rule)] hover:bg-[var(--ink)] hover:text-[var(--canvas)] transition-all flex items-center gap-2"
                  title="View / Download Invoice PDF"
                >
                  <Receipt size={18} />
                  <span className="text-[10px] font-semibold uppercase">Invoice</span>
                </Link>

                {item.download_type === 'trial' && item.fonts?.name && !fullOwnedFontNames.has(String(item.fonts.name).toLowerCase()) && (
                  <button
                    type="button"
                    onClick={() => {
                      setPendingPromoCode(TRIAL_UPGRADE_CODE);
                      navigate(`/font/${getFontSlug({ name: item.fonts.name })}`);
                    }}
                    className="bg-[var(--accent)] !text-[var(--on-accent)] py-2 px-4 border border-[var(--rule)] hover:bg-[var(--accent)] transition-all flex items-center gap-2 cursor-pointer"
                  >
                    <Sparkles size={16} />
                    <span className="text-[10px] font-semibold uppercase">Upgrade ({TRIAL_UPGRADE_DISCOUNT}% OFF)</span>
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

export default MyFontsHistory;
