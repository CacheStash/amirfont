import { useOperation } from '../lib/useOperation';
import React, { useState, useEffect } from 'react';
import { Plus, Send, ArrowRight } from 'lucide-react';
import { Link } from 'react-router-dom';
import { supabase } from '../lib/supabase';
import { InContextCardWrapper, InContextAddSectionButton } from '../components/admin/InContextCardWrapper';
import { ScrollReveal } from '../components/editorial/ScrollReveal';

interface ContentItem {
  id?: string;
  title: string;
  content: string;
  section_id: string;
  category: string;
  sort_order: number;
  type?: string;
}

// Shared Bullet Style
const PlusBullet = () => (
  <Plus size={14} className="shrink-0 mt-[0.4em] text-[var(--ink)]" strokeWidth={3} />
);

// Shared Box Style
const BrutalBox: React.FC<{ children: React.ReactNode, className?: string }> = ({ children, className = "" }) => (
  <div className={`border border-[var(--rule)] p-8 md:p-10 bg-[var(--surface-opaque)] backdrop-blur-sm ${className}`}>
    {children}
  </div>
);

const ContactCard: React.FC<{ 
  number: string, 
  title: string, 
  category: string, 
  children: React.ReactNode 
}> = ({ number, title, category, children }) => (
  <div className="mb-12 w-full border border-[var(--rule)] bg-[var(--surface-opaque)] backdrop-blur-sm relative z-10">
    {/* Title Section */}
    <div className="border-b border-[var(--rule)] p-6 md:p-10 bg-[var(--surface-opaque)] backdrop-blur-sm">
      <span className="text-[10px] font-semibold tracking-[0.3em] text-[var(--accent)] block mb-4 uppercase">
        {category}
      </span>
      <h3 className="text-3xl md:text-6xl font-normal tracking-tighter uppercase leading-none">
        <span className="opacity-20 mr-4 md:mr-8">{number}</span>
        {title}
      </h3>
    </div>

    {/* Content Section */}
    <div className="p-6 md:p-14 space-y-10 normal-case text-[var(--ink-secondary)] leading-relaxed">
      {children}
    </div>
  </div>
);

