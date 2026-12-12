import React, { useState, useEffect, useMemo } from 'react';
import { supabase } from '../../lib/supabase';
import { 
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer,
  LineChart, Line, PieChart, Pie, Cell 
} from 'recharts';
import { Download, ChevronLeft, ChevronRight, Filter, Calendar, Users } from 'lucide-react';

// --- TYPES & INTERFACES ---
interface OrderData {
  id: string;
  transaction_id: string;
  download_type: 'trial' | 'full';
  download_date: string;
  font_name: string;
  buyer_email: string;
  usages: string[];
  metadata: {
    price_at_purchase?: number;
    traffic_source?: string;
    affiliate_ref?: string | null;
    is_sandbox?: boolean;
    paypal_mode?: string;
  };
}

interface SubscriberData {
  email: string;
  source: string;
  status: string;
  created_at: string;
}

interface ChartPoint {
  date?: string;
  name?: string;
  amount?: number;
  count?: number;
  revenue?: number;
  value?: number;
}

interface WarmLead {
  email: string;
  fonts: string;
  lastDate: string;
}

interface SourceStat {
  name: string;
  paid: number;
  trial: number;
  revenue: number;
  value: number;
}

interface StatsResult {
  lineData: ChartPoint[];
  barData: ChartPoint[];
  pieData: ChartPoint[];
  sourceData: SourceStat[];
  totalRevenue: number;
  paidCount: number;
  trialCount: number;
  aov: number;
  conversionRate: number;
  repeatBuyerRate: number;
  warmLeads: WarmLead[];
}

const COLORS = ['#4d88ff', '#0044ff', '#93c5fd', '#38bdf8', '#818cf8', '#cbd5e1'];

