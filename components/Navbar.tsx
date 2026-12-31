import React, { useState, useEffect } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { Menu, X, Search, ArrowRight, ShoppingCart, ChevronDown, Sun, Moon, User as UserIcon } from 'lucide-react';
import { useCart } from '../context/CartContext';
import { useTheme } from '../context/ThemeContext';
import { supabase } from '../lib/supabase';
import { User } from '@supabase/supabase-js';
import { createMetricSyncTicket, openFontopsyWithAuth } from '../lib/fontopsySession';
import { openCanvasWithSession } from '../lib/canvasSession';
import StickyPromoBar from './StickyPromoBar';
import { SlotRollText } from './editorial/SlotRollText';

interface NavbarProps {
  onStateChange?: (isActive: boolean) => void;
}

const resolvePreviewUrl = (filename: string) => {
  if (!filename) return null;
  if (filename.startsWith('http')) return filename;
  return `/api/images/${filename}`;
};

const Navbar: React.FC<NavbarProps> = ({ onStateChange }) => {
  const [isOpen, setIsOpen] = useState(false);
  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [suggestions, setSuggestions] = useState<any[]>([]);
  const [isSearching, setIsSearching] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [isAdmin, setIsAdmin] = useState(false);
  const [isToolsOpen, setIsToolsOpen] = useState(false);

  const location = useLocation();
  const { cartCount } = useCart();
  const { dark, toggleTheme } = useTheme();

  const menuItems = [
    { label: 'Fonts', to: '/fonts' },
    { label: 'Freebies', to: '/freebies' },
    { label: 'Blog', to: '/blog' },
    { label: 'Canvas', to: '/canvas', badge: 'BETA' },
    { label: 'License', to: '/license' },
    { label: 'FAQ', to: '/faq' },
    { label: 'Affiliate', to: '/affiliate' },
    { label: 'Contact', to: '/contact' },
  ];

  const drawerLinks = [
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

  const toolLinks = [
    { name: 'Canvas', href: 'https://canvas.subqi.com', badge: 'BETA', isFontopsy: false },
    { name: 'FontShift', href: 'https://fontshift.subqi.com', badge: 'FREE', isFontopsy: false },
    {
      name: 'Fontopsy',
      href: isAdmin
        ? `https://fontopsy.subqi.com?metrics_sync=${createMetricSyncTicket()}`
        : 'https://fontopsy.subqi.com',
      badge: 'FREE',
      isFontopsy: true,
    },
  ];

  useEffect(() => {
    const checkAdmin = async (u: User | null) => {
      if (!u) {
        setIsAdmin(false);
        return;
      }
      try {
        const { data } = await supabase
          .from('fontadmin')
          .select('id')
          .eq('id', u.id)
          .maybeSingle();
        setIsAdmin(!!data);
      } catch {
        setIsAdmin(false);
      }
    };

    supabase.auth.getSession().then(({ data: { session } }) => {
      const currentUser = session?.user ?? null;
      setUser(currentUser);
      checkAdmin(currentUser);
    });

    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event: string, session: any) => {
      const currentUser = session?.user ?? null;
      setUser(currentUser);
      checkAdmin(currentUser);
    });

    return () => subscription.unsubscribe();
  }, []);

  const handleLogout = async () => {
    await supabase.auth.signOut();
    setIsOpen(false);
  };

  const handleSearch = async (query: string) => {
    setSearchQuery(query);
    const cleanQuery = query.trim().toLowerCase();
    if (cleanQuery === '/godmode') {
      setSearchQuery('');
      setSuggestions([]);
      setIsSearchOpen(false);
      window.dispatchEvent(new CustomEvent('open-admin-auth'));
      return;
    }
    if (query.length < 2) {
      setSuggestions([]);
      return;
    }

    setIsSearching(true);
    try {
      const { data, error } = await supabase
        .from('v_global_search')
        .select('*')
        .ilike('search_text', `%${query}%`)
        .order('type', { ascending: true })
        .limit(10);

      if (error) throw error;
      setSuggestions(data || []);
    } catch (err) {
      console.error('Search Fail:', err);
    } finally {
      setIsSearching(false);
    }
  };

  useEffect(() => {
    if (!isSearchOpen) {
      setSearchQuery('');
      setSuggestions([]);
    }
  }, [isSearchOpen]);

  useEffect(() => {
    if (onStateChange) {
      onStateChange(isOpen || isSearchOpen);
    }
  }, [isOpen, isSearchOpen, onStateChange]);

  useEffect(() => {
    setIsOpen(false);
    setIsSearchOpen(false);
  }, [location]);

  return (
    <>
    <nav
      style={{ backgroundColor: 'var(--navbar-bg)' }}
      className="w-full sticky top-0 z-[100] backdrop-blur-xl text-[var(--ink)] transition-colors duration-200"
    >
      <div className="border-b border-[var(--rule)]">
        <div className="w-full max-w-[1680px] mx-auto px-4 sm:px-8 lg:px-12 h-16 flex items-center justify-between gap-2 sm:gap-4">
          {/* LEFT: Mobile Menu Trigger + Subqi Studio Logo */}
          <div className="flex items-center gap-2.5 sm:gap-3 shrink-0 min-w-0">
            <button
              type="button"
              onClick={() => {
                setIsOpen(!isOpen);
                if (!isOpen) setIsSearchOpen(false);
              }}
              className="lg:hidden w-9 h-9 shrink-0 border border-[var(--rule)] bg-[var(--surface)] hover:border-[var(--ink)] flex items-center justify-center transition-colors cursor-pointer"
              aria-label="Toggle navigation menu"
            >
              {isOpen ? <X size={18} /> : <Menu size={18} />}
            </button>

            <Link
              to="/"
              className="group inline-flex items-center gap-2.5 text-[var(--ink)] shrink-0"
              aria-label="Subqi Studio Home"
            >
              <img
                src="/Logo.png"
                alt="Subqi Studio"
                className={`h-4 sm:h-6 w-auto object-contain transition-all duration-300 group-hover:blur-[1.5px] group-hover:opacity-75 ${dark ? 'invert brightness-200' : ''}`}
              />
            </Link>
          </div>

          {/* CENTER: Desktop Navigation Links with Speedometer SlotRollText */}
          <div className="hidden lg:flex items-center gap-7 font-mono-tech text-xs uppercase tracking-[0.12em]">
            {menuItems.map((item) => {
              const isActive = location.pathname === item.to || (item.to === '/fonts' && location.pathname.startsWith('/font/'));
              return (
                <Link
                  key={item.to}
                  to={item.to}
                  className={`group inline-flex items-center gap-1.5 transition-colors ${
                    isActive ? 'text-[var(--accent)]' : 'text-[var(--ink-secondary)] hover:text-[var(--ink)]'
                  }`}
                >
                  <SlotRollText text={item.label} hoverColorClass="text-[var(--accent)]" />
                  {item.badge && (
                    <span className="text-[9px] px-1.5 py-0.5 bg-[var(--accent-soft)] text-[var(--accent)] font-medium tracking-wider">
                      {item.badge}
                    </span>
                  )}
                </Link>
              );
            })}

            {/* TOOLS DROPDOWN */}
            <div
              className="relative"
              onMouseEnter={() => setIsToolsOpen(true)}
              onMouseLeave={() => setIsToolsOpen(false)}
            >
              <button
                type="button"
                onClick={() => setIsToolsOpen((prev) => !prev)}
                className="group inline-flex items-center gap-1 text-[var(--ink-secondary)] hover:text-[var(--ink)] transition-colors cursor-pointer uppercase"
              >
                <SlotRollText text="Tools" hoverColorClass="text-[var(--accent)]" />
                <ChevronDown size={12} className={`transition-transform duration-200 ${isToolsOpen ? 'rotate-180' : ''}`} />
              </button>

              {isToolsOpen && (
                <div className="absolute top-full left-0 pt-2 z-[150]">
                  <div className="w-52 bg-[var(--surface)] border border-[var(--rule)] shadow-2xl p-1.5 flex flex-col gap-1">
                    {toolLinks.map((tool) => (
                      <a
                        key={tool.name}
                        href={tool.href}
                        target="_blank"
                        rel="noopener noreferrer"
                        onClick={(e) => {
                          if (tool.isFontopsy) {
                            e.preventDefault();
                            void openFontopsyWithAuth();
                          } else if (tool.name === 'Canvas') {
                            e.preventDefault();
                            openCanvasWithSession(tool.href);
                          }
                        }}
                        className="group px-3 py-2 hover:bg-[var(--surface-subtle)] flex items-center justify-between text-[11px] font-mono-tech text-[var(--ink)] transition-colors"
                      >
                        <SlotRollText text={tool.name} hoverColorClass="text-[var(--accent)]" />
                        <span className="text-[9px] px-1.5 py-0.5 bg-[var(--accent-soft)] text-[var(--accent)]">
                          {tool.badge}
                        </span>
                      </a>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* RIGHT: Search, Light/Dark Toggle, Cart, Account (left -> right) */}
          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            {/* 1. SEARCH */}
            <button
              type="button"
              onClick={() => {
                setIsSearchOpen(!isSearchOpen);
                if (!isSearchOpen) setIsOpen(false);
              }}
              className="w-9 h-9 border border-[var(--rule)] bg-[var(--surface)] hover:border-[var(--ink)] text-[var(--ink)] flex items-center justify-center transition-colors cursor-pointer"
              aria-label="Search fonts"
            >
              {isSearchOpen ? <X size={16} /> : <Search size={16} />}
            </button>

            {/* 2. LIGHT / DARK THEME TOGGLE */}
            <button
              type="button"
              onClick={toggleTheme}
              className="w-9 h-9 border border-[var(--rule)] bg-[var(--surface)] hover:border-[var(--ink)] text-[var(--ink)] flex items-center justify-center transition-colors cursor-pointer"
              aria-label={dark ? 'Switch to light mode' : 'Switch to dark mode'}
              title={dark ? 'Switch to light mode' : 'Switch to dark mode'}
            >
              {dark ? <Sun size={15} /> : <Moon size={15} />}
            </button>

            {/* 3. CART */}
            <Link
              to="/cart"
              className="relative w-9 h-9 border border-[var(--rule)] bg-[var(--surface)] hover:border-[var(--ink)] text-[var(--ink)] flex items-center justify-center transition-colors"
              aria-label="Shopping Cart"
            >
              <ShoppingCart size={16} />
              {cartCount > 0 && (
                <span className="absolute -top-1.5 -right-1.5 min-w-[18px] h-[18px] px-1 bg-[var(--accent)] text-[var(--on-accent)] text-[10px] font-mono-tech font-semibold flex items-center justify-center">
                  {cartCount}
                </span>
              )}
            </Link>

            {/* 4. ACCOUNT / LOGIN (FAR RIGHT — Compact People Icon on Mobile, Text on Desktop) */}
            <div className="relative group/acc">
              {user ? (
                <>
                  <Link
                    to={isAdmin ? '/backstage' : '/user/dashboard'}
                    aria-label="Account"
                    className="group w-9 sm:w-auto h-9 px-0 sm:px-3 border border-[var(--rule)] bg-[var(--surface)] hover:border-[var(--ink)] text-[11px] font-mono-tech uppercase tracking-wider text-[var(--ink)] flex items-center justify-center cursor-pointer transition-colors"
                  >
                    <UserIcon size={16} className="sm:hidden" />
                    <span className="hidden sm:inline-flex">
                      <SlotRollText text="Account" hoverColorClass="text-[var(--accent)]" />
                    </span>
                  </Link>
                  <div className="absolute top-full right-0 pt-1.5 hidden group-hover/acc:block z-[150]">
                    <div className="w-48 bg-[var(--surface)] border border-[var(--rule)] shadow-2xl divide-y divide-[var(--rule)] font-mono-tech text-xs uppercase">
                      <Link
                        to={isAdmin ? '/backstage' : '/user/dashboard'}
                        className="group flex items-center justify-between px-4 py-3 hover:bg-[var(--surface-subtle)] text-[var(--ink)] transition-colors"
                      >
                        <SlotRollText text={isAdmin ? 'Backstage' : 'Dashboard'} hoverColorClass="text-[var(--accent)]" />
                        <ArrowRight size={13} className="text-[var(--ink-muted)]" />
                      </Link>
                      <button
                        type="button"
                        onClick={handleLogout}
                        className="group w-full flex items-center justify-between px-4 py-3 hover:bg-[var(--surface-subtle)] text-[var(--ink)] transition-colors text-left cursor-pointer"
                      >
                        <SlotRollText text="Logout" hoverColorClass="text-red-400" />
                        <ArrowRight size={13} className="text-[var(--ink-muted)]" />
                      </button>
                    </div>
                  </div>
                </>
              ) : (
                <Link
                  to="/user/auth"
                  aria-label="Login"
                  className="group w-9 sm:w-auto h-9 px-0 sm:px-3.5 border border-[var(--rule)] bg-[var(--surface)] hover:border-[var(--ink)] text-[11px] font-mono-tech uppercase tracking-wider text-[var(--ink)] inline-flex items-center justify-center transition-colors"
                >
                  <UserIcon size={16} className="sm:hidden" />
                  <span className="hidden sm:inline-flex">
                    <SlotRollText text="Login" hoverColorClass="text-[var(--accent)]" />
                  </span>
                </Link>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* INLINE SEARCH PANEL (ABOVE STICKY PROMO BAR SO PROMO SITS CLEANLY UNDERNEATH SEARCH) */}
      {isSearchOpen && (
        <div className="w-full bg-[var(--surface-opaque)] backdrop-blur-xl border-b border-[var(--rule)] font-sans">
          <div className="w-full max-w-[1680px] mx-auto px-5 sm:px-8 lg:px-12 py-6 space-y-4">
            <div className="relative border-b border-[var(--rule)] focus-within:border-[var(--accent)] pb-3 flex items-center gap-3 transition-colors">
              <Search size={18} className="text-[var(--accent)] shrink-0" />
              <input
                type="text"
                autoFocus
                value={searchQuery}
                onChange={(e) => handleSearch(e.target.value)}
                placeholder="Search typefaces, styles, or pages..."
                className="w-full bg-transparent text-xl sm:text-2xl font-sans font-medium tracking-[-0.02em] text-[var(--ink)] placeholder:text-[var(--ink-muted)] outline-none"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => handleSearch('')}
                  className="text-xs font-mono-tech uppercase text-[var(--ink-muted)] hover:text-[var(--ink)] cursor-pointer shrink-0"
                >
                  Clear
                </button>
              )}
              <button
                type="button"
                onClick={() => setIsSearchOpen(false)}
                className="p-1.5 border border-[var(--rule)] hover:border-[var(--ink)] text-[var(--ink-muted)] hover:text-[var(--ink)] cursor-pointer shrink-0"
                aria-label="Close search"
              >
                <X size={14} />
              </button>
            </div>

            {isSearching && (
              <p className="font-mono-tech text-xs text-[var(--ink-muted)] animate-pulse">Searching catalog...</p>
            )}

            {!isSearching && suggestions.length > 0 && (
              <div className="max-h-[55vh] overflow-y-auto divide-y divide-[var(--rule)] border border-[var(--rule)] bg-[var(--canvas)]">
                {suggestions.map((item, idx) => {
                  const thumb = item.preview_images?.[0] ? resolvePreviewUrl(item.preview_images[0]) : null;
                  const targetPath = item.path || (item.type === 'font' ? `/font/${item.slug || item.id}` : '/fonts');
                  return (
                    <Link
                      key={idx}
                      to={targetPath}
                      onClick={() => setIsSearchOpen(false)}
                      className="group flex items-center justify-between gap-4 p-3.5 hover:bg-[var(--surface-subtle)] transition-colors"
                    >
                      <div className="flex items-center gap-3.5 min-w-0">
                        {thumb && (
                          <img
                            src={thumb}
                            alt={item.title}
                            className="w-14 h-10 object-cover border border-[var(--rule)] shrink-0"
                          />
                        )}
                        <div className="min-w-0">
                          <span className="font-mono-tech text-[10px] uppercase tracking-wider text-[var(--accent)] block">
                            {item.type === 'font' ? 'Typeface' : 'Page'}
                          </span>
                          <span className="text-base font-sans font-medium tracking-tight text-[var(--ink)] truncate block">
                            <SlotRollText text={item.title || item.name} hoverColorClass="text-[var(--accent)]" />
                          </span>
                        </div>
                      </div>
                      <ArrowRight size={15} className="text-[var(--ink-muted)] group-hover:text-[var(--accent)] shrink-0" />
                    </Link>
                  );
                })}
              </div>
            )}

            {!isSearching && searchQuery.length >= 2 && suggestions.length === 0 && (
              <p className="font-mono-tech text-xs text-[var(--ink-muted)]">No matching fonts or pages found.</p>
            )}
          </div>
        </div>
      )}

      {/* HANGING STICKY PROMO BAR (SITS UNDERNEATH NAVBAR & SEARCH PANEL, AUTO-COLLAPSES AT HOMEPAGE PROMO) */}
      <StickyPromoBar />
    </nav>

    {/* MOBILE DRAWER (Rendered outside <nav> so backdrop-blur-xl never traps position:fixed) */}
    {isOpen && (
      <div className="lg:hidden fixed inset-0 top-16 z-[135] bg-[var(--canvas)] text-[var(--ink)] border-t border-[var(--rule)] overflow-y-auto p-6 space-y-6">
        <div className="divide-y divide-[var(--rule)] border-y border-[var(--rule)]">
          {drawerLinks.map((item) => (
            <Link
              key={item.to}
              to={item.to}
              onClick={() => setIsOpen(false)}
              className="group flex items-center justify-between py-4 text-2xl font-medium tracking-tight text-[var(--ink)]"
            >
              <SlotRollText text={item.label} hoverColorClass="text-[var(--accent)]" />
              <ArrowRight size={18} className="text-[var(--ink-muted)]" />
            </Link>
          ))}
        </div>

        <div className="space-y-2">
          <span className="font-mono-tech text-[10px] uppercase tracking-widest text-[var(--ink-muted)] block">
            Foundry Tools
          </span>
          <div className="grid grid-cols-1 gap-2">
            {toolLinks.map((tool) => (
              <a
                key={tool.name}
                href={tool.href}
                target="_blank"
                rel="noopener noreferrer"
                onClick={(e) => {
                  if (tool.isFontopsy) {
                    e.preventDefault();
                    void openFontopsyWithAuth();
                  } else if (tool.name === 'Canvas') {
                    e.preventDefault();
                    openCanvasWithSession(tool.href);
                  }
                }}
                className="p-3 border border-[var(--rule)] bg-[var(--surface)] flex items-center justify-between font-mono-tech text-xs text-[var(--ink)]"
              >
                <span>{tool.name}</span>
                <span className="text-[10px] text-[var(--accent)]">{tool.badge}</span>
              </a>
            ))}
          </div>
        </div>
      </div>
    )}
    </>
  );
};

export default Navbar;
