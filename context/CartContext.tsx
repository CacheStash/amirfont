import { safeLocal } from '../lib/safeStorage';
import React, { createContext, useContext, useState, useEffect } from 'react';
import { supabase } from '../lib/supabase'; // Pastikan path ke client supabase benar

const CART_STORAGE_KEY = 'subqi_cart_v1';
const PROMO_STORAGE_KEY = 'subqi_pending_promo_v1';

export interface CartItem {
  cartId: string; // ID unik untuk setiap baris di keranjang
  id: string; // FIXED: Tambahkan ID (UUID database) ke interface agar tidak error
  fontId: string; // Ini tetap ada sebagai nama font/slug
  name: string;
  price: number;
  tier: string;
  usages: string[];
  font_files: string[];
  webTierLabel?: string;
  metadata?: {
    mpv?: string;
  };
  hasTrial?: boolean;
  trialFileUrl?: string;
}

interface CartContextType {
  cart: CartItem[];
  addToCart: (item: CartItem) => void;
  removeFromCart: (cartId: string) => void;
  clearCart: () => void;
  cartCount: number;
  
  // Modal Control
  isModalOpen: boolean;
  selectedFont: any | null;
  openConfigurator: (font: any) => void;
  closeConfigurator: () => void;

  // New Validation Logic
  checkExistingTrials: (email: string) => Promise<string[]>;

  // 1-Click Promo Auto-Apply
  pendingPromoCode: string | null;
  setPendingPromoCode: (code: string | null) => void;
}

const CartContext = createContext<CartContextType | undefined>(undefined);

function readCart(): CartItem[] {
  try {
    const items = JSON.parse(safeLocal.getItem(CART_STORAGE_KEY) ?? '[]');
    if (Array.isArray(items) && items.every(item => typeof item?.cartId === 'string')) return items;
    console.warn('Invalid cart data');
  } catch (error) { console.warn('Cannot parse cart', error); }
  return [];
}

export const CartProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [cart, setCart] = useState(readCart);
  const current = React.useRef(cart);
  function updateCart(next: CartItem[]) {
    current.current = next;
    setCart(next);
    safeLocal.setItem(CART_STORAGE_KEY, JSON.stringify(next));
  }
  const [pendingPromoCode, setPendingPromoCodeState] = useState(() => safeLocal.getItem(PROMO_STORAGE_KEY));
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [selectedFont, setSelectedFont] = useState<any>(null);

  useEffect(() => {
    function sync({ key }: StorageEvent) {
      if (key !== null && key !== CART_STORAGE_KEY && key !== PROMO_STORAGE_KEY) return;
      safeLocal.invalidate(key);
      if (!key || key === CART_STORAGE_KEY) setCart(current.current = readCart());
      if (!key || key === PROMO_STORAGE_KEY) setPendingPromoCodeState(safeLocal.getItem(PROMO_STORAGE_KEY));
    }
    window.addEventListener('storage', sync);
    return () => window.removeEventListener('storage', sync);
  }, []);

  const setPendingPromoCode = (code: string | null) => {
    const clean = code ? code.trim().toUpperCase() : null;
    setPendingPromoCodeState(clean);
    if (clean) safeLocal.setItem(PROMO_STORAGE_KEY, clean);
    else safeLocal.removeItem(PROMO_STORAGE_KEY);
  };

  const openConfigurator = (font: any) => {
    // Gunakan spread operator untuk memastikan state mendapat objek baru 
    // termasuk membawa properti initialOption jika ada.
    setSelectedFont({ ...font });
    setIsModalOpen(true);
  };

  const closeConfigurator = () => {
    setIsModalOpen(false);
    setSelectedFont(null);
  };

  const addToCart = (item: CartItem) => {
    updateCart([...current.current, item]);
    closeConfigurator();
  };

  const removeFromCart = (cartId: string) => {
    updateCart(current.current.filter(item => item.cartId !== cartId));
  };

  const clearCart = () => {
    updateCart([]);
  };

  /**
   * FUNGSI BARU: Mengecek riwayat klaim trial user berdasarkan email
   * Mengembalikan array font_id yang sudah pernah diklaim.
   */
  const checkExistingTrials = React.useCallback(async (email: string): Promise<string[]> => {
    if (!email) return [];
    try {
      // 1. Dapatkan user_id dari email via tabel fontbuyer
      const { data: userData, error: userError } = await supabase
        .from('fontbuyer')
        .select('id')
        .eq('email', email)
        .maybeSingle();
        
      if (userError) throw userError;
      if (!userData) return [];

      // 2. Ambil daftar font_id yang sudah pernah diklaim sebagai trial
      const { data: history, error: historyError } = await supabase
        .from('font_history')
        .select('font_id')
        .eq('user_id', userData.id)
        .eq('download_type', 'trial');

      if (historyError) throw historyError;
      return history ? history.map(h => h.font_id) : [];
    } catch (err) {
      console.error("TRIAL_CHECK_ERROR:", err);
      throw new Error("Unable to verify trial history. Please try again.");
    }
  }, []);

  return (
    <CartContext.Provider value={{ 
      cart, addToCart, removeFromCart, clearCart, cartCount: cart.length, 
      isModalOpen, selectedFont, openConfigurator, closeConfigurator,
      checkExistingTrials, // Register fungsi baru ke provider
      pendingPromoCode, setPendingPromoCode
    }}>
      {children}
    </CartContext.Provider>
  );
};

export const useCart = () => {
  const context = useContext(CartContext);
  if (!context) throw new Error('useCart must be used within CartProvider');
  return context;
};