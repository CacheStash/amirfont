import React, { useEffect, useState } from 'react';
import { Plus } from 'lucide-react';
import { supabase } from '../lib/supabase';
import { InContextCardWrapper, InContextAddSectionButton } from '../components/admin/InContextCardWrapper';

interface ContentItem {
  id: string;
  title: string;
  content: string;
  section_id: string;
  category?: string;
  sort_order?: number;
  type?: string;
  updated_at?: string;
}
const PlusBullet = () => (
  <Plus size={14} className="shrink-0 mt-[0.4em] text-black" strokeWidth={3} />
);

// Shared Box Style - Brutalist Box standar (Border hitam tegas)
const BrutalBox: React.FC<{ children: React.ReactNode, className?: string }> = ({ children, className = "" }) => (
  <div className={`border border-black p-8 md:p-10 bg-white ${className}`}>
    {children}
  </div>
);

const License: React.FC = () => {
  // Komponen Kartu Term - Kotak Biasa Brutalist Style
  const [licenses, setLicenses] = useState<ContentItem[]>([]);
  const [loading, setLoading] = useState(true);

  const [lastUpdated, setLastUpdated] = useState<string>('');

  const formatLastUpdated = (items: ContentItem[]) => {
    const dates = items.map(i => i.updated_at ? new Date(i.updated_at).getTime() : 0).filter(d => d > 0);
    if (!dates.length) return '';
    return new Date(Math.max(...dates)).toLocaleDateString('en-US', {
      month: 'long', day: 'numeric', year: 'numeric'
    }).toUpperCase();
  };

  const fetchLicenses = async () => {
    setLoading(true);
    const { data } = await supabase
      .from('site_content')
      .select('*')
      .eq('category', 'license')
      .order('sort_order', { ascending: true });
    
    if (data) {
      setLicenses(data);
      setLastUpdated(formatLastUpdated(data));
    }
    setLoading(false);
  };

  useEffect(() => {
    fetchLicenses();
  }, []);
  const TermCard: React.FC<{ number: string, title: string, children: React.ReactNode }> = ({ number, title, children }) => (
    <div id={number} className="mb-10 w-full border border-[var(--rule)] bg-[var(--surface)] relative z-10 scroll-mt-24">
      <div className="border-b border-[var(--rule)] p-6 md:p-8">
        <h3 className="text-2xl md:text-4xl font-medium tracking-[-0.03em] text-[var(--ink)] leading-tight">
          <span className="font-mono-tech text-[var(--accent)] mr-4">{number}</span>
          {title}
        </h3>
      </div>

      <div className="p-6 md:p-10 space-y-6 normal-case text-[var(--ink-secondary)] leading-relaxed text-sm md:text-base">
        {children}
      </div>
    </div>
  );

  return (
    <div className="relative z-10 text-[var(--ink)] font-sans min-h-screen bg-transparent overflow-x-hidden">
      <div className="max-w-[1440px] mx-auto px-5 sm:px-8 lg:px-12 py-14 sm:py-20 relative z-10">
        <header className="pb-10 border-b border-[var(--rule)] mb-12 text-left">
          <span className="font-mono-tech text-xs uppercase tracking-widest text-[var(--accent)] block mb-3">
            Subqi Studio · Commercial EULA
          </span>
          <h2 className="text-4xl sm:text-6xl font-medium tracking-[-0.035em] leading-[1.02] mb-5 text-[var(--ink)]">
            License <span className="italic font-serif-display font-normal text-[var(--accent)]">Agreement</span>
          </h2>
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 font-mono-tech text-xs text-[var(--ink-muted)] uppercase tracking-wider">
            <p>Clear Additive Terms for Creative Freedom</p>
            <p>Last Updated: {lastUpdated || 'MARCH 2, 2026'}</p>
          </div>
        </header>

        <main className="text-left">
          
          {loading ? (
            <div className="animate-pulse font-bold">LOADING_LICENSE_TERMS...</div>
          ) : (
            licenses.map((item, index) => (
              <InContextCardWrapper
                key={item.id}
                item={{ ...item, category: 'license', page_path: '/license', sort_order: index }}
                category="license"
                pagePath="/license"
                onRefresh={fetchLicenses}
              >
                <TermCard number={item.section_id || ''} title={item.title}>
                  <div 
                    className="editorial-cms prose max-w-none prose-p:leading-relaxed"
                    dangerouslySetInnerHTML={{ __html: item.content }} 
                  />
                </TermCard>
              </InContextCardWrapper>
            ))
          )}

          <InContextAddSectionButton category="license" pagePath="/license" onRefresh={fetchLicenses} />
        </main>

        <div className="h-40 md:h-60 bg-transparent" />
      </div>
    </div>
  );
};

export default License;