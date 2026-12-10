import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Tag, Check, Copy, ArrowRight } from 'lucide-react';
import { getActiveStorePromo } from '../utils/promoSchedule';
import { useCart } from '../context/CartContext';

const HomePromoSection: React.FC = () => {
  const promo = useMemo(() => getActiveStorePromo(), []);
  const { setPendingPromoCode, pendingPromoCode } = useCart();
  const [copied, setCopied] = useState(false);

  const isApplied = pendingPromoCode === promo.code;

  const handleApply = () => {
    setPendingPromoCode(promo.code);
    try {
      navigator.clipboard.writeText(promo.code);
    } catch (_) {}
    setCopied(true);
    setTimeout(() => setCopied(false), 2400);
  };

  return (
    <section className="w-full border-b border-black bg-[#FFE500] text-black px-6 md:px-12 py-12 md:py-16">
      <div className="max-w-7xl mx-auto flex flex-col lg:flex-row items-start lg:items-center justify-between gap-8">
        <div className="space-y-2.5 max-w-2xl">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 bg-black text-[#FFE500] px-2.5 py-1 text-[10px] font-black uppercase tracking-widest">
              <Tag size={12} /> {promo.title}
            </span>
            <span className="text-[10px] font-mono font-bold uppercase px-2.5 py-1 border border-black bg-white">
              {promo.endsLabel}
            </span>
          </div>

          <h2 className="text-3xl md:text-5xl font-black uppercase tracking-tight leading-[0.95]">
            {promo.discountPercent}% OFF EVERY FONT &amp; COMMERCIAL LICENSE
          </h2>

          <p className="text-sm md:text-base font-sans font-medium text-black/85 leading-relaxed">
            Use code <strong className="font-mono font-black">{promo.code}</strong> at checkout. Works on Desktop, Web, Logo &amp; Branding, Broadcast, and Corporate licenses — stackable with multi-license bundle discounts.
          </p>
        </div>

        <div className="flex flex-col sm:flex-row lg:flex-col items-stretch sm:items-center lg:items-end gap-3 w-full lg:w-auto shrink-0">
          <div className="flex items-center gap-3 border-2 border-black bg-white px-4 py-2.5 justify-between shadow-[3px_3px_0px_#000]">
            <span className="font-mono text-sm font-black tracking-[0.2em]">
              {promo.code}
            </span>
            <button
              type="button"
              onClick={handleApply}
              className="px-3.5 py-1.5 bg-black text-white text-[10px] font-black uppercase tracking-widest hover:bg-[#FF5C00] hover:text-black border border-black transition-colors inline-flex items-center gap-1.5 cursor-pointer"
            >
              {copied || isApplied ? (
                <>
                  <Check size={12} /> {copied ? 'Applied' : 'Active'}
                </>
              ) : (
                <>
                  <Copy size={12} /> Copy &amp; Apply
                </>
              )}
            </button>
          </div>

          <Link
            to="/fonts"
            className="bg-black text-white px-6 py-3 text-[11px] font-black uppercase tracking-widest border-2 border-black hover:bg-white hover:text-black transition-colors inline-flex items-center justify-center gap-2"
          >
            Shop All Fonts <ArrowRight size={14} />
          </Link>
        </div>
      </div>
    </section>
  );
};

export default HomePromoSection;
