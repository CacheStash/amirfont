import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useCart } from '../../context/CartContext';
import { supabase } from '../../lib/supabase';
import { getFontSlug } from '../../utils/fontCache';
import CartItem from '../../pages/shop/CartItem';
import { ArrowRight, Plus, X } from 'lucide-react';
import { useNavigate } from 'react-router-dom'; // FIXED: Tambahkan import untuk navigasi

const CartPage: React.FC = () => {
  const { cart, removeFromCart, openConfigurator } = useCart();
  const navigate = useNavigate(); // FIXED: Inisialisasi navigate
  const total = cart.reduce((acc, curr) => acc + (Number(curr.price) || 0), 0);
  const [pairFonts, setPairFonts] = useState<any[]>([]);

  useEffect(() => {
    if (cart.length === 0) {
      setPairFonts([]);
      return;
    }
    const cartIds = new Set(cart.map((c) => c.id));
    supabase
      .from('fonts')
      .select('id,name,price,license_prices,font_files,trial_file_url,preview_images')
      .order('created_at', { ascending: false })
      .limit(8)
      .then(({ data }) => {
        if (data) {
          setPairFonts(data.filter((f) => !cartIds.has(f.id)).slice(0, 3));
        }
      });
  }, [cart]);

  // FIX: Lubang karcis dengan border hitam agar outline tersambung
  const TicketEdges = () => (
    <div className="flex justify-between w-full overflow-hidden pointer-events-none select-none -mt-[1px]">
      {[...Array(24)].map((_, i) => (
        <div 
          key={i} 
          className="w-8 h-8 bg-[#EDEBE6] rounded-full border border-black -mt-4 shrink-0" 
        />
      ))}
    </div>
  );

  return (
    <div className="min-h-screen bg-[#EDEBE6] p-6 md:p-20 flex justify-center">
      {/* FIX: Hapus border-b dan Hapus shadow */}
      <div className="w-full max-w-xl bg-white border-x border-black relative overflow-hidden">
        {/* TOMBOL CLOSE: Mengembalikan user ke halaman sebelumnya */}
        <button 
          onClick={() => navigate(-1)} 
          className="absolute top-6 right-6 z-30 p-1 hover:bg-black hover:text-white transition-colors border border-black"
        >
          <X size={20} />
        </button>
        {/* Lubang karcis atas */}
        <div className="absolute top-0 left-0 w-full z-20 flex">
          <TicketEdges />
        </div>

        <div className="p-8 md:p-12 pt-20 pb-16">
          <div className="text-center mb-10 border-b border-black pb-8">
            <h1 className="text-3xl font-black tracking-[0.3em] uppercase mb-2">Order Summary</h1>
            <p className="text-[10px] tracking-widest text-gray-400">SUBQI STUDIO — TRANSACTION REVIEW</p>
          </div>

          {cart.length > 0 ? (
            <>
              <div className="space-y-2 mb-10">
                {cart.map(item => (
                  <CartItem key={item.cartId} item={item} onRemove={removeFromCart} />
                ))}
              </div>
              
              <div className="border-t-4 border-double border-black pt-6 flex justify-between items-end mb-12">
                <span className="text-sm font-black tracking-widest uppercase">Total Investment</span>
                <span className="text-5xl font-normal tracking-tighter">${total.toFixed(2)}</span>
              </div>

              <Link to="/checkout" className="w-full bg-black text-white py-6 flex items-center justify-center gap-4 hover:invert transition-all group">
                <span className="font-black tracking-[0.4em]">PROCEED TO CHECKOUT</span>
                <ArrowRight size={20} className="group-hover:translate-x-2 transition-transform" />
              </Link>

              {/* PAIR WITH UPSELL */}
              {pairFonts.length > 0 && (
                <div className="mt-10 pt-8 border-t border-black/20">
                  <span className="text-[10px] font-black uppercase tracking-[0.25em] text-[#FF5C00] block mb-4">
                    Pair With Another Typeface
                  </span>
                  <div className="space-y-2.5">
                    {pairFonts.map((f) => (
                      <div key={f.id} className="flex items-center justify-between gap-3 p-3 border border-black bg-neutral-50">
                        <Link
                          to={`/font/${getFontSlug(f)}`}
                          className="text-left hover:text-[#FF5C00] transition-colors"
                        >
                          <span className="block text-sm font-black uppercase tracking-tight">{f.name}</span>
                          <span className="block text-[10px] font-mono text-black/50">From ${f.price || 25}</span>
                        </Link>
                        <button
                          type="button"
                          onClick={() => openConfigurator({ ...f, trialFileUrl: f.trial_file_url, directCheckout: false })}
                          className="px-3 py-1.5 border border-black text-[9px] font-black uppercase tracking-widest flex items-center gap-1 hover:bg-black hover:text-white transition-colors shrink-0 cursor-pointer"
                        >
                          <Plus size={11} /> Add
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </>
          ) : (
            <div className="text-center py-20">
              <p className="text-gray-400 mb-6 uppercase tracking-widest">Your cart is empty</p>
              <Link to="/fonts" className="border border-black px-6 py-2 font-bold hover:bg-black hover:text-white transition-all uppercase text-xs">Browse Fonts</Link>
            </div>
          )}
        </div>

        {/* Lubang karcis bawah */}
        <div className="absolute bottom-0 left-0 w-full z-20 rotate-180 flex">
          <TicketEdges />
        </div>
      </div>
    </div>
  );
};

export default CartPage;