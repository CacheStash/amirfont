import React, { useState, useEffect, useMemo } from 'react';
import { supabase } from '../../lib/supabase';
import { 
  Users, 
  Search, 
  Download, 
  Copy, 
  Check, 
  Filter, 
  Tag, 
  Mail, 
  RefreshCw, 
  ShoppingBag, 
  Share2, 
  Sparkles, 
  Calendar, 
  DollarSign,
  ChevronLeft,
  ChevronRight,
  UserCheck,
  Layers,
  ArrowUpDown,
  KeyRound,
  X,
  Link2
} from 'lucide-react';

export type AudienceRole = 'buyer_paid' | 'buyer_trial' | 'subscriber' | 'partner' | 'payment';

export interface AudienceMember {
  email: string;
  name: string;
  roles: AudienceRole[];
  totalSpent: number;
  paidOrdersCount: number;
  trialOrdersCount: number;
  partnerCode?: string;
  subscriberStatus?: string;
  firstSeen: string;
  lastActive: string;
}

type FilterTab = 'all' | 'buyer_paid' | 'buyer_trial' | 'subscriber' | 'partner' | 'payment' | 'multi_role';

export const AudienceDirectory: React.FC = () => {
  const [loading, setLoading] = useState<boolean>(true);
  const [members, setMembers] = useState<AudienceMember[]>([]);
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [activeTab, setActiveTab] = useState<FilterTab>('all');
  const [sortBy, setSortBy] = useState<'recent' | 'spent' | 'orders' | 'name' | 'email'>('recent');
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('desc');
  const [currentPage, setCurrentPage] = useState<number>(1);
  const [pageSize, setPageSize] = useState<number>(25);
  const [copiedEmail, setCopiedEmail] = useState<string | null>(null);
  const [copiedAll, setCopiedAll] = useState<boolean>(false);
  const [recoveryLoadingEmail, setRecoveryLoadingEmail] = useState<string | null>(null);
  const [recoveryModal, setRecoveryModal] = useState<{
    email: string;
    code?: string;
    resetUrl?: string;
    expiresAt?: number;
    error?: string;
  } | null>(null);
  const [copiedField, setCopiedField] = useState<'code' | 'link' | null>(null);

  const handleGenerateRecoveryCode = async (email: string) => {
    setRecoveryLoadingEmail(email);
    setCopiedField(null);
    try {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session?.access_token) {
        setRecoveryModal({ email, error: 'Admin session expired. Please refresh and sign in again.' });
        return;
      }
      const res = await fetch('/api/admin/generate-recovery-code', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${session.access_token}`
        },
        body: JSON.stringify({ email })
      });
      const data = (await res.json()) as {
        success?: boolean;
        message?: string;
        email?: string;
        code?: string;
        resetUrl?: string;
        expiresAt?: number;
      };
      if (!res.ok || !data?.success) {
        setRecoveryModal({ email, error: data?.message || 'Could not generate recovery code.' });
      } else {
        setRecoveryModal({
          email: data.email || email,
          code: data.code,
          resetUrl: data.resetUrl,
          expiresAt: data.expiresAt
        });
      }
    } catch (err: any) {
      setRecoveryModal({ email, error: err?.message || 'Network error generating recovery code.' });
    } finally {
      setRecoveryLoadingEmail(null);
    }
  };

  useEffect(() => {
    fetchAudienceData();
  }, []);

  const fetchAudienceData = async () => {
    setLoading(true);
    try {
      // 1. Fetch Session for auth user email map
      const { data: { session } } = await supabase.auth.getSession();
      const authUserEmailMap = new Map<string, string>();
      if (session) {
        try {
          const uRes = await fetch('/api/admin/affiliate-users', {
            headers: { 'Authorization': `Bearer ${session.access_token}` }
          });
          if (uRes.ok) {
            const uData = await uRes.json() as any;
            if (uData.success && uData.users) {
              Object.entries(uData.users).forEach(([uid, uEmail]) => {
                if (typeof uEmail === 'string') {
                  authUserEmailMap.set(uid, uEmail.trim().toLowerCase());
                }
              });
            }
          }
        } catch (e) {
          console.warn("Could not load affiliate auth user emails:", e);
        }
      }

      // 2. Query Buyers, Orders, Subscribers, Affiliates
      const [
        { data: buyerRows },
        { data: orderRows, error: orderErr },
        { data: subscriberRows },
        { data: affiliateRows }
      ] = await Promise.all([
        supabase.from('fontbuyer').select('id, email, full_name, created_at'),
        supabase.from('admin_order_view').select('*'),
        supabase.from('fontsubscribers').select('email, status, created_at'),
        supabase.from('affiliates').select('id, user_id, affiliate_code, paypal_email, status, created_at')
      ]);

      if (orderErr) {
        console.warn("admin_order_view notice:", orderErr.message);
      }

      // 3. Aggregate by lowercase email
      const map = new Map<string, {
        email: string;
        name: string;
        roles: Set<AudienceRole>;
        totalSpent: number;
        paidOrdersCount: number;
        trialOrdersCount: number;
        partnerCode?: string;
        subscriberStatus?: string;
        firstSeen: string;
        lastActive: string;
      }>();

      const getOrCreate = (rawEmail: string, defaultName = '') => {
        const email = rawEmail.trim().toLowerCase();
        if (!map.has(email)) {
          map.set(email, {
            email,
            name: defaultName || email.split('@')[0],
            roles: new Set<AudienceRole>(),
            totalSpent: 0,
            paidOrdersCount: 0,
            trialOrdersCount: 0,
            firstSeen: new Date().toISOString(),
            lastActive: new Date(0).toISOString()
          });
        }
        return map.get(email)!;
      };

      const updateDates = (record: any, dateStr?: string) => {
        if (!dateStr) return;
        const d = new Date(dateStr).toISOString();
        if (new Date(d).getTime() < new Date(record.firstSeen).getTime()) {
          record.firstSeen = d;
        }
        if (new Date(d).getTime() > new Date(record.lastActive).getTime()) {
          record.lastActive = d;
        }
      };

      // Process fontbuyer accounts
      (buyerRows || []).forEach(b => {
        if (!b.email) return;
        const rec = getOrCreate(b.email, b.full_name);
        if (b.full_name && (!rec.name || rec.name === rec.email.split('@')[0])) {
          rec.name = b.full_name;
        }
        updateDates(rec, b.created_at);
      });

      // Process Orders / Download History
      (orderRows || []).forEach(o => {
        const email = (o.buyer_email || o.metadata?.buyer_email || o.email || '').trim().toLowerCase();
        if (!email) return;

        const rec = getOrCreate(email);
        const rawPrice = o.metadata?.price_at_purchase ?? o.metadata?.price ?? o.price ?? 0;
        const price = typeof rawPrice === 'number' ? rawPrice : parseFloat(String(rawPrice).replace(/[^0-9.]/g, '')) || 0;
        const downloadType = String(o.download_type || '').trim().toLowerCase();
        const tier = String(o.tier || '').trim().toLowerCase();

        const isTrial = downloadType === 'trial' || tier.includes('demo') || tier.includes('trial') || (price === 0 && downloadType !== 'full' && downloadType !== 'commercial');
        const isPaid = price > 0 || downloadType === 'full' || downloadType === 'commercial';

        if (isPaid) {
          rec.roles.add('buyer_paid');
          rec.paidOrdersCount += 1;
          rec.totalSpent += price;
        }
        if (isTrial) {
          rec.roles.add('buyer_trial');
          rec.trialOrdersCount += 1;
        }

        const buyerName = o.metadata?.buyer_name || o.buyer_name;
        if (buyerName && (!rec.name || rec.name === rec.email.split('@')[0])) {
          rec.name = buyerName;
        }
        updateDates(rec, o.download_date || o.created_at);
      });

      // Process Newsletter Subscribers
      (subscriberRows || []).forEach(s => {
        if (!s.email) return;
        const rec = getOrCreate(s.email);
        rec.roles.add('subscriber');
        rec.subscriberStatus = s.status || 'active';
        updateDates(rec, s.created_at);
      });

      // Process Affiliates / Partners
      (affiliateRows || []).forEach(a => {
        const authEmail = a.user_id ? authUserEmailMap.get(a.user_id) : null;
        const primaryEmail = authEmail || a.paypal_email;
        if (primaryEmail) {
          const rec = getOrCreate(primaryEmail);
          rec.roles.add('partner');
          rec.partnerCode = a.affiliate_code || undefined;
          updateDates(rec, a.created_at);
        }
        // If paypal_email is different, ensure it's tagged as dedicated 'payment' role
        if (a.paypal_email && (!authEmail || a.paypal_email.trim().toLowerCase() !== authEmail)) {
          const recPaypal = getOrCreate(a.paypal_email);
          recPaypal.roles.add('payment');
          recPaypal.partnerCode = a.affiliate_code || undefined;
          updateDates(recPaypal, a.created_at);
        }
      });

      // Ensure zero unlabeled contacts: registered accounts without commercial purchases default to buyer_trial
      map.forEach(rec => {
        if (rec.roles.size === 0) {
          rec.roles.add('buyer_trial');
          if (rec.trialOrdersCount === 0) {
            rec.trialOrdersCount = 1;
          }
        }
      });

      // Finalize array
      const list: AudienceMember[] = Array.from(map.values()).map(r => ({
        ...r,
        roles: Array.from(r.roles)
      }));

      // Default sort by most recent activity
      list.sort((a, b) => new Date(b.lastActive).getTime() - new Date(a.lastActive).getTime());
      setMembers(list);
    } catch (err: any) {
      console.error("Failed to load audience directory:", err);
      alert("Error loading audience directory: " + (err.message || "Unknown error"));
    } finally {
      setLoading(false);
    }
  };

  // Metrics
  const metrics = useMemo(() => {
    let paidCount = 0;
    let trialCount = 0;
    let subCount = 0;
    let partnerCount = 0;
    let paymentCount = 0;
    let multiRoleCount = 0;
    let totalRevenue = 0;

    members.forEach(m => {
      if (m.roles.includes('buyer_paid')) paidCount++;
      if (m.roles.includes('buyer_trial')) trialCount++;
      if (m.roles.includes('subscriber')) subCount++;
      if (m.roles.includes('partner')) partnerCount++;
      if (m.roles.includes('payment')) paymentCount++;
      if (m.roles.length >= 2) multiRoleCount++;
      totalRevenue += m.totalSpent;
    });

    return {
      total: members.length,
      paidCount,
      trialCount,
      subCount,
      partnerCount,
      paymentCount,
      multiRoleCount,
      totalRevenue
    };
  }, [members]);

  // Filtering & Search
  const filteredMembers = useMemo(() => {
    return members.filter(m => {
      // Tab filter
      if (activeTab === 'buyer_paid' && !m.roles.includes('buyer_paid')) return false;
      if (activeTab === 'buyer_trial' && !m.roles.includes('buyer_trial')) return false;
      if (activeTab === 'subscriber' && !m.roles.includes('subscriber')) return false;
      if (activeTab === 'partner' && !m.roles.includes('partner')) return false;
      if (activeTab === 'payment' && !m.roles.includes('payment')) return false;
      if (activeTab === 'multi_role' && m.roles.length < 2) return false;

      // Search filter
      if (searchQuery.trim()) {
        const q = searchQuery.trim().toLowerCase();
        const matchEmail = m.email.toLowerCase().includes(q);
        const matchName = m.name.toLowerCase().includes(q);
        const matchCode = m.partnerCode?.toLowerCase().includes(q);
        return matchEmail || matchName || matchCode;
      }
      return true;
    });
  }, [members, activeTab, searchQuery]);

  // Sorting
  const sortedMembers = useMemo(() => {
    const list = [...filteredMembers];
    list.sort((a, b) => {
      let res = 0;
      switch (sortBy) {
        case 'recent':
          res = new Date(b.lastActive).getTime() - new Date(a.lastActive).getTime();
          break;
        case 'spent':
          res = b.totalSpent - a.totalSpent;
          break;
        case 'orders':
          res = (b.paidOrdersCount + b.trialOrdersCount) - (a.paidOrdersCount + a.trialOrdersCount);
          break;
        case 'name':
          res = a.name.localeCompare(b.name);
          break;
        case 'email':
          res = a.email.localeCompare(b.email);
          break;
        default:
          res = 0;
      }
      return sortOrder === 'desc' ? res : -res;
    });
    return list;
  }, [filteredMembers, sortBy, sortOrder]);

  // Pagination
  const totalPages = Math.ceil(sortedMembers.length / pageSize) || 1;
  const paginatedMembers = useMemo(() => {
    const start = (currentPage - 1) * pageSize;
    return sortedMembers.slice(start, start + pageSize);
  }, [sortedMembers, currentPage, pageSize]);

  // Actions
  const handleCopyEmail = (email: string) => {
    navigator.clipboard.writeText(email);
    setCopiedEmail(email);
    setTimeout(() => setCopiedEmail(null), 2000);
  };

  const handleCopyAllEmails = () => {
    if (filteredMembers.length === 0) return;
    const emailsList = filteredMembers.map(m => m.email).join(', ');
    navigator.clipboard.writeText(emailsList);
    setCopiedAll(true);
    setTimeout(() => setCopiedAll(false), 2500);
  };

  const handleExportCSV = () => {
    if (filteredMembers.length === 0) {
      alert("No contacts to export.");
      return;
    }

    const headers = [
      'Email',
      'Full Name',
      'Active Roles',
      'Total Paid Spent (USD)',
      'Paid Orders Count',
      'Trial Downloads Count',
      'Partner Code',
      'Subscriber Status',
      'First Seen',
      'Last Active'
    ];

    const rows = filteredMembers.map(m => [
      `"${m.email}"`,
      `"${m.name.replace(/"/g, '""')}"`,
      `"${m.roles.join(', ')}"`,
      m.totalSpent.toFixed(2),
      m.paidOrdersCount,
      m.trialOrdersCount,
      m.partnerCode || '',
      m.subscriberStatus || '',
      m.firstSeen ? new Date(m.firstSeen).toLocaleDateString() : '',
      m.lastActive && m.lastActive !== new Date(0).toISOString() ? new Date(m.lastActive).toLocaleDateString() : ''
    ]);

    const csvContent = [headers.join(','), ...rows.map(r => r.join(','))].join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', `subqi_audience_directory_${activeTab}_${new Date().toISOString().slice(0, 10)}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const toggleSort = (field: 'recent' | 'spent' | 'orders' | 'name' | 'email') => {
    if (sortBy === field) {
      setSortOrder(prev => prev === 'desc' ? 'asc' : 'desc');
    } else {
      setSortBy(field);
      setSortOrder('desc');
    }
  };

  return (
    <div className="space-y-6">
      {/* HEADER SECTION */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-[var(--rule)] pb-4">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-2xl font-semibold uppercase tracking-tight">Audience Directory</h1>
            <span className="bg-[var(--ink)] text-[var(--canvas)] text-[10px] font-semibold uppercase px-2 py-0.5 border border-[var(--rule)]">
              Unified Contacts
            </span>
          </div>
          <p className="text-xs text-[var(--ink-secondary)] font-bold uppercase mt-1">
            Comprehensive registry of paid buyers, trial downloaders, newsletter subscribers & affiliates.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={fetchAudienceData}
            disabled={loading}
            className="flex items-center gap-1.5 px-3 py-2 text-xs font-semibold uppercase bg-[var(--surface)] hover:bg-[var(--accent)] hover:text-white border border-[var(--rule)] transition-all cursor-pointer"
          >
            <RefreshCw size={13} className={loading ? 'animate-spin' : ''} />
            <span>Refresh</span>
          </button>
          <button
            onClick={handleCopyAllEmails}
            disabled={filteredMembers.length === 0}
            className="flex items-center gap-1.5 px-3 py-2 text-xs font-mono-tech font-bold uppercase bg-[var(--accent)] !!text-[var(--on-accent)] hover:bg-[var(--accent-hover)] border border-[var(--accent)] transition-all cursor-pointer"
            title="Copy all filtered email addresses to clipboard"
          >
            {copiedAll ? <Check size={13} className="text-[var(--on-accent)]" /> : <Copy size={13} />}
            <span>{copiedAll ? 'Copied All!' : 'Copy Emails'}</span>
          </button>
          <button
            onClick={handleExportCSV}
            disabled={filteredMembers.length === 0}
            className="flex items-center gap-1.5 px-3 py-2 text-xs font-mono-tech font-bold uppercase bg-[#93c5fd] !text-[var(--on-accent)] hover:bg-[#bfdbfe] border border-[#93c5fd] transition-all cursor-pointer"
          >
            <Download size={13} />
            <span>Export CSV</span>
          </button>
        </div>
      </div>

      {/* METRICS SUMMARY CARDS */}
      <div className="grid grid-cols-2 md:grid-cols-6 gap-3">
        <div className="p-4 bg-[var(--surface)] border border-[var(--rule)]">
          <span className="text-[10px] font-semibold uppercase text-[var(--ink-muted)] block">Total Audience</span>
          <div className="text-2xl font-semibold mt-0.5">{metrics.total}</div>
          <p className="text-[10px] font-bold text-[var(--ink-muted)] uppercase mt-0.5">Deduplicated Contacts</p>
        </div>

        <div className="p-4 bg-emerald-500/10 border border-[var(--rule)]">
          <span className="text-[10px] font-mono-tech font-semibold uppercase text-emerald-300 block">Paid Buyers</span>
          <div className="text-2xl font-semibold text-emerald-300 mt-0.5">{metrics.paidCount}</div>
          <p className="text-[10px] font-mono-tech font-medium text-emerald-400/90 uppercase mt-0.5">${metrics.totalRevenue.toFixed(0)} Revenue</p>
        </div>

        <div className="p-4 bg-violet-500/10 border border-[var(--rule)]">
          <span className="text-[10px] font-mono-tech font-semibold uppercase text-violet-300 block">Trial / Demo</span>
          <div className="text-2xl font-semibold text-violet-300 mt-0.5">{metrics.trialCount}</div>
          <p className="text-[10px] font-mono-tech font-medium text-violet-400/90 uppercase mt-0.5">Potential Conversions</p>
        </div>

        <div className="p-4 bg-sky-500/10 border border-[var(--rule)]">
          <span className="text-[10px] font-mono-tech font-semibold uppercase text-sky-300 block">Subscribers</span>
          <div className="text-2xl font-semibold text-sky-300 mt-0.5">{metrics.subCount}</div>
          <p className="text-[10px] font-mono-tech font-medium text-sky-400/90 uppercase mt-0.5">Newsletter Readers</p>
        </div>

        <div className="p-4 bg-amber-500/10 border border-[var(--rule)]">
          <span className="text-[10px] font-mono-tech font-semibold uppercase text-amber-300 block">Partners</span>
          <div className="text-2xl font-semibold text-amber-300 mt-0.5">{metrics.partnerCount}</div>
          <p className="text-[10px] font-mono-tech font-medium text-amber-400/90 uppercase mt-0.5">Affiliate Advocates</p>
        </div>

        <div className="p-4 bg-[var(--accent)] border border-[var(--accent)]">
          <span className="text-[10px] font-mono-tech font-bold uppercase !text-[var(--on-accent)] block">Multi-Role</span>
          <div className="text-2xl font-bold !text-[var(--on-accent)] mt-0.5">{metrics.multiRoleCount}</div>
          <p className="text-[10px] font-mono-tech font-semibold !text-[var(--on-accent)]/80 uppercase mt-0.5">2+ Active Labels</p>
        </div>
      </div>

      {/* FILTER TABS */}
      <div className="flex flex-wrap gap-2 border-b border-[var(--rule)] pb-3">
        <button
          onClick={() => { setActiveTab('all'); setCurrentPage(1); }}
          className={`px-3 py-1.5 text-xs font-semibold uppercase border border-[var(--rule)] transition-all cursor-pointer ${ activeTab === 'all' ? 'bg-[var(--ink)] text-[var(--canvas)]' : 'bg-[var(--surface)] hover:bg-[var(--surface-subtle)]' }`}
        >
          All Contacts ({metrics.total})
        </button>

        <button
          onClick={() => { setActiveTab('buyer_paid'); setCurrentPage(1); }}
          className={`px-3 py-1.5 text-xs font-semibold uppercase border border-[var(--rule)] transition-all cursor-pointer flex items-center gap-1.5 ${ activeTab === 'buyer_paid' ? 'bg-emerald-400 text-black' : 'bg-[var(--surface)] hover:bg-emerald-500/10' }`}
        >
          <span className="w-2 h-2 rounded-full bg-emerald-600"></span>
          Paid Buyers ({metrics.paidCount})
        </button>

        <button
          onClick={() => { setActiveTab('buyer_trial'); setCurrentPage(1); }}
          className={`px-3 py-1.5 text-xs font-semibold uppercase border border-[var(--rule)] transition-all cursor-pointer flex items-center gap-1.5 ${ activeTab === 'buyer_trial' ? 'bg-purple-300 text-black' : 'bg-[var(--surface)] hover:bg-violet-500/10' }`}
        >
          <span className="w-2 h-2 rounded-full bg-purple-600"></span>
          Trial Users ({metrics.trialCount})
        </button>

        <button
          onClick={() => { setActiveTab('subscriber'); setCurrentPage(1); }}
          className={`px-3 py-1.5 text-xs font-semibold uppercase border border-[var(--rule)] transition-all cursor-pointer flex items-center gap-1.5 ${ activeTab === 'subscriber' ? 'bg-sky-300 text-black' : 'bg-[var(--surface)] hover:bg-sky-500/10' }`}
        >
          <span className="w-2 h-2 rounded-full bg-sky-600"></span>
          Subscribers ({metrics.subCount})
        </button>

        <button
          onClick={() => { setActiveTab('partner'); setCurrentPage(1); }}
          className={`px-3 py-1.5 text-xs font-semibold uppercase border border-[var(--rule)] transition-all cursor-pointer flex items-center gap-1.5 ${ activeTab === 'partner' ? 'bg-amber-300 text-black' : 'bg-[var(--surface)] hover:bg-amber-500/10' }`}
        >
          <span className="w-2 h-2 rounded-full bg-amber-600"></span>
          Partners ({metrics.partnerCount})
        </button>

        <button
          onClick={() => { setActiveTab('payment'); setCurrentPage(1); }}
          className={`px-3 py-1.5 text-xs font-semibold uppercase border border-[var(--rule)] transition-all cursor-pointer flex items-center gap-1.5 ${ activeTab === 'payment' ? 'bg-blue-300 text-[var(--ink)]' : 'bg-[var(--surface)] hover:bg-[var(--accent-tint)]' }`}
        >
          <span className="w-2 h-2 rounded-full bg-blue-600"></span>
          Payment ({metrics.paymentCount})
        </button>

        <button
          onClick={() => { setActiveTab('multi_role'); setCurrentPage(1); }}
          className={`px-3 py-1.5 text-xs font-semibold uppercase border border-[var(--rule)] transition-all cursor-pointer flex items-center gap-1.5 ${ activeTab === 'multi_role' ? 'bg-[var(--accent)] !text-[var(--on-accent)] !text-[var(--on-accent)]' : 'bg-[var(--surface)] hover:bg-[var(--accent-tint)]' }`}
        >
          <Layers size={12} />
          Multi-Role ({metrics.multiRoleCount})
        </button>
      </div>

      {/* SEARCH AND CONTROLS BAR */}
      <div className="flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3 bg-[var(--surface)] p-3 border border-[var(--rule)]">
        <div className="relative flex-grow max-w-md">
          <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-[var(--ink-muted)]" />
          <input
            type="text"
            placeholder="Search email, name, or partner code..."
            value={searchQuery}
            onChange={(e) => { setSearchQuery(e.target.value); setCurrentPage(1); }}
            className="w-full pl-9 pr-3 py-1.5 text-xs border border-[var(--rule)] font-bold focus:outline-hidden focus:border-[var(--accent)]"
          />
          {searchQuery && (
            <button
              onClick={() => setSearchQuery('')}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[10px] font-semibold uppercase text-[var(--ink-muted)] hover:text-[var(--ink)]"
            >
              CLEAR
            </button>
          )}
        </div>

        <div className="flex items-center gap-3 text-xs font-bold">
          <div className="flex items-center gap-1.5">
            <span className="text-[10px] font-semibold uppercase text-[var(--ink-muted)]">Sort:</span>
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as any)}
              className="border border-[var(--rule)] px-2 py-1 bg-[var(--surface)] font-semibold uppercase text-xs cursor-pointer focus:outline-hidden"
            >
              <option value="recent">Recent Activity</option>
              <option value="spent">Highest Spent ($)</option>
              <option value="orders">Total Orders</option>
              <option value="email">Email (A-Z)</option>
              <option value="name">Name (A-Z)</option>
            </select>
            <button
              onClick={() => setSortOrder(prev => prev === 'desc' ? 'asc' : 'desc')}
              className="p-1 border border-[var(--rule)] bg-[var(--surface)] hover:bg-[var(--accent)] hover:text-white transition-all cursor-pointer"
              title="Toggle Sort Direction"
            >
              <ArrowUpDown size={14} />
            </button>
          </div>

          <div className="flex items-center gap-1.5">
            <span className="text-[10px] font-semibold uppercase text-[var(--ink-muted)]">Show:</span>
            <select
              value={pageSize}
              onChange={(e) => { setPageSize(Number(e.target.value)); setCurrentPage(1); }}
              className="border border-[var(--rule)] px-2 py-1 bg-[var(--surface)] font-semibold uppercase text-xs cursor-pointer focus:outline-hidden"
            >
              <option value={15}>15</option>
              <option value={25}>25</option>
              <option value={50}>50</option>
              <option value={100}>100</option>
            </select>
          </div>
        </div>
      </div>

      {/* TABLE SECTION */}
      <div className="border border-[var(--rule)] bg-[var(--surface)] overflow-x-auto">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="bg-[var(--ink)] text-[var(--canvas)] text-[10px] font-semibold uppercase tracking-wider border-b border-[var(--rule)]">
              <th className="p-3 w-12 text-center">#</th>
              <th className="p-3">Audience Member</th>
              <th className="p-3">Active Labels / Roles</th>
              <th className="p-3 text-right">Orders / Downloads</th>
              <th className="p-3 text-right">Total Spent</th>
              <th className="p-3">Partner / Sub Info</th>
              <th className="p-3 text-right">Last Active</th>
              <th className="p-3 text-center">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y-2 divide-[var(--rule)] text-xs font-bold">
            {loading ? (
              <tr>
                <td colSpan={8} className="p-12 text-center text-[var(--ink-muted)]">
                  <RefreshCw size={24} className="animate-spin mx-auto mb-2 text-[var(--ink)]" />
                  <span className="font-semibold uppercase tracking-wider text-xs">Aggregating Audience Ledger...</span>
                </td>
              </tr>
            ) : paginatedMembers.length === 0 ? (
              <tr>
                <td colSpan={8} className="p-12 text-center text-[var(--ink-muted)] font-bold uppercase text-xs">
                  No audience members found matching your filters.
                </td>
              </tr>
            ) : (
              paginatedMembers.map((member, idx) => {
                const globalIndex = (currentPage - 1) * pageSize + idx + 1;
                return (
                  <tr key={member.email} className="hover:bg-[var(--accent-tint)] transition-colors">
                    <td className="p-3 text-center font-mono text-[11px] text-[var(--ink-muted)]">
                      {globalIndex}
                    </td>

                    <td className="p-3">
                      <div className="font-semibold text-sm text-[var(--ink)] flex items-center gap-1.5">
                        <span>{member.name}</span>
                      </div>
                      <div className="text-[var(--ink-secondary)] font-mono text-[11px] flex items-center gap-1 mt-0.5">
                        <span>{member.email}</span>
                      </div>
                    </td>

                    <td className="p-3">
                      <div className="flex flex-wrap items-center gap-1.5">
                        {member.roles.includes('buyer_paid') && (
                          <span className="text-[9px] font-semibold uppercase px-2 py-0.5 bg-emerald-300 text-[var(--ink)] border border-[var(--rule)]">
                            BUYER: PAID
                          </span>
                        )}
                        {member.roles.includes('buyer_trial') && (
                          <span className="text-[9px] font-semibold uppercase px-2 py-0.5 bg-purple-300 text-[var(--ink)] border border-[var(--rule)]">
                            BUYER: TRIAL
                          </span>
                        )}
                        {member.roles.includes('subscriber') && (
                          <span className="text-[9px] font-semibold uppercase px-2 py-0.5 bg-sky-300 text-[var(--ink)] border border-[var(--rule)]">
                            SUBSCRIBER
                          </span>
                        )}
                        {member.roles.includes('partner') && (
                          <span className="text-[9px] font-semibold uppercase px-2 py-0.5 bg-amber-300 text-[var(--ink)] border border-[var(--rule)]">
                            PARTNER
                          </span>
                        )}
                        {member.roles.includes('payment') && (
                          <span className="text-[9px] font-semibold uppercase px-2 py-0.5 bg-blue-300 text-[var(--ink)] border border-[var(--rule)]">
                            PAYMENT
                          </span>
                        )}
                      </div>
                    </td>

                    <td className="p-3 text-right">
                      <div className="font-mono font-semibold text-[var(--ink)]">
                        {member.paidOrdersCount + member.trialOrdersCount} total
                      </div>
                      <div className="text-[10px] text-[var(--ink-muted)] font-bold uppercase mt-0.5">
                        {member.paidOrdersCount} paid / {member.trialOrdersCount} demo
                      </div>
                    </td>

                    <td className="p-3 text-right">
                      <div className={`font-mono font-semibold text-sm ${member.totalSpent > 0 ? 'text-emerald-500' : 'text-[var(--ink-muted)]'}`}>
                        ${member.totalSpent.toFixed(2)}
                      </div>
                      <div className="text-[9px] text-[var(--ink-muted)] uppercase">
                        {member.totalSpent > 0 ? 'Net Store Value' : 'Zero Commercial'}
                      </div>
                    </td>

                    <td className="p-3">
                      <div className="space-y-0.5 text-[11px]">
                        {member.partnerCode && (
                          <div className="flex items-center gap-1 text-amber-500 font-bold">
                            <Share2 size={11} className="text-amber-600" />
                            <span>
                              {member.roles.includes('payment') && !member.roles.includes('partner') ? 'Payout: ' : 'Code: '}
                              <code className="bg-amber-500/10 px-1 py-0.2 border border-[var(--rule)] font-mono text-[10px]">{member.partnerCode}</code>
                            </span>
                          </div>
                        )}
                        {member.subscriberStatus && (
                          <div className="flex items-center gap-1 text-sky-900 font-bold">
                            <Mail size={11} className="text-sky-600" />
                            <span className="capitalize">Newsletter: {member.subscriberStatus}</span>
                          </div>
                        )}
                        {!member.partnerCode && !member.subscriberStatus && (
                          <span className="text-[var(--ink-muted)] text-[10px] uppercase font-bold">—</span>
                        )}
                      </div>
                    </td>

                    <td className="p-3 text-right font-mono text-[11px] text-[var(--ink-secondary)]">
                      {member.lastActive && member.lastActive !== new Date(0).toISOString() ? (
                        <div>
                          <div>{new Date(member.lastActive).toLocaleDateString()}</div>
                          <div className="text-[9px] text-[var(--ink-muted)]">
                            First: {new Date(member.firstSeen).toLocaleDateString()}
                          </div>
                        </div>
                      ) : (
                        <span>—</span>
                      )}
                    </td>

                    <td className="p-3 text-center">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          onClick={() => handleCopyEmail(member.email)}
                          className="px-2 py-1 text-[10px] font-semibold uppercase bg-[var(--surface)] hover:bg-[var(--accent)] hover:text-[var(--on-accent)] border border-[var(--rule)] transition-all cursor-pointer inline-flex items-center gap-1"
                          title="Copy email to clipboard"
                        >
                          {copiedEmail === member.email ? (
                            <>
                              <Check size={11} className="text-emerald-500" />
                              <span>Copied</span>
                            </>
                          ) : (
                            <>
                              <Copy size={11} />
                              <span>Copy</span>
                            </>
                          )}
                        </button>
                        {(member.roles.includes('buyer_paid') || member.roles.includes('buyer_trial')) && (
                          <button
                            onClick={() => handleGenerateRecoveryCode(member.email)}
                            disabled={recoveryLoadingEmail === member.email}
                            className="p-1.5 text-[10px] font-semibold uppercase bg-[var(--surface)] text-[var(--ink)] hover:bg-[var(--accent)] hover:text-[var(--on-accent)] hover:border-[var(--accent)] border border-[var(--rule)] transition-all cursor-pointer disabled:opacity-40"
                            title="Generate 24h one-time password recovery code for this buyer"
                          >
                            <KeyRound size={12} className={recoveryLoadingEmail === member.email ? 'animate-spin' : ''} />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {/* PAGINATION CONTROLS */}
      {!loading && sortedMembers.length > 0 && (
        <div className="flex flex-col sm:flex-row items-center justify-between gap-3 text-xs font-bold pt-2">
          <div className="text-[var(--ink-secondary)] uppercase text-[11px]">
            Showing <span className="font-semibold text-[var(--ink)]">{(currentPage - 1) * pageSize + 1}</span> to{' '}
            <span className="font-semibold text-[var(--ink)]">{Math.min(currentPage * pageSize, sortedMembers.length)}</span> of{' '}
            <span className="font-semibold text-[var(--ink)]">{sortedMembers.length}</span> contacts
            {filteredMembers.length !== members.length && ` (filtered from ${members.length})`}
          </div>

          <div className="flex items-center gap-1">
            <button
              onClick={() => setCurrentPage(1)}
              disabled={currentPage === 1}
              className="px-2 py-1 border border-[var(--rule)] bg-[var(--surface)] hover:bg-[var(--accent)] hover:text-white disabled:opacity-30 disabled:pointer-events-none uppercase text-[10px] font-semibold transition-all cursor-pointer"
            >
              First
            </button>
            <button
              onClick={() => setCurrentPage(p => Math.max(1, p - 1))}
              disabled={currentPage === 1}
              className="p-1 border border-[var(--rule)] bg-[var(--surface)] hover:bg-[var(--accent)] hover:text-white disabled:opacity-30 disabled:pointer-events-none transition-all cursor-pointer"
            >
              <ChevronLeft size={16} />
            </button>

            <span className="px-3 py-1 bg-[var(--ink)] text-[var(--canvas)] font-mono text-xs border border-[var(--rule)]">
              {currentPage} / {totalPages}
            </span>

            <button
              onClick={() => setCurrentPage(p => Math.min(totalPages, p + 1))}
              disabled={currentPage === totalPages}
              className="p-1 border border-[var(--rule)] bg-[var(--surface)] hover:bg-[var(--accent)] hover:text-white disabled:opacity-30 disabled:pointer-events-none transition-all cursor-pointer"
            >
              <ChevronRight size={16} />
            </button>
            <button
              onClick={() => setCurrentPage(totalPages)}
              disabled={currentPage === totalPages}
              className="px-2 py-1 border border-[var(--rule)] bg-[var(--surface)] hover:bg-[var(--accent)] hover:text-white disabled:opacity-30 disabled:pointer-events-none uppercase text-[10px] font-semibold transition-all cursor-pointer"
            >
              Last
            </button>
          </div>
        </div>
      )}
      {/* ADMIN RECOVERY CODE MODAL */}
      {recoveryModal && (
        <div className="fixed inset-0 z-[99999] bg-black/75 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="w-full max-w-md bg-[var(--surface-opaque)] border border-[var(--rule)] shadow-2xl overflow-hidden">
            <div className="px-5 py-4 border-b border-[var(--rule)] bg-[var(--surface-subtle)] flex items-center justify-between">
              <div className="flex items-center gap-2">
                <KeyRound size={15} className="text-[var(--accent)]" />
                <span className="font-mono-tech text-xs font-semibold uppercase tracking-wider text-[var(--ink)]">
                  Buyer Recovery Code
                </span>
              </div>
              <button
                onClick={() => setRecoveryModal(null)}
                className="p-1 border border-[var(--rule)] text-[var(--ink)] hover:border-[var(--accent)] hover:text-[var(--accent)] cursor-pointer"
                title="Close"
              >
                <X size={15} />
              </button>
            </div>

            <div className="p-5 space-y-4 text-xs">
              <div>
                <span className="font-mono-tech text-[10px] uppercase tracking-wider text-[var(--ink-muted)] block mb-1">
                  Account Email
                </span>
                <div className="font-mono text-sm font-semibold text-[var(--ink)]">{recoveryModal.email}</div>
              </div>

              {recoveryModal.error ? (
                <div className="border border-red-500/40 bg-red-500/10 p-3 text-red-400 font-medium">
                  {recoveryModal.error}
                </div>
              ) : (
                <>
                  <div className="border border-[var(--accent)]/40 bg-[var(--canvas)] p-4 text-center">
                    <span className="font-mono-tech text-[10px] uppercase tracking-widest text-[var(--accent)] block mb-1">
                      One-Time Reset Code (Valid 24 Hours)
                    </span>
                    <div className="font-mono text-xl font-bold tracking-[0.15em] text-[var(--ink)] select-all">
                      {recoveryModal.code}
                    </div>
                  </div>

                  <p className="text-[11px] text-[var(--ink-secondary)] leading-relaxed">
                    Send this code or direct reset link to the buyer. It works once, expires in 24 hours, and does not count against their 2/day self-service email limit.
                  </p>

                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        if (recoveryModal.code) {
                          navigator.clipboard.writeText(recoveryModal.code);
                          setCopiedField('code');
                          setTimeout(() => setCopiedField(null), 2000);
                        }
                      }}
                      className="py-2.5 px-3 bg-[var(--accent)] text-[var(--on-accent)] hover:bg-[var(--accent-hover)] font-mono-tech text-[11px] font-semibold uppercase tracking-wider flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      {copiedField === 'code' ? <Check size={13} /> : <Copy size={13} />}
                      <span>{copiedField === 'code' ? 'Copied Code' : 'Copy Code'}</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        if (recoveryModal.resetUrl) {
                          navigator.clipboard.writeText(recoveryModal.resetUrl);
                          setCopiedField('link');
                          setTimeout(() => setCopiedField(null), 2000);
                        }
                      }}
                      className="py-2.5 px-3 border border-[var(--rule)] bg-[var(--surface)] text-[var(--ink)] hover:border-[var(--accent)] hover:text-[var(--accent)] font-mono-tech text-[11px] font-semibold uppercase tracking-wider flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      {copiedField === 'link' ? <Check size={13} /> : <Link2 size={13} />}
                      <span>{copiedField === 'link' ? 'Copied Link' : 'Copy Reset Link'}</span>
                    </button>
                  </div>
                </>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default AudienceDirectory;