const Contact: React.FC = () => {
  const [subject, setSubject] = useState("");
  const [email, setEmail] = useState("");
  const [message, setMessage] = useState("");
  const [contactItems, setContactItems] = useState<ContentItem[]>([]);

  const content = useOperation();
  const [contentError, setContentError] = useState(false);
  type FormState = { status: 'idle' | 'submitting' } | { status: 'success' | 'error'; message: string };
  const [form, setForm] = useState<FormState>({ status: 'idle' });
  const submit = useOperation();
  const fetchContactContent = async () => {
    const op = content.start(true);
    if (!op) return;
    try {
      const { data, error } = await op.wait(supabase
        .from('site_content')
        .select('*')
        .eq('category', 'contact')
        .order('sort_order', { ascending: true }).abortSignal(op.signal));
      if (!op.current()) return;
      if (error) throw error;
      setContentError(false);
      if (data && data.length > 0) {
        setContactItems(data);
      }
    } catch (err) {
      if (!op.current()) return;
      setContentError(true);
      console.error('Failed to load contact site content:', err);
    } finally { op.finish(); }
  };

  useEffect(() => {
    fetchContactContent();
  }, []);

  const getItem = (secId: string, fallbackTitle: string, fallbackContent: string) => {
    const found = contactItems.find(i => i.section_id === secId || i.section_id === secId.replace('CT', ''));
    if (found) {
      return {
        id: found.id,
        title: found.title || fallbackTitle,
        content: found.content || fallbackContent,
        section_id: found.section_id || secId,
        page_path: '/contact', category: 'contact',
        sort_order: found.sort_order ?? 0,
        type: found.type || 'page'
      };
    }
    return {
      title: fallbackTitle,
      content: fallbackContent,
      section_id: secId,
      page_path: '/contact', category: 'contact',
      sort_order: parseInt(secId.replace('CT', '')) - 1 || 0,
      type: 'page'
    };
  };

  const handleSendMessage = (e: React.FormEvent) => {
    e.preventDefault();

    // Validasi Format Email
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    
    if (!emailRegex.test(email) || !subject || !message.trim()) {
      setForm({ status: 'error', message: 'Enter a valid email, select a subject and write your message.' });
      return;
    }

    const mailtoUrl = `mailto:subqistudio@gmail.com?subject=${encodeURIComponent(`[SUBQI STUDIO INQUIRY] ${subject}`)}&body=${encodeURIComponent(`FROM: ${email}\n\nMESSAGE:\n${message}`)}`;

    const op = submit.start();
    if (!op) return;
    setForm({ status: 'submitting' });
    try {
      window.location.href = mailtoUrl;
      const timer = window.setTimeout(() => {
        if (!op.current()) return;
        setForm({ status: 'success', message: 'Finish sending in your email app. If it did not open, email subqistudio@gmail.com.' });
        op.finish();
      }, 800);
      op.signal.addEventListener('abort', () => window.clearTimeout(timer), { once: true });
    } catch (error) {
      console.warn('Email app unavailable', error);
      setForm({ status: 'error', message: 'Email us directly at subqistudio@gmail.com.' });
      op.finish();
    }
  };

 

  return (
    <div className="relative z-10 text-[var(--ink)] font-sans selection:bg-black selection:text-white min-h-screen bg-transparent overflow-x-clip uppercase">
      
      {/* VIBRANT BACKGROUND ORBS - Fixed Back-Layering & Pointer-Events */}

      <div className="w-full max-w-[1680px] mx-auto px-5 sm:px-8 lg:px-12 py-14 sm:py-20 relative z-10">
        {contentError && <button onClick={fetchContactContent}>Contact details unavailable. Retry</button>}
        {/* HEADER SECTION */}
        <header className="pb-10 border-b border-[var(--rule)] mb-12 bg-transparent text-left">
          <span className="font-mono-tech text-xs uppercase tracking-widest text-[var(--accent)] block mb-3">
            Subqi Studio · Direct Support
          </span>
          <h2 className="text-4xl sm:text-6xl font-medium tracking-[-0.035em] leading-[1.02] mb-5 text-[var(--ink)] normal-case">
            Let&apos;s Keep <span className="font-serif-display italic font-normal text-[var(--accent)]">It Human.</span>
          </h2>
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 font-mono-tech text-xs text-[var(--ink-muted)] uppercase tracking-wider">
            <p>No bots. No corporate jargon. Just us.</p>
            <p>Last Updated: February 21, 2026</p>
          </div>
        </header>

        {/* CONTENT MAIN */}
        <main className="w-full text-left">
          
          {/* SECTION 00: DIRECT DISPATCH */}
          {(() => {
            const c0 = getItem('CT01', 'Prefer Direct Mail?', '<div class="space-y-6"><p class="text-xl md:text-2xl italic font-normal text-[var(--ink)]">To bypass domain spam filters and keep communication simple, all studio correspondence is managed directly via official Gmail.</p><p class="text-lg md:text-xl text-[var(--ink-secondary)] normal-case">If you prefer not using the form below, feel free to shoot an email straight to my inbox:</p><div class="pt-2"><a href="mailto:subqistudio@gmail.com" class="inline-flex items-center gap-4 bg-[var(--ink)] text-[var(--canvas)] px-8 py-5 text-sm md:text-base font-semibold tracking-widest uppercase hover:bg-[var(--accent)] border border-[var(--rule)] transition-all"><span class="flex items-center gap-3">SUBQISTUDIO@GMAIL.COM</span></a></div></div>');
            return (
              <InContextCardWrapper item={c0} category="contact" pagePath="/contact" onRefresh={fetchContactContent}>
                <ScrollReveal>
                <div className="mb-12 w-full border border-[var(--accent)] bg-[var(--accent)] !text-[var(--on-accent)] relative z-10 shadow-xl">
                  {/* Title Section */}
                  <div className="border-b border-white/20 p-6 md:p-10 bg-transparent">
                    <span className="font-mono-tech text-[10px] font-medium tracking-[0.25em] text-white/80 block mb-3 uppercase">
                      Direct Dispatch Protocol
                    </span>
                    <h3 className="text-3xl md:text-5xl font-medium tracking-[-0.03em] leading-none text-white">
                      <span className="font-mono-tech text-white/50 mr-4 md:mr-6">00</span>
                      {c0.title}
                    </h3>
                  </div>

                  {/* Content Section */}
                  <div className="p-6 md:p-12 space-y-6 normal-case text-white/90 leading-relaxed">
                    <div className="flex gap-5 items-start">
                      <div className="space-y-5 w-full [&_p]:!text-white/90 [&_a]:!bg-[var(--surface)] [&_a]:!text-[var(--accent)] [&_a]:!border-white [&_a]:hover:!bg-[var(--surface-opaque)]" dangerouslySetInnerHTML={{ __html: c0.content }} />
                    </div>
                  </div>
                </div>
                </ScrollReveal>
              </InContextCardWrapper>
            );
          })()}

          {/* SECTION 01: PERSONAL CONNECTION */}
          <ContactCard 
            number="01" 
            category="Communication Philosophy" 
            title="Personal Connection"
          >
            <div className="flex gap-6 items-start">
              <PlusBullet />
              <div className="space-y-6">
                <p className="text-xl md:text-2xl italic font-normal text-[var(--ink)]">
                  Since Subqi Studio is a one-man operation, you won't get a templated response from a support department.
                </p>
                <p className="text-lg md:text-xl text-[var(--ink-secondary)] normal-case">
                  When you reach out, you’re talking directly to me. Whether you have a technical glitch, a licensing question, or just want to share what you’re building, I’m listening.
                </p>
              </div>
            </div>
          </ContactCard>

          {/* SECTION 02: THE FORM */}
          <ContactCard 
            number="02" 
            category="Inquiry Portal" 
            title="How Can I Help?"
          >
            <form className="space-y-12" onSubmit={handleSendMessage}>
              {/* Input Email */}
              <div className="border-b border-[var(--rule)] pb-6">
                <label className="block text-[10px] font-semibold tracking-[0.2em] mb-4 text-[var(--ink)]/40 uppercase">Your Email Address</label>
                <input 
                  type="email" 
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="NAME@YOURDOMAIN.COM"
                  className="w-full bg-transparent border-none outline-none text-2xl md:text-4xl font-normal tracking-tighter p-0 placeholder:text-gray-200 uppercase"
                />
              </div>

              {/* Dropdown Subject */}
              <div className="border-b border-[var(--rule)] pb-6">
                <label className="block text-[10px] font-semibold tracking-[0.2em] mb-4 text-[var(--ink)]/40 uppercase">Subject of Inquiry</label>
                <select 
                  value={subject}
                  onChange={(e) => setSubject(e.target.value)}
                  className="w-full bg-transparent border-none outline-none text-xl md:text-3xl font-normal tracking-tighter p-0 appearance-none cursor-pointer uppercase"
                >
                  <option value="" disabled>Select an option...</option>
                  <option value="bargain">Custom Deal / Price Negotiation: Propose a budget for custom coupons.</option>
                  <option value="support">Font Support: Technical issues or glyph help.</option>
                  <option value="upgrade">License Upgrades: Expanding your scale.</option>
                  <option value="custom">Custom Projects: Unique brand collaborations.</option>
                  <option value="hello">Say Hello: Friendly greeting.</option>
                </select>
                <div className="mt-4 min-h-[1.5em]">
                   <p className="text-xs normal-case italic text-[var(--accent)] font-bold">
                    {subject === "bargain" && "Got a specific project budget? Let’s negotiate and create a custom coupon for you."}
                    {subject === "support" && "Having trouble with installation? Let’s fix it together."}
                    {subject === "upgrade" && "Need more seats or views for your team? I’ve got you covered."}
                    {subject === "custom" && "Want a unique voice for your brand? Let’s discuss a collaboration."}
                    {subject === "hello" && "Honestly, a friendly 'Hi' is often the best part of my day."}
                   </p>
                </div>
              </div>

              {/* Message Area */}
              <div className="pb-6">
                <label className="block text-[10px] font-semibold tracking-[0.2em] mb-4 text-[var(--ink)]/40 uppercase">Your Message</label>
                <textarea 
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  placeholder="TELL ME EVERYTHING..."
                  className="w-full min-h-[200px] bg-transparent border-none outline-none text-lg md:text-xl font-normal tracking-tight p-0 placeholder:text-gray-200 resize-none normal-case leading-relaxed"
                />
              </div>

              {'message' in form && <p role={form.status === 'error' ? 'alert' : 'status'}>{form.message}</p>}
              {/* Submit Button */}
              <button 
                disabled={form.status === 'submitting'}
                type="submit"
                className="group w-full md:w-fit px-12 py-8 bg-[var(--ink)] text-[var(--canvas)] hover:bg-[var(--accent)] transition-colors duration-500 flex items-center justify-center gap-8 border border-[var(--rule)]"
              >
                <span className="text-2xl md:text-4xl font-normal tracking-tighter uppercase">{form.status === 'submitting' ? 'Opening email…' : 'Send Message'}</span>
                <Send size={32} className="group-hover:translate-x-2 group-hover:-translate-y-2 transition-transform duration-500" strokeWidth={1.5} />
              </button>
            </form>
          </ContactCard>

          {/* SECTION 03: QUICK RESOURCES */}
          {(() => {
            const c2 = getItem('CT02', 'Quick Resources', '<p class="text-lg md:text-xl text-[var(--ink-secondary)] normal-case mb-4">Before sending a message, you might find an instant answer in our dedicated documentation pages.</p><div class="grid grid-cols-1 md:grid-cols-2 gap-4"><a href="/faq" class="p-8 border border-[var(--rule)] flex items-center justify-between hover:bg-[var(--accent)] hover:text-white transition-all font-bold text-xl tracking-tighter"><span>LICENSE FAQ</span><span>&rarr;</span></a><div class="border border-[var(--rule)] bg-[var(--surface)] p-8 flex items-center"><p class="text-xs normal-case italic opacity-60">Typical response time: Within 24-48 hours.</p></div></div>');
            return (
              <InContextCardWrapper item={c2} category="contact" pagePath="/contact" onRefresh={fetchContactContent}>
                <ContactCard 
                  number="03" 
                  category="Fast Support" 
                  title={c2.title}
                >
                  <div className="space-y-8" dangerouslySetInnerHTML={{ __html: c2.content }} />
                </ContactCard>
              </InContextCardWrapper>
            );
          })()}

          <InContextAddSectionButton category="contact" pagePath="/contact" onRefresh={fetchContactContent} />

        </main>

        {/* Footer Spacer */}
        <div className="h-40 md:h-60 bg-transparent" />
      </div>
    </div>
  );
};

export default Contact;
