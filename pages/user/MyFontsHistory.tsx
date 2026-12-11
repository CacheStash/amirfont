import React, { useEffect, useState, useReducer } from 'react';
import { supabase } from '../../lib/supabase';
import { Link, useNavigate } from 'react-router-dom';
import { Download, Info, ShoppingBag, Loader2, Sparkles } from 'lucide-react';
import { downloadMachineReducer, initialDownloadMachineState } from '../../lib/machines/downloadMachine';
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

  const handleSecureDownload = async (fileName: string, orderId: string, downloadType: string) => { 
    const { data: { session } } = await supabase.auth.getSession();
    
    if (!session) return alert("Session expired. Please login again.");

    dispatchDownload({ type: 'START_DOWNLOAD', target: orderId });
    try {
      // FIXED: Masukkan &type=${downloadType} ke URL agar Worker langsung tau status filenya
      const res = await fetch(`/api/download-zip?file=${encodeURIComponent(fileName)}&order=${orderId}&type=${downloadType}`, {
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

  if (loading) return <div className="text-[10px] font-bold animate-pulse">LOADING_DATABASE...</div>;

  return (
    <div className="space-y-8 font-mono">
      <div className="border-b-2 border-black pb-4">
        <h2 className="text-4xl font-black italic">MY_LIBRARY</h2>
        <p className="text-[10px] opacity-40">All your fonts / Trial & Full version</p>
      </div>

      {history.length === 0 ? (
        <div className="border-2 border-black p-12 text-center bg-white space-y-4">
          <span className="text-[10px] font-black tracking-[0.25em] text-[#4d88ff] block uppercase">
            Type Catalog
          </span>
          <h3 className="text-3xl font-black italic uppercase">
            YOUR LIBRARY IS CURRENTLY EMPTY
          </h3>
          <p className="text-xs text-gray-700 font-sans normal-case font-bold max-w-md mx-auto leading-relaxed">
            Explore our bold font catalog to test in real-time or license professional typefaces for your brand, merchandise, and client projects.
          </p>
          <div className="pt-2">
            <Link 
              to="/fonts" 
              className="inline-flex items-center gap-2 bg-[#4d88ff] text-black px-8 py-3.5 text-xs font-black uppercase tracking-widest border-2 border-black hover:bg-black hover:text-white transition-all cursor-pointer"
            >
              <ShoppingBag size={15} /> EXPLORE CATALOG & BUY FONTS
            </Link>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4">
          {history.map((item) => (
            <div key={item.id} className="border border-black p-6 bg-white flex flex-col md:flex-row md:justify-between md:items-center gap-6 group hover:bg-black hover:text-white transition-all">
              <div className="flex flex-col gap-2">
                {/* 1. Font Name (Top) */}
                <h3 className="text-2xl font-black italic">{item.fonts.name}</h3>
                
                {/* 2. Info Labels (Below Name) */}
                <div className="flex flex-wrap items-center gap-3">
                  <span className="text-[10px] font-black bg-black text-white px-2 py-1 border border-black group-hover:bg-white group-hover:text-black transition-all">
                    {item.transaction_id}
                  </span>
                  <div className={`px-3 py-1 text-[10px] font-black border border-black ${item.download_type === 'trial' ? 'bg-[#0044ff] text-white text-black' : 'bg-green-500 text-white'}`}>
                    {item.download_type === 'trial' ? 'DEMO' : 'FULL'}
                  </div>
                  <span className="text-[10px] font-black opacity-40 group-hover:text-white/50">
                    {new Date(item.download_date).toLocaleDateString()} — {item.download_type}
                  </span>
                </div>
              </div>
              
              {/* 3. Action Buttons (Bottom on Mobile) */}
              <div className="flex flex-wrap items-center gap-3 md:gap-4">
                <button 
                  onClick={() => handleSecureDownload(
                    item.download_type === 'trial' ? (item.fonts?.trial_file_url || item.fonts?.name) : item.fonts?.font_files?.[0],
                    item.transaction_id,
                    item.download_type
                  )}
                  disabled={downloadMachine.status === 'preparing' && downloadMachine.activeTarget === item.transaction_id}
                  className="bg-black text-white py-2 px-4 border border-white group-hover:bg-white group-hover:text-black transition-all flex items-center gap-2 disabled:opacity-50"
                >
                  {downloadMachine.status === 'preparing' && downloadMachine.activeTarget === item.transaction_id ? (
                    <>
                      <Loader2 size={18} className="animate-spin" />
                      <span className="text-[10px] font-black uppercase">Packaging...</span>
                    </>
                  ) : (
                    <>
                      <Download size={18} />
                      <span className="text-[10px] font-black uppercase">Download</span>
                    </>
                  )}
                </button>

                <Link 
                  to={`/user/receipt/${item.transaction_id}`}
                  className="bg-white text-black py-2 px-4 border border-black hover:bg-[#0044ff] text-white transition-all flex items-center gap-2"
                  title="View Official License"
                >
                  <Info size={18} />
                  <span className="text-[10px] font-black uppercase">License Details</span>
                </Link>

                {item.download_type === 'trial' && item.fonts?.name && !fullOwnedFontNames.has(String(item.fonts.name).toLowerCase()) && (
                  <button
                    type="button"
                    onClick={() => {
                      setPendingPromoCode(TRIAL_UPGRADE_CODE);
                      navigate(`/font/${getFontSlug({ name: item.fonts.name })}`);
                    }}
                    className="bg-[#4d88ff] text-black py-2 px-4 border border-black hover:bg-[#4d88ff] transition-all flex items-center gap-2 cursor-pointer"
                  >
                    <Sparkles size={16} />
                    <span className="text-[10px] font-black uppercase">Upgrade ({TRIAL_UPGRADE_DISCOUNT}% OFF)</span>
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