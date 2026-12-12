import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import {
  LayoutDashboard,
  Type,
  ShoppingCart,
  LogOut,
  Tag,
  Menu,
  X,
  FileText,
  Power,
  Loader2,
  CreditCard,
  SendHorizontal,
  Megaphone,
  Sparkles,
  ExternalLink,
  Share2,
  Users,
  Globe,
  Moon,
  Sun,
  ArrowLeft,
} from 'lucide-react';
import { openCanvasWithSession } from '../../lib/canvasSession';
import { useTheme } from '../../context/ThemeContext';
import WebAnalytics from './WebAnalytics';
import ProductManager from './ProductManager';
import ContentManager from './ContentManager';
import PromotionsManager from './PromotionsManager';
import Orders from './Orders';
import Statistics from './Statistics';
import BroadcastStudio from './BroadcastStudio';
import EmailStudio from './EmailStudio';
import AffiliateManager from './AffiliateManager';
import AudienceDirectory from './AudienceDirectory';
import { supabase } from '../../lib/supabase';

const AdminDashboard = () => {
  const { dark, toggleTheme } = useTheme();
  const [activeTab, setActiveTab] = useState('products');
  const [visitedTabs, setVisitedTabs] = useState<Record<string, boolean>>({ products: true });
  const [isMenuOpen, setIsMenuOpen] = useState(false);

  // Settings states
  const [isMaintenance, setIsMaintenance] = useState(false);
  const [updatingMaintenance, setUpdatingMaintenance] = useState(false);
  const [isSandbox, setIsSandbox] = useState(false);
  const [updatingSandbox, setUpdatingSandbox] = useState(false);

  useEffect(() => {
    fetchSiteSettings();

    const handleSwitchTab = (e: any) => {
      if (e.detail) {
        setActiveTab(e.detail);
        setVisitedTabs((prev) => ({ ...prev, [e.detail]: true }));
      }
    };
    window.addEventListener('admin-switch-tab', handleSwitchTab);
    return () => window.removeEventListener('admin-switch-tab', handleSwitchTab);
  }, []);

  const fetchSiteSettings = async () => {
    try {
      const { data } = await supabase.from('site_settings').select('key, value');
      if (data) {
        data.forEach((setting: any) => {
          if (setting.key === 'maintenance_mode') {
            setIsMaintenance(setting.value === true || setting.value === 'true');
          }
          if (setting.key === 'paypal_sandbox_mode') {
            setIsSandbox(setting.value === true || setting.value === 'true');
          }
        });
      }
    } catch (e) {
      console.error('Failed to fetch site settings:', e);
    }
  };

  const handleToggleMaintenance = async () => {
    const nextState = !isMaintenance;
    const confirmMsg = nextState
      ? 'Enable MAINTENANCE MODE? Public visitors will not be able to access the site (admin only).'
      : 'Disable MAINTENANCE MODE? The site will become publicly accessible again.';
    if (!window.confirm(confirmMsg)) return;

    setUpdatingMaintenance(true);
    try {
      const { error } = await supabase.from('site_settings').upsert({
        key: 'maintenance_mode',
        value: nextState,
        updated_at: new Date().toISOString(),
      });
      if (error) throw error;
      setIsMaintenance(nextState);
    } catch (err: any) {
      alert('Failed to update maintenance mode: ' + err.message);
    } finally {
      setUpdatingMaintenance(false);
    }
  };

  const handleToggleSandbox = async () => {
    const nextState = !isSandbox;
    const confirmMsg = nextState
      ? 'Enable PAYPAL SANDBOX MODE for testing transactions?'
      : 'Switch to PAYPAL LIVE MODE to accept real customer transactions?';
    if (!window.confirm(confirmMsg)) return;

    setUpdatingSandbox(true);
    try {
      const { error } = await supabase.from('site_settings').upsert({
        key: 'paypal_sandbox_mode',
        value: nextState,
        updated_at: new Date().toISOString(),
      });
      if (error) throw error;
      setIsSandbox(nextState);
    } catch (err: any) {
      alert('Failed to update PayPal mode: ' + err.message);
    } finally {
      setUpdatingSandbox(false);
    }
  };

  const handleTabChange = (tab: string) => {
    setActiveTab(tab);
    setVisitedTabs((prev) => ({ ...prev, [tab]: true }));
    setIsMenuOpen(false);
  };

  const handleLogout = async () => {
    const { error } = await supabase.auth.signOut();
    if (error) {
      alert('Failed to sign out: ' + error.message);
    } else {
      window.location.href = '/';
    }
  };

  const navItems = [
    { id: 'stats', label: 'Statistics', icon: LayoutDashboard },
    { id: 'products', label: 'Products', icon: Type },
    { id: 'orders', label: 'Orders', icon: ShoppingCart },
    { id: 'promotions', label: 'Promotions', icon: Tag },
    { id: 'affiliates', label: 'Affiliates', icon: Share2 },
    { id: 'audience', label: 'Audience', icon: Users },
    { id: 'broadcast', label: 'Broadcast Studio', icon: Megaphone },
    { id: 'email_studio', label: 'Email Studio', icon: SendHorizontal },
    { id: 'content', label: 'Content Manager', icon: FileText },
    { id: 'analytics', label: 'Web Analytics', icon: Globe },
  ];

  return (
    <div className="editorial-dashboard flex flex-col md:flex-row min-h-screen bg-[var(--canvas)] text-[var(--ink)] font-sans relative z-10">
      {/* MOBILE ADMIN NAV */}
      <div className="md:hidden flex items-center justify-between px-5 py-4 border-b border-[var(--rule)] bg-[var(--surface)] sticky top-0 z-50">
        <div>
          <span className="font-mono-tech text-[10px] uppercase tracking-widest text-[var(--accent)] block">
            Subqi Backstage
          </span>
          <h1 className="font-medium text-base text-[var(--ink)]">Studio Admin</h1>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={toggleTheme}
            aria-label="Toggle theme"
            className="w-9 h-9 flex items-center justify-center border border-[var(--rule)] bg-[var(--canvas)] text-[var(--ink)]"
          >
            {dark ? <Sun size={16} /> : <Moon size={16} />}
          </button>
          <button
            type="button"
            onClick={() => setIsMenuOpen(!isMenuOpen)}
            className="w-9 h-9 flex items-center justify-center bg-[var(--accent)] text-[var(--on-accent)] cursor-pointer"
          >
            {isMenuOpen ? <X size={18} /> : <Menu size={18} />}
          </button>
        </div>
      </div>

      {/* SIDEBAR */}
      <aside
        className={`fixed md:sticky md:top-0 w-full md:w-64 shrink-0 border-r-0 md:border-r border-[var(--rule)] bg-[var(--surface)] flex flex-col transition-all duration-300 z-40 ${
          isMenuOpen
            ? 'top-[69px] h-[calc(100vh-69px)] border-b border-[var(--rule)] shadow-2xl overflow-y-auto'
            : 'top-[-100%] md:top-0 h-0 md:h-screen overflow-hidden md:overflow-y-auto'
        }`}
      >
        <div className="p-6 border-b border-[var(--rule)] hidden md:flex flex-col gap-3">
          <div className="flex items-center justify-between">
            <Link
              to="/"
              className="inline-flex items-center gap-1.5 font-mono-tech text-[10px] uppercase tracking-wider text-[var(--ink-muted)] hover:text-[var(--accent)] transition-colors"
            >
              <ArrowLeft size={12} /> View Store
            </Link>
            <button
              type="button"
              onClick={toggleTheme}
              aria-label="Toggle theme"
              className="w-8 h-8 flex items-center justify-center border border-[var(--rule)] bg-[var(--canvas)] text-[var(--ink-secondary)] hover:text-[var(--ink)] hover:border-[var(--accent)] transition-colors cursor-pointer"
            >
              {dark ? <Sun size={14} /> : <Moon size={14} />}
            </button>
          </div>
          <div>
            <span className="font-mono-tech text-[10px] uppercase tracking-widest text-[var(--accent)] block">
              Subqi Studio
            </span>
            <h1 className="text-xl font-medium tracking-[-0.02em] text-[var(--ink)] mt-0.5">
              Studio{' '}
              <span className="font-serif-display italic font-normal text-[var(--accent)]">
                Admin
              </span>
            </h1>
          </div>
        </div>

        <nav className="flex-grow p-3 space-y-1">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleTabChange(item.id)}
                className={`w-full flex items-center gap-3 px-3.5 py-2.5 text-xs font-mono-tech transition-colors cursor-pointer ${
                  active
                    ? 'bg-[var(--accent)] text-[var(--on-accent)] font-medium'
                    : 'text-[var(--ink-secondary)] hover:bg-[var(--surface-subtle)] hover:text-[var(--ink)]'
                }`}
              >
                <Icon size={16} />
                <span>{item.label}</span>
              </button>
            );
          })}

          {/* Quick External Link: FontCanvas Studio */}
          <button
            type="button"
            onClick={() => openCanvasWithSession('https://canvas.subqi.com')}
            className="w-full flex items-center justify-between px-3.5 py-2.5 font-mono-tech text-xs transition-colors bg-[var(--canvas)] hover:border-[var(--accent)] hover:text-[var(--accent)] border border-dashed border-[var(--rule)] mt-3 group cursor-pointer"
            title="Launch FontCanvas with Admin God Mode"
          >
            <div className="flex items-center gap-2.5">
              <Sparkles size={15} className="text-[var(--accent)]" />
              <span>FontCanvas</span>
            </div>
            <ExternalLink size={13} className="opacity-50 group-hover:opacity-100 transition-opacity" />
          </button>
        </nav>

        {/* Maintenance Toggle, PayPal Mode Toggle & Logout */}
        <div className="p-3 border-t border-[var(--rule)] space-y-2">
          <button
            type="button"
            onClick={handleToggleMaintenance}
            disabled={updatingMaintenance}
            className={`w-full flex items-center justify-between px-3 py-2 text-[10px] font-mono-tech uppercase tracking-wider transition-colors border cursor-pointer ${
              isMaintenance
                ? 'border-amber-500/60 bg-amber-500/100/15 text-amber-400'
                : 'border-[var(--rule)] bg-[var(--canvas)] text-[var(--ink-secondary)] hover:border-[var(--ink)]/40'
            }`}
          >
            <div className="flex items-center gap-2">
              {updatingMaintenance ? (
                <Loader2 size={13} className="animate-spin" />
              ) : (
                <Power size={13} className={isMaintenance ? 'animate-pulse' : 'opacity-50'} />
              )}
              <span>Maintenance</span>
            </div>
            <span
              className={`px-1.5 py-0.5 text-[9px] font-semibold ${
                isMaintenance
                  ? 'bg-amber-500/100 text-[var(--ink)]'
                  : 'bg-[var(--surface-subtle)] text-[var(--ink-muted)]'
              }`}
            >
              {isMaintenance ? 'ON' : 'OFF'}
            </span>
          </button>

          <button
            type="button"
            onClick={handleToggleSandbox}
            disabled={updatingSandbox}
            className={`w-full flex items-center justify-between px-3 py-2 text-[10px] font-mono-tech uppercase tracking-wider transition-colors border cursor-pointer ${
              isSandbox
                ? 'border-[var(--accent)] bg-[var(--accent-tint)] text-[var(--accent)]'
                : 'border-[var(--rule)] bg-[var(--canvas)] text-[var(--ink-secondary)] hover:border-[var(--ink)]/40'
            }`}
          >
            <div className="flex items-center gap-2">
              {updatingSandbox ? (
                <Loader2 size={13} className="animate-spin" />
              ) : (
                <CreditCard size={13} className={isSandbox ? '' : 'opacity-50'} />
              )}
              <span>PayPal Mode</span>
            </div>
            <span
              className={`px-1.5 py-0.5 text-[9px] font-semibold ${
                isSandbox
                  ? 'bg-[var(--accent)] text-[var(--on-accent)]'
                  : 'bg-[var(--surface-subtle)] text-[var(--ink-muted)]'
              }`}
            >
              {isSandbox ? 'SANDBOX' : 'LIVE'}
            </span>
          </button>

          <button
            type="button"
            onClick={handleLogout}
            className="w-full flex items-center gap-3 px-3.5 py-2.5 font-mono-tech text-xs hover:bg-red-500/100/10 text-red-400 transition-colors cursor-pointer"
          >
            <LogOut size={15} /> Sign Out
          </button>
        </div>
      </aside>

      {/* MAIN CONTENT */}
      <main className="flex-grow p-5 sm:p-8 lg:p-10 overflow-x-clip overflow-y-auto w-full">
        {visitedTabs['products'] && (
          <div className={activeTab === 'products' ? 'block' : 'hidden'}>
            <ProductManager />
          </div>
        )}
        {visitedTabs['promotions'] && (
          <div className={activeTab === 'promotions' ? 'block' : 'hidden'}>
            <PromotionsManager onNavigateTab={handleTabChange} />
          </div>
        )}
        {visitedTabs['affiliates'] && (
          <div className={activeTab === 'affiliates' ? 'block' : 'hidden'}>
            <AffiliateManager />
          </div>
        )}
        {visitedTabs['content'] && (
          <div className={activeTab === 'content' ? 'block' : 'hidden'}>
            <ContentManager />
          </div>
        )}
        {visitedTabs['stats'] && (
          <div className={activeTab === 'stats' ? 'block' : 'hidden'}>
            <Statistics />
          </div>
        )}
        {(visitedTabs['broadcast'] || visitedTabs['inbox']) && (
          <div className={activeTab === 'broadcast' || activeTab === 'inbox' ? 'block' : 'hidden'}>
            <BroadcastStudio />
          </div>
        )}
        {visitedTabs['audience'] && (
          <div className={activeTab === 'audience' ? 'block' : 'hidden'}>
            <AudienceDirectory />
          </div>
        )}
        {visitedTabs['orders'] && (
          <div className={activeTab === 'orders' ? 'block' : 'hidden'}>
            <Orders />
          </div>
        )}
        {visitedTabs['email_studio'] && (
          <div className={activeTab === 'email_studio' ? 'block' : 'hidden'}>
            <EmailStudio />
          </div>
        )}
        {visitedTabs['analytics'] && (
          <div className={activeTab === 'analytics' ? 'block' : 'hidden'}>
            <WebAnalytics />
          </div>
        )}
      </main>
    </div>
  );
};

export default AdminDashboard;
