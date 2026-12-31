import { useOperation } from '../lib/useOperation';
import { useClipboard } from '../lib/useClipboard';
import React, { useState, useRef } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { ArrowUpRight, Check, Copy, ArrowRight } from 'lucide-react';
import { supabase } from '../lib/supabase';
import { useInViewOnce } from '../hooks/useScrollProgress';
import { SlotRollText } from './editorial/SlotRollText';

const Footer: React.FC = () => {
  const { pathname } = useLocation();
  const isDashboardRoute =
    pathname.startsWith('/backstage') ||
    pathname.startsWith('/admin') ||
    pathname.startsWith('/user/dashboard');
  const [email, setEmail] = useState('');
  const [status, setStatus] = useState<'idle' | 'loading' | 'success' | 'error'>('idle');
  const [copied, copy] = useClipboard(2200);
  const newsletter = useOperation();
  const [emailHovered, setEmailHovered] = useState(false);
  const [emailLoopFlip, setEmailLoopFlip] = useState(false);
  const footerRef = useRef<HTMLElement | null>(null);
  const footerInView = useInViewOnce(footerRef, 0.15);

  React.useEffect(() => {
    const id = window.setInterval(() => {
      setEmailLoopFlip((prev) => !prev);
    }, 2800);
    return () => window.clearInterval(id);
  }, []);

  const CONTACT_EMAIL = 'subqistudio@gmail.com';

  const handleSubscribe = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = email.trim().toLowerCase();
    if (!cleaned || !cleaned.includes('@')) return;
    const op = newsletter.start();
    if (!op) return;
    setStatus('loading');
    try {
      const { error } = await op.wait(supabase
        .from('fontsubscribers')
        .upsert({ email: cleaned, source: 'footer_subscription', status: 'active' }, { onConflict: 'email' }).abortSignal(op.signal));
      if (!op.current()) return;
      if (error) throw error;
      setStatus('success');
      setEmail('');
    } catch (error) {
      if (!op.current()) return;
      console.warn('Newsletter subscription', error);
      setStatus('error');
    } finally { op.finish(); }
  };

  const handleCopyEmail = () => copy(CONTACT_EMAIL);

  const indexLinks = [
    { label: 'Fonts', to: '/fonts' },
    { label: 'Freebies', to: '/freebies' },
    { label: 'Blog', to: '/blog' },
    { label: 'Canvas', to: '/canvas' },
    { label: 'License', to: '/license' },
    { label: 'Affiliate', to: '/affiliate' },
    { label: 'FAQ', to: '/faq' },
    { label: 'Policy', to: '/policy' },
    { label: 'Contact', to: '/contact' },
  ];

  return (
    <footer
      ref={footerRef}
      id="contact"
      className="bg-[#0d0d0c] text-[#f2f0ea] border-t border-[#282724] relative z-10 overflow-hidden"
    >
      <div className={`w-full max-w-[1680px] mx-auto px-5 sm:px-8 lg:px-12 pb-12 ${isDashboardRoute ? 'pt-6' : 'pt-20 sm:pt-28'}`}>
        {/* MONUMENTAL "LET'S TALK" SLOT-ROLL CTA (Hidden on Admin & Buyer Dashboards) */}
        {!isDashboardRoute && (
        <div id="lets-talk" className="flex flex-col items-center text-center pb-16 sm:pb-24 border-b border-[#282724] scroll-mt-24">
          <p className="inline-flex items-center gap-2.5 font-mono-tech text-xs sm:text-sm text-[#8a877e] mb-6 max-w-xl">
            <span className="inline-block w-2 h-2 rounded-full bg-[#4d88ff] shrink-0" />
            <span>Not sure about licensing, over budget, or want to chat directly?</span>
          </p>

          <button
            type="button"
            onClick={handleCopyEmail}
            aria-label="Let's Talk — Copy Subqi Studio Email"
            className={`group relative inline-block overflow-hidden h-[1.02em] text-[clamp(3.4rem,13vw,12.5rem)] font-semibold leading-[1.02] tracking-[-0.04em] uppercase select-none cursor-pointer transition-all duration-700 ease-[cubic-bezier(0.22,1,0.36,1)] ${
              footerInView ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-10'
            }`}
          >
            <span className="block transition-transform duration-500 ease-[cubic-bezier(0.83,0,0.17,1)] group-hover:-translate-y-1/2">
              <span className="block h-[1.02em]">
                <span className="text-[#f2f0ea]">LET&apos;S </span>
                <span className="text-[#4d88ff]">TALK</span>
              </span>
              <span className="block h-[1.02em] text-[#4d88ff]" aria-hidden="true">
                LET&apos;S TALK
              </span>
            </span>
          </button>

          <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
            {/* 1. EMAIL US <-> COPY EMAIL LOOP BUTTON (Locks on Copy Email while hovered) */}
            <button
              type="button"
              onClick={handleCopyEmail}
              onMouseEnter={() => setEmailHovered(true)}
              onMouseLeave={() => setEmailHovered(false)}
              className="group h-11 px-6 bg-[#4d88ff] text-[#0a0a0a] hover:bg-[#6c9eff] font-mono-tech text-xs font-semibold uppercase tracking-wider inline-flex items-center justify-center transition-colors cursor-pointer min-w-[238px]"
            >
              <span className="relative block overflow-hidden h-[1.35em] leading-[1.35em]">
                <span
                  className={`block transition-transform duration-500 ease-[cubic-bezier(0.83,0,0.17,1)] ${
                    emailHovered || copied || emailLoopFlip ? '-translate-y-1/2' : 'translate-y-0'
                  }`}
                >
                  <span className="flex items-center justify-center gap-2 h-[1.35em]">
                    <ArrowUpRight size={14} />
                    <span>Email Us</span>
                  </span>
                  <span className="flex items-center justify-center gap-2 h-[1.35em] normal-case tracking-normal">
                    {copied ? <Check size={14} /> : <Copy size={13} />}
                    <span>{copied ? 'Email Copied!' : CONTACT_EMAIL}</span>
                  </span>
                </span>
              </span>
            </button>

            {/* 2. EXPLORE FONTS BUTTON */}
            <Link
              to="/fonts"
              className="group h-11 px-6 border border-[#282724] bg-[#151513] text-[#f2f0ea] hover:border-[#4d88ff] font-mono-tech text-xs font-semibold uppercase tracking-wider inline-flex items-center gap-2 transition-colors"
            >
              <SlotRollText text="Explore Fonts" hoverColorClass="text-[#4d88ff]" />
              <ArrowUpRight size={14} />
            </Link>
          </div>
        </div>
        )}

        {/* FOOTER COLUMNS */}
        <div className="grid grid-cols-1 md:grid-cols-12 gap-10 py-14 border-b border-[#282724]">
          {/* BRAND & NEWSLETTER */}
          <div className="md:col-span-5 space-y-5">
            <Link to="/" className="inline-block">
              <img src="/Logo.png" alt="Subqi Studio" className="h-6 w-auto invert brightness-200" />
            </Link>
            <p className="text-sm text-[#a5a298] leading-relaxed max-w-sm">
              Independent type foundry crafting contemporary display, editorial, layered, and variable typefaces engineered for brand systems worldwide.
            </p>

            <form onSubmit={handleSubscribe} className="flex flex-col sm:flex-row gap-2 max-w-md pt-2">
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
                placeholder="Enter email for new releases & offers"
                className="w-full sm:flex-1 min-w-0 h-11 min-h-[44px] px-4 bg-[#151513] border border-[#282724] focus:border-[#4d88ff] text-xs font-mono-tech text-[#f2f0ea] placeholder:text-[#7d7a72] outline-none"
              />
              <button
                type="submit"
                disabled={status === 'loading'}
                className="group h-11 px-5 bg-[#f2f0ea] text-[#0d0d0c] hover:bg-[#4d88ff] font-mono-tech text-xs font-semibold uppercase tracking-wider inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer shrink-0"
              >
                <SlotRollText text={status === 'success' ? 'Subscribed' : 'Join'} />
                <ArrowRight size={13} />
              </button>
            </form>
            {status === 'error' && <p role="alert">Could not subscribe. Please try again.</p>}
            {status === 'success' && (
              <p className="text-xs font-mono-tech text-[#4d88ff]">Subscribed to Subqi Studio releases.</p>
            )}
          </div>

          {/* INDEX MENU (MATCHES NAVBAR) */}
          <div className="md:col-span-3 space-y-4">
            <span className="font-mono-tech text-[11px] uppercase tracking-[0.2em] text-[#7d7a72] block">
              Index
            </span>
            <ul className="space-y-2.5 font-mono-tech text-xs uppercase tracking-wider">
              {indexLinks.map((item) => (
                <li key={item.to}>
                  <Link
                    to={item.to}
                    className="group inline-flex items-center gap-2 text-[#a5a298] hover:text-[#f2f0ea] transition-colors"
                  >
                    <SlotRollText text={item.label} hoverColorClass="text-[#4d88ff]" />
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          {/* TOOLS & LAB */}
          <div className="md:col-span-2 space-y-4">
            <span className="font-mono-tech text-[11px] uppercase tracking-[0.2em] text-[#7d7a72] block">
              Tools
            </span>
            <ul className="space-y-2.5 font-mono-tech text-xs uppercase tracking-wider">
              <li>
                <a href="https://canvas.subqi.com" target="_blank" rel="noopener noreferrer" className="group inline-flex items-center gap-1.5 text-[#a5a298] hover:text-[#f2f0ea]">
                  <SlotRollText text="FontCanvas" hoverColorClass="text-[#4d88ff]" />
                </a>
              </li>
              <li>
                <a href="https://fontshift.subqi.com" target="_blank" rel="noopener noreferrer" className="group inline-flex items-center gap-1.5 text-[#a5a298] hover:text-[#f2f0ea]">
                  <SlotRollText text="FontShift" hoverColorClass="text-[#4d88ff]" />
                </a>
              </li>
              <li>
                <a href="https://fontopsy.subqi.com" target="_blank" rel="noopener noreferrer" className="group inline-flex items-center gap-1.5 text-[#a5a298] hover:text-[#f2f0ea]">
                  <SlotRollText text="Fontopsy" hoverColorClass="text-[#4d88ff]" />
                </a>
              </li>
            </ul>
          </div>

          {/* STUDIO INFO */}
          <div className="md:col-span-2 space-y-4">
            <span className="font-mono-tech text-[11px] uppercase tracking-[0.2em] text-[#7d7a72] block">
              Studio
            </span>
            <div className="space-y-2 text-xs text-[#a5a298] font-mono-tech leading-relaxed">
              <p>Yogyakarta, Indonesia</p>
              <p>Payments: PayPal · Visa · Mastercard</p>
              <p className="text-[#7d7a72]">Direct Commercial Licensing</p>
            </div>
          </div>
        </div>

        {/* BOTTOM COPYRIGHT */}
        <div className="pt-8 flex flex-col sm:flex-row items-center justify-between gap-4 font-mono-tech text-[11px] text-[#7d7a72]">
          <p>© {new Date().getFullYear()} Subqi Studio. All rights reserved.</p>
          <p>Independent Type Foundry</p>
        </div>
      </div>
    </footer>
  );
};

export default Footer;
