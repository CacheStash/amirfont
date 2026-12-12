import React, { useState, useEffect } from 'react';
import { Globe, Users, Activity, HardDrive, RefreshCw, AlertCircle } from 'lucide-react';
import { supabase } from '../../lib/supabase';

interface AnalyticsData {
  summary: {
    totalRequests: number;
    totalPageViews: number;
    uniqueVisitors: number;
    totalBytes: string;
  };
  dailyTrend: Array<{
    date: string;
    requests: number;
    uniques: number;
    pageViews: number;
  }>;
  topCountries: Array<{
    country: string;
    requests: number;
  }>;
  visitorSources: Array<{
    source: string;
    visits: number;
  }>;
  workerStats: {
    totalInvocations: number;
    errors: number;
  };
}

const WebAnalytics: React.FC = () => {
  const [data, setData] = useState<AnalyticsData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [timeRange, setTimeRange] = useState<'7' | '14' | '30'>('7');

  useEffect(() => {
    const controller = new AbortController();
    fetchAnalytics(controller.signal);
    return () => controller.abort();
  }, [timeRange]);

  const fetchAnalytics = async (signal?: AbortSignal) => {
    setLoading(true);
    setError(null);
    try {
      const { data: { session } } = await supabase.auth.getSession();
      const token = session?.access_token;

      if (!token) {
        throw new Error('Admin session not found. Please log in again.');
      }

      const res = await fetch(`/api/admin/analytics?days=${timeRange}`, {
        cache: 'no-store',
        signal,
        headers: {
          'Authorization': `Bearer ${token}`
        }
      });

      if (!res.ok) {
        const errJson: any = await res.json().catch(() => ({}));
        throw new Error(errJson?.message || errJson?.error || `HTTP Error ${res.status}`);
      }

      const raw: any = await res.json();

      if (raw?.errors && raw.errors.length > 0) {
        throw new Error(raw.errors[0]?.message || 'GraphQL Error');
      }

      const zoneData = raw?.data?.viewer?.zones?.[0];
      const http1d = zoneData?.httpRequests1dGroups || [];
      const workerInv = raw?.data?.viewer?.accounts?.[0]?.workersInvocationsAdaptive || [];

      // Deklarasi Akumulator Ringkasan
      let totalReq = 0;
      let totalBytesRaw = 0;
      let totalViews = 0;
      let totalUniques = 0;
      const countryTotals: Record<string, number> = {};

      const trend = http1d.map((g: any) => {
        const req = g.sum?.requests || 0;
        const b = g.sum?.bytes || 0;
        const pv = g.sum?.pageViews || 0;
        const u = g.uniq?.uniques || 0;

        // Akumulasi data negara dari countryMap
        const cMap = g.sum?.countryMap || [];
        cMap.forEach((item: any) => {
          const cName = item.clientCountryName || 'Unknown';
          countryTotals[cName] = (countryTotals[cName] || 0) + (item.requests || 0);
        });

        totalReq += req;
        totalBytesRaw += b;
        totalViews += pv;
        totalUniques += u;

        return {
          date: g.dimensions?.date || '',
          requests: req,
          uniques: u,
          pageViews: pv
        };
      });

      // Sortir Top 10 Negara
      const topCountries = Object.entries(countryTotals)
        .map(([country, requests]) => ({ country, requests }))
        .sort((a, b) => b.requests - a.requests)
        .slice(0, 10);

      // Worker invocations
      let workerTotal = 0;
      let workerErrors = 0;
      workerInv.forEach((w: any) => {
        workerTotal += w.sum?.requests || 0;
        workerErrors += w.sum?.errors || 0;
      });

      // Format Bytes ke MB / GB
      const formatBytes = (bytes: number) => {
        if (bytes === 0) return '0 B';
        const k = 1024;
        const sizes = ['B', 'KB', 'MB', 'GB'];
        const i = Math.floor(Math.log(bytes) / Math.log(k));
        return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
      };

      setData({
        summary: {
          totalRequests: totalReq,
          totalPageViews: totalViews,
          uniqueVisitors: totalUniques,
          totalBytes: formatBytes(totalBytesRaw)
        },
        dailyTrend: trend,
        topCountries,
        visitorSources: Array.isArray(raw?.visitorSources) ? raw.visitorSources : [],
        workerStats: {
          totalInvocations: workerTotal,
          errors: workerErrors
        }
      });
    } catch (err: any) {
      if (err?.name === 'AbortError') return;
      setError(err.message || 'Failed to load Cloudflare Analytics data');
    } finally {
      if (!signal?.aborted) setLoading(false);
    }
  };

  return (
    <div className="space-y-8">
      {/* HEADER CONTROLS */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between pb-6 border-b border-[var(--rule)] gap-4">
        <div>
          <h2 className="text-2xl font-semibold uppercase tracking-tight">Cloudflare Web Analytics</h2>
          <p className="text-xs text-[var(--ink-muted)] font-mono mt-1">Domain: subqi.com &amp; Worker: font.subqi.workers.dev</p>
        </div>
        <div className="flex items-center gap-3">
          <div className="flex border border-[var(--rule)] bg-[var(--surface)]">
            {(['7', '14', '30'] as const).map(range => (
              <button
                key={range}
                onClick={() => setTimeRange(range)}
                className={`px-3 py-1.5 text-xs font-bold font-mono transition-colors ${ timeRange === range ? 'bg-[var(--ink)] text-[var(--canvas)]' : 'hover:bg-[var(--surface-subtle)] text-[var(--ink)]' }`}
              >
                {range}D
              </button>
            ))}
          </div>
          <button
            onClick={() => fetchAnalytics()}
            disabled={loading}
            className="flex items-center gap-2 px-4 py-1.5 text-xs font-bold uppercase border border-[var(--rule)] bg-[var(--surface)] hover:bg-[var(--surface-subtle)] transition-all disabled:opacity-50"
          >
            <RefreshCw size={14} className={loading ? 'animate-spin' : ''} />
            Refresh
          </button>
        </div>
      </div>

      {error && (
        <div className="p-4 border border-red-600 bg-red-500/10 flex items-start gap-3 text-red-500 text-sm">
          <AlertCircle size={20} className="text-red-600 shrink-0 mt-0.5" />
          <div>
            <div className="font-bold uppercase tracking-wider text-xs text-red-500 mb-1">Gagal Sinkronisasi API</div>
            <div>{error}</div>
          </div>
        </div>
      )}

      {/* METRIC CARDS */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="p-5 border border-[var(--rule)] bg-[var(--surface)]">
          <div className="flex items-center justify-between text-[var(--ink-muted)] mb-2">
            <span className="text-[10px] font-semibold uppercase tracking-wider">Unique Visitors</span>
            <Users size={16} className="text-[var(--ink)]" />
          </div>
          <div className="text-3xl font-semibold font-mono">
            {loading ? '...' : (data?.summary.uniqueVisitors.toLocaleString() || '0')}
          </div>
          <div className="text-[10px] text-[var(--ink-muted)] mt-2 font-mono">Zone subqi.com</div>
        </div>

        <div className="p-5 border border-[var(--rule)] bg-[var(--surface)]">
          <div className="flex items-center justify-between text-[var(--ink-muted)] mb-2">
            <span className="text-[10px] font-semibold uppercase tracking-wider">Total Requests</span>
            <Activity size={16} className="text-[var(--ink)]" />
          </div>
          <div className="text-3xl font-semibold font-mono">
            {loading ? '...' : (data?.summary.totalRequests.toLocaleString() || '0')}
          </div>
          <div className="text-[10px] text-[var(--ink-muted)] mt-2 font-mono">{data?.summary.totalPageViews.toLocaleString() || '0'} Pageviews</div>
        </div>

        <div className="p-5 border border-[var(--rule)] bg-[var(--surface)]">
          <div className="flex items-center justify-between text-[var(--ink-muted)] mb-2">
            <span className="text-[10px] font-semibold uppercase tracking-wider">Bandwidth</span>
            <HardDrive size={16} className="text-[var(--ink)]" />
          </div>
          <div className="text-3xl font-semibold font-mono">
            {loading ? '...' : (data?.summary.totalBytes || '0 B')}
          </div>
          <div className="text-[10px] text-[var(--ink-muted)] mt-2 font-mono">Egress Edge Cloudflare</div>
        </div>

        <div className="p-5 border border-[var(--rule)] bg-[var(--surface)]">
          <div className="flex items-center justify-between text-[var(--ink-muted)] mb-2">
            <span className="text-[10px] font-semibold uppercase tracking-wider">Worker Invocations</span>
            <Globe size={16} className="text-[var(--ink)]" />
          </div>
          <div className="text-3xl font-semibold font-mono">
            {loading ? '...' : (data?.workerStats.totalInvocations.toLocaleString() || '0')}
          </div>
          <div className="text-[10px] text-[var(--ink-muted)] mt-2 font-mono">{data?.workerStats.errors || 0} Error Executions</div>
        </div>
      </div>

      {/* DETAIL BREAKDOWNS */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* DAILY LOG TABLE */}
        <div className="border border-[var(--rule)] bg-[var(--surface)] p-5">
          <h3 className="font-semibold text-sm uppercase tracking-wider mb-4 pb-2 border-b border-[var(--rule)]">
            Daily Activity
          </h3>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs font-mono">
              <thead>
                <tr className="border-b border-[var(--rule)] text-[var(--ink-muted)]">
                  <th className="pb-2 font-bold">DATE</th>
                  <th className="pb-2 font-bold text-right">UNIQUES</th>
                  <th className="pb-2 font-bold text-right">REQUESTS</th>
                  <th className="pb-2 font-bold text-right">PAGEVIEWS</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--rule)]">
                {loading ? (
                  <tr>
                    <td colSpan={4} className="py-6 text-center text-[var(--ink-muted)]">Loading activity logs...</td>
                  </tr>
                ) : data?.dailyTrend.length === 0 ? (
                  <tr>
                    <td colSpan={4} className="py-6 text-center text-[var(--ink-muted)]">No traffic data available</td>
                  </tr>
                ) : (
                  data?.dailyTrend.map((row, idx) => (
                    <tr key={idx} className="hover:bg-[var(--surface-subtle)]">
                      <td className="py-2.5 font-bold">{row.date}</td>
                      <td className="py-2.5 text-right font-medium">{row.uniques.toLocaleString()}</td>
                      <td className="py-2.5 text-right font-medium">{row.requests.toLocaleString()}</td>
                      <td className="py-2.5 text-right font-medium">{row.pageViews.toLocaleString()}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* TOP COUNTRIES */}
        <div className="border border-[var(--rule)] bg-[var(--surface)] p-5">
          <h3 className="font-semibold text-sm uppercase tracking-wider mb-4 pb-2 border-b border-[var(--rule)]">
            Top Visitors by Country
          </h3>
          <div className="space-y-3">
            {loading ? (
              <div className="py-6 text-center text-[var(--ink-muted)] text-xs font-mono">Loading country breakdown...</div>
            ) : data?.topCountries.length === 0 ? (
              <div className="py-6 text-center text-[var(--ink-muted)] text-xs font-mono">No requests recorded yet</div>
            ) : (
              data?.topCountries.map((c, idx) => {
                const maxVal = data.topCountries[0]?.requests || 1;
                const pct = Math.round((c.requests / maxVal) * 100);
                return (
                  <div key={idx} className="space-y-1">
                    <div className="flex justify-between text-xs font-mono">
                      <span className="font-bold">{c.country}</span>
                      <span className="text-[var(--ink-muted)]">{c.requests.toLocaleString()} req</span>
                    </div>
                    <div className="w-full bg-[var(--surface-subtle)] h-2 border border-[var(--rule)]">
                      <div className="bg-[var(--ink)] h-full" style={{ width: `${pct}%` }} />
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      </div>

      {/* VISITOR TRAFFIC SOURCES (GOOGLE, DAFONT, SOCIAL, DIRECT) */}
      <div className="border border-[var(--rule)] bg-[var(--surface)] p-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-5 pb-2 border-b border-[var(--rule)]">
          <h3 className="font-semibold text-sm uppercase tracking-wider">
            Top Visitor Sources (Google, DaFont, Social, Direct)
          </h3>
          <span className="text-[10px] font-mono text-[var(--ink-muted)]">
            First-party session tracker · Last {timeRange}D
          </span>
        </div>
        {loading ? (
          <div className="py-6 text-center text-[var(--ink-muted)] text-xs font-mono">Loading traffic sources...</div>
        ) : !data?.visitorSources || data.visitorSources.length === 0 ? (
          <div className="py-6 text-center text-[var(--ink-muted)] text-xs font-mono">
            No visitor source sessions recorded yet in this range (tracking starts automatically for new visits).
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
            {/* BAR GRAPH */}
            <div className="space-y-3">
              {data.visitorSources.slice(0, 8).map((s, idx) => {
                const maxVal = data.visitorSources[0]?.visits || 1;
                const pct = Math.round((s.visits / maxVal) * 100);
                return (
                  <div key={idx} className="space-y-1">
                    <div className="flex justify-between text-xs font-mono">
                      <span className="font-bold">{s.source}</span>
                      <span className="text-[var(--ink-muted)]">{s.visits.toLocaleString()} visits</span>
                    </div>
                    <div className="w-full bg-[var(--surface-subtle)] h-2 border border-[var(--rule)]">
                      <div className="bg-[var(--ink)] h-full" style={{ width: `${pct}%` }} />
                    </div>
                  </div>
                );
              })}
            </div>

            {/* STRUCTURED TABLE */}
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs font-mono">
                <thead>
                  <tr className="border-b border-[var(--rule)] text-[var(--ink-muted)]">
                    <th className="pb-2 font-bold">SOURCE / REFERRER</th>
                    <th className="pb-2 font-bold text-right">SESSIONS</th>
                    <th className="pb-2 font-bold text-right">SHARE</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--rule)]">
                  {(() => {
                    const totalVisits = data.visitorSources.reduce((acc, x) => acc + x.visits, 0) || 1;
                    return data.visitorSources.map((s, idx) => (
                      <tr key={idx} className="hover:bg-[var(--surface-subtle)]">
                        <td className="py-2 font-bold">{s.source}</td>
                        <td className="py-2 text-right">{s.visits.toLocaleString()}</td>
                        <td className="py-2 text-right text-[var(--ink-muted)]">{((s.visits / totalVisits) * 100).toFixed(1)}%</td>
                      </tr>
                    ));
                  })()}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default WebAnalytics;