const Statistics: React.FC = () => {
  const [salesData, setSalesData] = useState<OrderData[]>([]);
  const [subscribers, setSubscribers] = useState<SubscriberData[]>([]);
  const [loading, setLoading] = useState(true);
  const [subPage, setSubPage] = useState(1);
  const [subCount, setSubCount] = useState(0);
  const itemsPerPage = 10;

  // Filters State
  const [dateRange, setDateRange] = useState('monthly'); // weekly, monthly, yearly, custom
  const [customStart, setCustomStart] = useState('');
  const [customEnd, setCustomEnd] = useState('');
  const [fontFilter, setFontFilter] = useState('all');
  const [typeFilter, setTypeFilter] = useState('all');
  const [excludeSandbox, setExcludeSandbox] = useState(true);
  const [excludedEmailsInput, setExcludedEmailsInput] = useState(() => {
    try { return localStorage.getItem('sq_stats_excluded_emails') || ''; } catch { return ''; }
  });

  const handleExcludedEmailsChange = (val: string) => {
    setExcludedEmailsInput(val);
    try { localStorage.setItem('sq_stats_excluded_emails', val); } catch (_) {}
  };

  const { filteredSalesData, excludedSandboxCount } = useMemo(() => {
    if (!excludeSandbox) return { filteredSalesData: salesData, excludedSandboxCount: 0 };
    const customExcluded = excludedEmailsInput
      .split(',')
      .map(e => e.trim().toLowerCase())
      .filter(Boolean);

    let hidden = 0;
    const kept = salesData.filter((row) => {
      const email = (row.buyer_email || '').trim().toLowerCase();
      const tx = (row.transaction_id || '').trim().toUpperCase();
      const isSandboxRow =
        row.metadata?.is_sandbox === true ||
        row.metadata?.paypal_mode === 'sandbox' ||
        tx.startsWith('SANDBOX') ||
        tx.startsWith('TEST-') ||
        /^sb-.*@.*\.example\.com$/i.test(email) ||
        email.includes('sandbox') ||
        customExcluded.includes(email);
      if (isSandboxRow) {
        hidden++;
        return false;
      }
      return true;
    });
    return { filteredSalesData: kept, excludedSandboxCount: hidden };
  }, [salesData, excludeSandbox, excludedEmailsInput]);

  useEffect(() => {
    fetchSalesData();
    fetchSubscribers();
  }, [dateRange, customStart, customEnd, fontFilter, typeFilter]);

  useEffect(() => {
    fetchSubscribers();
  }, [subPage]);

  const fetchSalesData = async () => {
    setLoading(true);
    let query = supabase.from('admin_order_view').select('*');

    if (dateRange !== 'custom') {
      const now = new Date();
      let startDate = new Date();
      
      if (dateRange === 'weekly') startDate.setDate(now.getDate() - 7);
      else if (dateRange === 'monthly') startDate.setMonth(now.getMonth() - 1);
      else if (dateRange === 'yearly') startDate.setFullYear(now.getFullYear() - 1);
      
      query = query.gte('download_date', startDate.toISOString());
    } else if (customStart && customEnd) {
      query = query.gte('download_date', new Date(customStart).toISOString())
                   .lte('download_date', new Date(customEnd).toISOString());
    }

    if (fontFilter !== 'all') query = query.eq('font_name', fontFilter);
    if (typeFilter !== 'all') query = query.eq('download_type', typeFilter);

    const { data } = await query.order('download_date', { ascending: true });
    if (data) setSalesData(data as OrderData[]);
    setLoading(false);
  };

  const fetchSubscribers = async () => {
    const from = (subPage - 1) * itemsPerPage;
    const to = from + itemsPerPage - 1;
    const { data, count } = await supabase
      .from('fontsubscribers')
      .select('*', { count: 'exact' })
      .order('created_at', { ascending: false })
      .range(from, to);
    
    if (data) {
      setSubscribers(data as SubscriberData[]);
      setSubCount(count || 0);
    }
  };

  // --- DATA PROCESSING (FIXED TYPES) ---
  const stats: StatsResult = useMemo(() => {
    const initialAccumulator = {
      revenueOverTime: {} as Record<string, number>,
      salesPerFont: {} as Record<string, { count: number; revenue: number }>,
      usageDist: {} as Record<string, number>,
      sourceDist: {} as Record<string, { paid: number; trial: number; revenue: number; total: number }>,
      paidCount: 0,
      trialCount: 0,
      paidEmailCounts: {} as Record<string, number>,
      trialEmails: {} as Record<string, { fonts: Set<string>; lastDate: string }>,
      totalRevenue: 0
    };

    const processed = filteredSalesData.reduce((acc, curr) => {
      const date = new Date(curr.download_date).toLocaleDateString();
      const price = curr.metadata?.price_at_purchase || 0;
      const emailKey = (curr.buyer_email || '').trim().toLowerCase();
      const isTrial = curr.download_type === 'trial';
      
      acc.revenueOverTime[date] = (acc.revenueOverTime[date] || 0) + price;
      if (!acc.salesPerFont[curr.font_name]) acc.salesPerFont[curr.font_name] = { count: 0, revenue: 0 };
      acc.salesPerFont[curr.font_name].count += 1;
      acc.salesPerFont[curr.font_name].revenue += price;
      
      curr.usages?.forEach((u: string) => {
        acc.usageDist[u] = (acc.usageDist[u] || 0) + 1;
      });

      const srcLabel = curr.metadata?.affiliate_ref
        ? `affiliate:${curr.metadata.affiliate_ref}`
        : (curr.metadata?.traffic_source || 'direct / legacy');
      if (!acc.sourceDist[srcLabel]) acc.sourceDist[srcLabel] = { paid: 0, trial: 0, revenue: 0, total: 0 };
      acc.sourceDist[srcLabel].total += 1;
      if (isTrial) {
        acc.sourceDist[srcLabel].trial += 1;
      } else {
        acc.sourceDist[srcLabel].paid += 1;
        acc.sourceDist[srcLabel].revenue += price;
      }

      if (isTrial) {
        acc.trialCount += 1;
        if (emailKey) {
          if (!acc.trialEmails[emailKey]) {
            acc.trialEmails[emailKey] = { fonts: new Set(), lastDate: curr.download_date };
          }
          acc.trialEmails[emailKey].fonts.add(curr.font_name);
          if (curr.download_date > acc.trialEmails[emailKey].lastDate) {
            acc.trialEmails[emailKey].lastDate = curr.download_date;
          }
        }
      } else {
        acc.paidCount += 1;
        if (emailKey) {
          acc.paidEmailCounts[emailKey] = (acc.paidEmailCounts[emailKey] || 0) + 1;
        }
      }

      acc.totalRevenue += price;
      return acc;
    }, initialAccumulator);

    const lineData: ChartPoint[] = Object.keys(processed.revenueOverTime).map(date => ({ 
      date, 
      amount: processed.revenueOverTime[date] 
    }));
    
    const barData: ChartPoint[] = Object.keys(processed.salesPerFont)
      .map(name => ({
        name,
        count: processed.salesPerFont[name].count,
        revenue: Number(processed.salesPerFont[name].revenue.toFixed(2))
      }))
      .sort((a, b) => (b.revenue || 0) - (a.revenue || 0) || (b.count || 0) - (a.count || 0))
      .slice(0, 10);
    
    const pieData: ChartPoint[] = Object.keys(processed.usageDist).map(name => ({ 
      name, 
      value: processed.usageDist[name] 
    }));

    const sourceData: SourceStat[] = Object.entries(processed.sourceDist)
      .map(([name, d]) => ({ name, paid: d.paid, trial: d.trial, revenue: Number(d.revenue.toFixed(2)), value: d.total }))
      .sort((a, b) => b.revenue - a.revenue || b.value - a.value)
      .slice(0, 10);

    const uniqueTrialEmails = Object.keys(processed.trialEmails);
    const convertedTrials = uniqueTrialEmails.filter(e => (processed.paidEmailCounts[e] || 0) > 0).length;
    const conversionRate = uniqueTrialEmails.length > 0
      ? Number(((convertedTrials / uniqueTrialEmails.length) * 100).toFixed(1))
      : 0;

    const uniqueBuyers = Object.keys(processed.paidEmailCounts);
    const repeatBuyers = uniqueBuyers.filter(e => processed.paidEmailCounts[e] > 1).length;
    const repeatBuyerRate = uniqueBuyers.length > 0
      ? Number(((repeatBuyers / uniqueBuyers.length) * 100).toFixed(1))
      : 0;

    const aov = processed.paidCount > 0 ? Number((processed.totalRevenue / processed.paidCount).toFixed(2)) : 0;

    const warmLeads: WarmLead[] = uniqueTrialEmails
      .filter(e => !processed.paidEmailCounts[e])
      .map(email => ({
        email,
        fonts: Array.from(processed.trialEmails[email].fonts).join('; '),
        lastDate: processed.trialEmails[email].lastDate
      }))
      .sort((a, b) => (b.lastDate || '').localeCompare(a.lastDate || ''));

    return {
      lineData,
      barData,
      pieData,
      sourceData,
      totalRevenue: processed.totalRevenue,
      paidCount: processed.paidCount,
      trialCount: processed.trialCount,
      aov,
      conversionRate,
      repeatBuyerRate,
      warmLeads
    };
  }, [filteredSalesData]);

  const exportWarmLeadsCSV = () => {
    if (stats.warmLeads.length === 0) return;
    const headers = ['Email', 'Trial Fonts', 'Last Trial Date'];
    const csv = [
      headers.join(','),
      ...stats.warmLeads.map(l => [l.email, `"${l.fonts.replace(/"/g, '""')}"`, l.lastDate].join(','))
    ].join('\n');
    const blob = new Blob([csv], { type: 'text/csv' });
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `WARM_TRIAL_LEADS_${new Date().toISOString().split('T')[0]}.csv`;
    a.click();
  };

  const exportSubscribersCSV = () => {
    const headers = ['Email', 'Source', 'Status', 'Date'];
    const csv = [
      headers.join(','), 
      ...subscribers.map(s => [s.email, s.source, s.status, s.created_at].join(','))
    ].join('\n');
    
    const blob = new Blob([csv], { type: 'text/csv' });
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `SUBSCRIBERS_${new Date().toISOString().split('T')[0]}.csv`;
    a.click();
  };

  return (
    <div className="space-y-10 font-mono uppercase">
      {/* HEADER & FILTERS */}
      <div className="flex flex-col md:flex-row justify-between items-start md:items-end gap-6 border-b border-[var(--rule)] pb-6">
        <div>
          <h2 className="text-4xl font-semibold italic">ANALYTICS_CORE</h2>
          <p className="text-xs font-bold text-[var(--ink-muted)] mt-1">Total Revenue: <span className="text-[var(--ink)]">${stats.totalRevenue}</span></p>
        </div>
        
        <div className="flex flex-wrap gap-4">

            {/* Date Range Selector */}
          <div className="flex gap-2">
            <select 
              value={dateRange} 
              onChange={(e) => setDateRange(e.target.value)} 
              className="border border-[var(--rule)] p-2 text-[10px] font-semibold outline-none bg-[var(--surface)]"
            >
              <option value="weekly">LAST_7_DAYS</option>
              <option value="monthly">LAST_30_DAYS</option>
              <option value="yearly">LAST_YEAR</option>
              <option value="custom">CUSTOM_RANGE</option>
            </select>

            {dateRange === 'custom' && (
              <div className="flex gap-2 animate-in fade-in slide-in-from-right-2">
                <input 
                  type="date" 
                  value={customStart} 
                  onChange={(e) => setCustomStart(e.target.value)}
                  className="border border-[var(--rule)] p-1 text-[10px] font-semibold outline-none"
                />
                <input 
                  type="date" 
                  value={customEnd} 
                  onChange={(e) => setCustomEnd(e.target.value)}
                  className="border border-[var(--rule)] p-1 text-[10px] font-semibold outline-none"
                />
              </div>
            )}
          </div>

          <select value={fontFilter} onChange={(e) => setFontFilter(e.target.value)} className="border border-[var(--rule)] p-2 text-[10px] font-semibold outline-none bg-[var(--surface)]">
            <option value="all">ALL_FONTS</option>
            {Array.from(new Set(salesData.map(d => d.font_name))).map(f => <option key={f} value={f}>{f}</option>)}
          </select>
          <select value={typeFilter} onChange={(e) => setTypeFilter(e.target.value)} className="border border-[var(--rule)] p-2 text-[10px] font-semibold outline-none bg-[var(--surface)]">
            <option value="all">ALL_TYPES</option>
            <option value="full">FULL_LICENSE</option>
            <option value="trial">DEMO_TRIAL</option>
          </select>

          <label className="flex items-center gap-2 border border-[var(--rule)] px-3 py-2 text-[10px] font-semibold bg-[var(--surface)] cursor-pointer select-none">
            <input
              type="checkbox"
              checked={excludeSandbox}
              onChange={(e) => setExcludeSandbox(e.target.checked)}
              className="accent-black"
            />
            <span>HIDE_SANDBOX{excludedSandboxCount > 0 ? ` (${excludedSandboxCount})` : ''}</span>
          </label>
        </div>
      </div>

      {excludeSandbox && (
        <div className="flex flex-col sm:flex-row sm:items-center gap-2 text-[10px] font-mono text-[var(--ink-secondary)] -mt-6">
          <span className="font-semibold shrink-0">EXCLUDE_TEST_EMAILS:</span>
          <input
            type="text"
            value={excludedEmailsInput}
            onChange={(e) => handleExcludedEmailsChange(e.target.value)}
            placeholder="e.g. yourtest@gmail.com, dev@subqi.com"
            className="flex-1 max-w-md border border-[var(--rule)] bg-[var(--surface)] px-2.5 py-1 text-[10px] outline-none normal-case"
          />
        </div>
      )}

      {/* KPI SUMMARY STRIP */}
      <div className="grid grid-cols-2 md:grid-cols-5 gap-4">
        <div className="border border-[var(--rule)] p-4 bg-[var(--surface)]">
          <span className="text-[9px] font-semibold text-[var(--ink-muted)] block">PAID_ORDERS</span>
          <span className="text-2xl font-semibold mt-1 block">{stats.paidCount}</span>
        </div>
        <div className="border border-[var(--rule)] p-4 bg-[var(--surface)]">
          <span className="text-[9px] font-semibold text-[var(--ink-muted)] block">AVG_ORDER_VALUE</span>
          <span className="text-2xl font-semibold mt-1 block">${stats.aov}</span>
        </div>
        <div className="border border-[var(--rule)] p-4 bg-[var(--surface)]">
          <span className="text-[9px] font-semibold text-[var(--ink-muted)] block">TRIAL_DOWNLOADS</span>
          <span className="text-2xl font-semibold mt-1 block">{stats.trialCount}</span>
        </div>
        <div className="border border-[var(--rule)] p-4 bg-[var(--surface)]">
          <span className="text-[9px] font-semibold text-[var(--ink-muted)] block">TRIAL_TO_PAID</span>
          <span className="text-2xl font-semibold mt-1 block">{stats.conversionRate}%</span>
        </div>
        <div className="border border-[var(--rule)] p-4 bg-[var(--surface)] col-span-2 md:col-span-1 flex flex-col justify-between">
          <div>
            <span className="text-[9px] font-semibold text-[var(--ink-muted)] block">REPEAT / LEADS</span>
            <span className="text-lg font-semibold mt-1 block">{stats.repeatBuyerRate}% · {stats.warmLeads.length}</span>
          </div>
          {stats.warmLeads.length > 0 && (
            <button onClick={exportWarmLeadsCSV} className="mt-2 text-[9px] font-semibold text-[var(--accent)] hover:underline flex items-center gap-1 cursor-pointer">
              <Download size={11}/> EXPORT_LEADS
            </button>
          )}
        </div>
      </div>

      {/* CHARTS GRID */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
        <div className="border border-[var(--rule)] p-6 bg-[var(--surface)]">
          <h3 className="text-sm font-semibold mb-6 flex items-center gap-2"><Calendar size={14}/> REVENUE_STREAM</h3>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={stats.lineData}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#eee" />
                <XAxis dataKey="date" hide />
                <YAxis fontSize={10} fontStyle="bold" />
                <Tooltip contentStyle={{ borderRadius: '0', border: '2px solid black' }} />
                <Line 
                  type="monotone" 
                  dataKey="amount" 
                  stroke="#4d88ff" 
                  strokeWidth={3} 
                  dot={{ r: 4, fill: '#fff', stroke: '#000', strokeWidth: 2 }} 
                  activeDot={{ r: 6, fill: '#4d88ff', stroke: '#ffffff', strokeWidth: 2 }}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="border border-[var(--rule)] p-6 bg-[var(--surface)]">
          <h3 className="text-sm font-semibold mb-6 flex items-center gap-2"><Filter size={14}/> USAGE_DYNAMICS</h3>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie data={stats.pieData} innerRadius={60} outerRadius={80} paddingAngle={5} dataKey="value">
                  {stats.pieData.map((_entry: ChartPoint, index: number) => (
                    <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip />
                <Legend iconType="rect" wrapperStyle={{ fontSize: '10px', fontWeight: 'bold' }} />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* TOP FONTS & TRAFFIC ATTRIBUTION */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
        <div className="border border-[var(--rule)] p-6 bg-[var(--surface)]">
          <h3 className="text-sm font-semibold mb-6 flex items-center gap-2"><Calendar size={14}/> TOP_FONTS_PERFORMANCE</h3>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={stats.barData}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#eee" />
                <XAxis dataKey="name" fontSize={9} interval={0} angle={-15} textAnchor="end" height={50} />
                <YAxis fontSize={10} fontStyle="bold" />
                <Tooltip contentStyle={{ borderRadius: '0', border: '2px solid black' }} />
                <Bar dataKey="revenue" name="Revenue ($)" fill="#4d88ff" />
                <Bar dataKey="count" name="Orders / Downloads" fill="#93c5fd" />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="border border-[var(--rule)] p-6 bg-[var(--surface)]">
          <h3 className="text-sm font-semibold mb-5 flex items-center gap-2"><Filter size={14}/> BUYER_ATTRIBUTION (GOOGLE, DAFONT, DIRECT)</h3>
          {stats.sourceData.length === 0 ? (
            <p className="text-xs text-[var(--ink-muted)]">NO_ATTRIBUTION_DATA</p>
          ) : (
            <div className="space-y-5">
              <div className="space-y-2.5">
                {stats.sourceData.slice(0, 5).map((s, idx) => {
                  const maxVal = Math.max(...stats.sourceData.map(x => x.value), 1);
                  const pct = Math.round((s.value / maxVal) * 100);
                  return (
                    <div key={idx} className="space-y-1">
                      <div className="flex justify-between text-xs font-bold">
                        <span className="lowercase">{s.name}</span>
                        <span className="text-[var(--ink-secondary)]">${s.revenue.toLocaleString()} · {s.paid}P / {s.trial}T</span>
                      </div>
                      <div className="w-full bg-[var(--surface-subtle)] h-2 border border-[var(--rule)]">
                        <div className="bg-[var(--ink)] h-full" style={{ width: `${pct}%` }} />
                      </div>
                    </div>
                  );
                })}
              </div>

              <div className="overflow-x-auto border-t border-[var(--rule)] pt-4">
                <table className="w-full text-left text-[11px] font-mono">
                  <thead>
                    <tr className="border-b border-[var(--rule)] text-[var(--ink-muted)]">
                      <th className="pb-2">SOURCE</th>
                      <th className="pb-2 text-right">PAID</th>
                      <th className="pb-2 text-right">TRIAL</th>
                      <th className="pb-2 text-right">REVENUE</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--rule)]">
                    {stats.sourceData.map((s, idx) => (
                      <tr key={idx}>
                        <td className="py-1.5 font-bold lowercase">{s.name}</td>
                        <td className="py-1.5 text-right">{s.paid}</td>
                        <td className="py-1.5 text-right">{s.trial}</td>
                        <td className="py-1.5 text-right font-semibold">${s.revenue.toLocaleString()}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* SUBSCRIBERS TABLE */}
      <div className="space-y-4 pt-10">
        <div className="flex justify-between items-center">
          <h3 className="text-2xl font-semibold italic flex items-center gap-3"><Users size={24}/> EMAIL_SUBSCRIBERS</h3>
          <button onClick={exportSubscribersCSV} className="bg-[var(--ink)] text-[var(--canvas)] px-4 py-2 text-[10px] font-semibold flex items-center gap-2 hover:bg-[var(--accent)]">
            <Download size={14}/> EXPORT_LIST
          </button>
        </div>
        <div className="border border-[var(--rule)] bg-[var(--surface)] overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-[var(--surface-subtle)] border-b border-[var(--rule)] text-[10px] font-semibold text-[var(--ink-muted)]">
                <th className="p-4">EMAIL_ADDRESS</th>
                <th className="p-4">ENTRY_SOURCE</th>
                <th className="p-4">STATUS</th>
              </tr>
            </thead>
            <tbody className="text-[11px] font-bold">
              {subscribers.map((s, i) => (
                <tr key={i} className="border-b border-[var(--rule)] hover:bg-[var(--accent-tint)]">
                  <td className="p-4 lowercase">{s.email}</td>
                  <td className="p-4 uppercase">{s.source}</td>
                  <td className="p-4"><span className="px-2 py-0.5 border border-[var(--rule)] bg-green-400 text-[var(--ink)]">{s.status}</span></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        
        <div className="flex justify-center items-center gap-4 pt-4">
          <button onClick={() => setSubPage(p => Math.max(1, p - 1))} className="p-2 border border-[var(--rule)] disabled:opacity-20"><ChevronLeft size={16}/></button>
          <span className="text-[10px] font-semibold">PAGE {subPage} OF {Math.ceil(subCount/itemsPerPage)}</span>
          <button onClick={() => setSubPage(p => p + 1)} disabled={subPage >= Math.ceil(subCount/itemsPerPage)} className="p-2 border border-[var(--rule)] disabled:opacity-20"><ChevronRight size={16}/></button>
        </div>
      </div>
    </div>
  );
};

export default Statistics;
