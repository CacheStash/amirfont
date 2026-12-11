import React, { useEffect, useState } from 'react';
import { Plus } from 'lucide-react';
import { supabase } from '../lib/supabase';
import { InContextCardWrapper, InContextAddSectionButton } from '../components/admin/InContextCardWrapper';

interface ContentItem {
  id: string;
  title: string;
  content: string;
  section_id: string;
  type: string;
  category?: string;
  sort_order?: number;
  updated_at?: string;
}

// Shared Bullet Style - Menggunakan Icon Plus (Hitam)
const PlusBullet = () => (
  <Plus size={14} className="shrink-0 mt-[0.4em] text-[var(--ink)]" strokeWidth={3} />
);

// Shared Box Style - Border 1px konsisten
const BrutalBox: React.FC<{ children: React.ReactNode, className?: string }> = ({ children, className = "" }) => (
  <div className={`border border-[var(--rule)] p-8 md:p-10 bg-[var(--surface-opaque)] backdrop-blur-sm ${className}`}>
    {children}
  </div>
);

// Clean Editorial Table Component (Dark & Light Adaptive)
const BrutalTable: React.FC<{ headers: string[], rows: string[][], title?: string }> = ({ headers, rows, title }) => (
  <div className="w-full border border-[var(--rule)] bg-[var(--surface-opaque)] mb-10 overflow-hidden">
    {title && (
      <div className="bg-[var(--accent)] text-[var(--on-accent)] p-4 font-mono-tech font-semibold text-xs tracking-[0.2em] uppercase">
        {title}
      </div>
    )}
    <div className="overflow-x-auto">
      <table className="w-full text-left border-collapse">
        <thead>
          <tr className="border-b border-[var(--rule)] bg-[var(--surface-subtle-opaque)]">
            {headers.map((h, i) => (
              <th key={i} className="p-4 border-r border-[var(--rule)] last:border-0 font-mono-tech font-semibold text-[10px] md:text-xs uppercase tracking-widest text-[var(--ink)]">
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row, i) => (
            <tr key={i} className="border-b border-[var(--rule)] last:border-0">
              {row.map((cell, j) => (
                <td key={j} className={`p-4 border-r border-[var(--rule)] last:border-0 font-normal text-xs md:text-sm normal-case leading-tight ${cell === '❌' ? 'text-red-400 font-bold' : cell === '✅' ? 'text-emerald-400 font-bold' : 'text-[var(--ink-secondary)]'}`}>
                  {cell}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  </div>
);

const FAQ: React.FC = () => {

  const [faqs, setFaqs] = useState<ContentItem[]>([]);
  const [loading, setLoading] = useState(true);
const [lastUpdated, setLastUpdated] = useState<string>('');

  const formatLastUpdated = (items: ContentItem[]) => {
    const dates = items.map(i => i.updated_at ? new Date(i.updated_at).getTime() : 0).filter(d => d > 0);
    if (!dates.length) return '';
    return new Date(Math.max(...dates)).toLocaleDateString('en-US', {
      month: 'long', day: 'numeric', year: 'numeric'
    }).toUpperCase();
  };
  const fetchFaqs = async () => {
    setLoading(true);
    const { data } = await supabase
      .from('site_content')
      .select('*')
      .eq('category', 'faq')
      .order('sort_order', { ascending: true });
    
    if (data) {
      setFaqs(data);
      setLastUpdated(formatLastUpdated(data));
    }
    setLoading(false);
  };

  useEffect(() => {
    fetchFaqs();
  }, []);

  const TermCard: React.FC<{ number: string, title: string, children: React.ReactNode }> = ({ number, title, children }) => (
    <div id={number} className="mb-10 w-full border border-[var(--rule)] bg-[var(--surface-opaque)] backdrop-blur-sm relative z-10 scroll-mt-24">
      <div className="border-b border-[var(--rule)] p-6 md:p-8">
        <h3 className="text-2xl md:text-4xl font-medium tracking-[-0.03em] text-[var(--ink)] leading-tight normal-case">
          <span className="font-mono-tech text-[var(--accent)] mr-4">{number}</span>
          <span dangerouslySetInnerHTML={{ __html: title }} />
        </h3>
      </div>
      <div className="p-6 md:p-10 space-y-6 normal-case text-[var(--ink-secondary)] leading-relaxed text-sm md:text-base">
        {children}
      </div>
    </div>
  );

  return (
    <div className="relative z-10 text-[var(--ink)] font-sans min-h-screen bg-transparent overflow-x-clip">
      <div className="w-full max-w-[1680px] mx-auto px-5 sm:px-8 lg:px-12 py-14 sm:py-20 relative z-10">
        {/* HEADER SECTION — Matches License / Canvas / Affiliate Editorial DNA */}
        <header className="pb-10 border-b border-[var(--rule)] mb-12 text-left">
          <span className="font-mono-tech text-xs uppercase tracking-widest text-[var(--accent)] block mb-3">
            Subqi Studio · Support &amp; Licensing Help
          </span>
          <h1 className="text-4xl sm:text-6xl font-medium tracking-[-0.035em] leading-[1.02] mb-5 text-[var(--ink)]">
            Frequently Asked{' '}
            <span className="italic font-serif-display font-normal text-[var(--accent)]">Questions.</span>
          </h1>
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 font-mono-tech text-xs text-[var(--ink-muted)] uppercase tracking-wider">
            <p>Clarity for Your Creative Workflow</p>
            <p>Last Updated: {lastUpdated || 'FEBRUARY 21, 2026'}</p>
          </div>
        </header>

        <main className="text-left">
          {loading ? (
            <div className="animate-pulse font-bold">LOADING_CONTENT...</div>
          ) : (
            faqs.map((item, index) => {
              // Deteksi jika item adalah tabel brutalist
              if (item.type === 'table') {
                try {
                  const tableData = JSON.parse(item.content);
                  return (
                    <InContextCardWrapper
                      key={item.id}
                      item={{ ...item, category: 'faq', page_path: '/faq', sort_order: index }}
                      category="faq"
                      pagePath="/faq"
                      onRefresh={fetchFaqs}
                    >
                      <BrutalTable 
                        title={item.title}
                        headers={tableData.headers}
                        rows={tableData.rows}
                      />
                    </InContextCardWrapper>
                  );
                } catch (e) {
                  return (
                    <div key={item.id} className="p-4 border border-[var(--rule)] text-red-600 font-bold mb-10 uppercase text-xs">
                      Error_Parsing_Table_Data
                    </div>
                  );
                }
              }

              // Default render sebagai kartu FAQ
              return (
                <InContextCardWrapper
                  key={item.id}
                  item={{ ...item, category: 'faq', page_path: '/faq', sort_order: index }}
                  category="faq"
                  pagePath="/faq"
                  onRefresh={fetchFaqs}
                >
                  <TermCard number={item.section_id || ''} title={item.title}>
                    <div 
                      className="editorial-cms prose max-w-none prose-p:leading-relaxed"
                      dangerouslySetInnerHTML={{ __html: item.content }} 
                    />
                  </TermCard>
                </InContextCardWrapper>
              );
            })
          )}

          <InContextAddSectionButton category="faq" pagePath="/faq" onRefresh={fetchFaqs} />
        </main>
        <div className="h-40 md:h-60 bg-transparent" />
      </div>
    </div>
  );
};

export default FAQ;