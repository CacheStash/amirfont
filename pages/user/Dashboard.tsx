import React, { useState, useEffect } from 'react';
import { Library, Settings, LogOut, ArrowLeft, Menu, X, Share2, LifeBuoy, Moon, Sun } from 'lucide-react';
import { Link } from 'react-router-dom';
import { supabase } from '../../lib/supabase';
import { useTheme } from '../../context/ThemeContext';
import MyFontsHistory from './MyFontsHistory';
import AccountSettings from './AccountSettings';
import AffiliatePortal from './AffiliatePortal';
import Support from './Support';

const UserDashboard = () => {
  const { dark, toggleTheme } = useTheme();
  const [activeTab, setActiveTab] = useState('library');
  const [visitedTabs, setVisitedTabs] = useState<Record<string, boolean>>({ library: true });
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const [userEmail, setUserEmail] = useState('');
  const [fullName, setFullName] = useState('');

  useEffect(() => {
    const fetchInitialData = async () => {
      const { data: { user } } = await supabase.auth.getUser();
      if (user) {
        const { data: adminCheck } = await supabase
          .from('fontadmin')
          .select('id')
          .eq('id', user.id)
          .maybeSingle();
        if (adminCheck) {
          window.location.replace('/backstage');
          return;
        }

        setUserEmail(user.email || '');
        const { data } = await supabase
          .from('fontbuyer')
          .select('full_name')
          .eq('id', user.id)
          .maybeSingle();
        if (data?.full_name) setFullName(data.full_name);
      }
    };
    fetchInitialData();
  }, []);

  const handleTabChange = (tab: string) => {
    setActiveTab(tab);
    setVisitedTabs((prev) => ({ ...prev, [tab]: true }));
    setIsMenuOpen(false);
  };

  const handleLogout = async () => {
    const { error } = await supabase.auth.signOut();
    if (error) {
      alert('Failed to logout: ' + error.message);
    } else {
      window.location.href = '/';
    }
  };

  const navItems = [
    { id: 'library', label: 'My Fonts', icon: Library },
    { id: 'settings', label: 'Account Settings', icon: Settings },
    { id: 'affiliate', label: 'Affiliate Hub', icon: Share2 },
    { id: 'support', label: 'Support', icon: LifeBuoy },
  ];

  const greetingName = fullName
    ? fullName.split(' ')[0]
    : userEmail
      ? userEmail.split('@')[0]
      : 'Designer';

  return (
    <div className="editorial-dashboard flex flex-col md:flex-row min-h-screen bg-[var(--canvas)] text-[var(--ink)] font-sans relative z-10">
      {/* MOBILE HEADER */}
      <div className="md:hidden flex items-center justify-between px-5 py-4 border-b border-[var(--rule)] bg-[var(--surface)] sticky top-0 z-50">
        <div className="flex flex-col">
          <span className="font-mono-tech text-[10px] uppercase tracking-widest text-[var(--accent)]">
            Buyer Dashboard
          </span>
          <span className="text-sm font-medium capitalize text-[var(--ink)]">
            {activeTab.replace('_', ' ')}
          </span>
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

      {/* SIDEBAR NAVIGATION */}
      <aside
        className={`fixed md:sticky md:top-0 w-full md:w-64 shrink-0 border-r-0 md:border-r border-[var(--rule)] bg-[var(--surface)] flex flex-col transition-all duration-300 z-40 ${
          isMenuOpen
            ? 'top-[69px] h-[calc(100vh-69px)] border-b border-[var(--rule)] shadow-2xl'
            : 'top-[-100%] md:top-0 h-0 md:h-screen overflow-hidden md:overflow-visible'
        }`}
      >
        <div className="p-6 border-b border-[var(--rule)] flex flex-col gap-3">
          <div className="flex items-center justify-between">
            <Link
              to="/"
              className="inline-flex items-center gap-1.5 font-mono-tech text-[10px] uppercase tracking-wider text-[var(--ink-muted)] hover:text-[var(--accent)] transition-colors"
            >
              <ArrowLeft size={12} /> Back to Store
            </Link>
            <button
              type="button"
              onClick={toggleTheme}
              aria-label="Toggle theme"
              className="hidden md:flex w-8 h-8 items-center justify-center border border-[var(--rule)] bg-[var(--canvas)] text-[var(--ink-secondary)] hover:text-[var(--ink)] hover:border-[var(--accent)] transition-colors cursor-pointer"
            >
              {dark ? <Sun size={14} /> : <Moon size={14} />}
            </button>
          </div>
          <div>
            <span className="font-mono-tech text-[10px] uppercase tracking-widest text-[var(--accent)] block">
              Subqi Studio
            </span>
            <h1 className="text-xl font-medium tracking-[-0.02em] text-[var(--ink)] mt-0.5 truncate">
              Hello,{' '}
              <span className="font-serif-display italic font-normal text-[var(--accent)]">
                {greetingName}
              </span>
            </h1>
            {userEmail && (
              <p className="font-mono-tech text-[10px] text-[var(--ink-muted)] truncate mt-1">
                {userEmail}
              </p>
            )}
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
        </nav>

        <div className="p-3 border-t border-[var(--rule)]">
          <button
            type="button"
            onClick={handleLogout}
            className="w-full flex items-center gap-3 px-3.5 py-2.5 text-xs font-mono-tech text-red-400 hover:bg-red-500/100/10 transition-colors cursor-pointer"
          >
            <LogOut size={16} /> Sign Out
          </button>
        </div>
      </aside>

      {/* MOBILE OVERLAY */}
      {isMenuOpen && (
        <div
          className="fixed inset-0 bg-black/40 backdrop-blur-sm z-30 md:hidden"
          onClick={() => setIsMenuOpen(false)}
        />
      )}

      {/* MAIN CONTENT AREA */}
      <main className="flex-grow p-5 sm:p-8 lg:p-10 overflow-y-auto w-full">
        {visitedTabs['library'] && (
          <div className={activeTab === 'library' ? 'block' : 'hidden'}>
            <MyFontsHistory />
          </div>
        )}
        {visitedTabs['settings'] && (
          <div className={activeTab === 'settings' ? 'block' : 'hidden'}>
            <AccountSettings />
          </div>
        )}
        {visitedTabs['affiliate'] && (
          <div className={activeTab === 'affiliate' ? 'block' : 'hidden'}>
            <AffiliatePortal isActive={activeTab === 'affiliate'} />
          </div>
        )}
        {visitedTabs['support'] && (
          <div className={activeTab === 'support' ? 'block' : 'hidden'}>
            <Support />
          </div>
        )}
      </main>
    </div>
  );
};

export default UserDashboard;
