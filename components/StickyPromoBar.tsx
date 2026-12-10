import React, { useState, useMemo } from 'react';
import { useLocation } from 'react-router-dom';
import { Tag, Check, Copy, X } from 'lucide-react';
import { getActiveStorePromo } from '../utils/promoSchedule';
import { useCart } from '../context/CartContext';

const StickyPromoBar: React.FC = () => {
  const { pathname } = useLocation();
  const { setPendingPromoCode, pendingPromoCode } = useCart();
  const [dismissed, setDismissed] = useState(false);
  const [copied, setCopied] = useState(false);

  const promo = useMemo(() => getActiveStorePromo(), []);

  const isHiddenRoute =
    pathname.startsWith('/backstage') ||
    pathname.startsWith('/admin') ||
    pathname.startsWith('/checkout') ||
    pathname.startsWith('/user/receipt');

  if (dismissed || isHiddenRoute) return null;

  const isApplied = pendingPromoCode === promo.code;

  const handleApplyAndCopy = () => {
    setPendingPromoCode(promo.code);
    try {
      navigator.clipboard.writeText(promo.code);
    } catch (_) {}
    setCopied(true);
    setTimeout(() => setCopied(false), 2400);
  };

  return (
    <div
      className="fixed bottom-5 right-5 z-40 max-w-[calc(100vw-2.5rem)] sm:max-w-sm print:hidden"
      role="region"
      aria-label="Active Store Offer"
    >
      <div className="bg-[#FFE500] border-2 border-black shadow-[4px_4px_0px_#000] px-3.5 py-2.5 text-black flex items-center gap-3">
        <div className="shrink-0 w-8 h-8 bg-black text-[#FFE500] flex items-center justify-center">
          <Tag size={14} />
        </div>

        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="text-[10px] font-black uppercase tracking-wider text-black">
              {promo.discountPercent}% OFF · {promo.title}
            </span>
            <span className="text-[9px] font-mono font-bold uppercase text-black/65">
              {promo.endsLabel}
            </span>
          </div>
          <p className="text-[11px] font-sans font-bold text-black/85 leading-snug mt-0.5 truncate">
            All fonts &amp; commercial licenses · Code <strong className="font-mono">{promo.code}</strong>
          </p>
        </div>

        <button
          type="button"
          onClick={handleApplyAndCopy}
          className="shrink-0 px-2.5 py-1.5 bg-black text-white text-[9px] font-black uppercase tracking-widest hover:bg-[#FF5C00] hover:text-black border border-black transition-colors flex items-center gap-1 cursor-pointer"
          title="Copy code and auto-apply at checkout"
        >
          {copied || isApplied ? (
            <>
              <Check size={11} /> {copied ? 'Applied' : 'Active'}
            </>
          ) : (
            <>
              <Copy size={11} /> Apply
            </>
          )}
        </button>

        <button
          type="button"
          onClick={() => setDismissed(true)}
          className="shrink-0 p-1 text-black/60 hover:text-black transition-colors cursor-pointer"
          aria-label="Dismiss offer"
        >
          <X size={13} />
        </button>
      </div>
    </div>
  );
};

export default StickyPromoBar;
