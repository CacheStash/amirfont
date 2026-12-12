import React, { useState } from 'react';
import { Mail, Copy, Check, MessageSquare, ShieldCheck, FileText, Sparkles, ExternalLink, LifeBuoy } from 'lucide-react';

const Support: React.FC = () => {
  const [copiedEmail, setCopiedEmail] = useState(false);
  const supportEmail = 'subqistudio@gmail.com';

  const handleCopyEmail = () => {
    navigator.clipboard.writeText(supportEmail);
    setCopiedEmail(true);
    setTimeout(() => setCopiedEmail(false), 2500);
  };

  return (
    <div className="space-y-8 pb-16">
      {/* HEADER */}
      <div className="border-b border-[var(--rule)] pb-6">
        <h2 className="text-3xl md:text-5xl font-semibold italic uppercase tracking-tighter">Support & Direct Desk</h2>
        <p className="text-xs font-semibold tracking-widest text-[var(--ink-muted)] uppercase mt-2 flex items-center gap-2">
          <LifeBuoy size={14} className="text-[var(--accent)]" /> Studio Assistance, Licensing & Account Help
        </p>
      </div>

      {/* MAIN BRUTALIST SUPPORT HERO CARD */}
      <div className="border border-[var(--rule)] p-8 sm:p-12 text-center bg-[var(--surface)] space-y-6">
        <div className="space-y-2">
          <span className="text-[10px] font-semibold tracking-[0.25em] uppercase bg-[var(--accent-tint)] text-[var(--accent)] px-3 py-1 inline-block border border-[var(--rule)]">
            Independent Type Studio Desk
          </span>
          <h3 className="text-2xl sm:text-4xl font-semibold uppercase tracking-tight">
            How Can We Help You?
          </h3>
          <p className="text-xs sm:text-sm text-[var(--ink-muted)] font-medium max-w-xl mx-auto leading-relaxed">
            Need help with your font download files, license upgrades, custom corporate tiers, or your affiliate creator commission account? Contact our studio directly.
          </p>
        </div>

        {/* EMAIL ACTION BOX */}
        <div className="max-w-md mx-auto p-4 border border-[var(--rule)] bg-[var(--surface-subtle)] space-y-3">
          <div className="flex items-center justify-between gap-2 border border-[var(--rule)] bg-[var(--surface)] p-2">
            <div className="flex items-center gap-2 px-2 overflow-hidden">
              <Mail size={16} className="text-[var(--accent)] shrink-0" />
              <span className="font-mono text-xs sm:text-sm font-semibold text-[var(--ink)] truncate">
                {supportEmail}
              </span>
            </div>
            <button
              onClick={handleCopyEmail}
              className="bg-[var(--ink)] text-[var(--canvas)] hover:bg-[var(--accent)] hover:text-[var(--ink)] transition-all py-1.5 px-3.5 text-[10px] font-semibold uppercase tracking-wider flex items-center gap-1.5 shrink-0 border border-[var(--rule)] cursor-pointer"
            >
              {copiedEmail ? <Check size={13} className="text-green-400" /> : <Copy size={13} />}
              {copiedEmail ? 'COPIED' : 'COPY'}
            </button>
          </div>

          <a
            href={`mailto:${supportEmail}?subject=${encodeURIComponent('[Subqi Studio Support Request]')}`}
            className="w-full py-3 px-4 text-xs font-semibold uppercase tracking-widest flex items-center justify-center gap-2 bg-[var(--accent)] !text-[var(--on-accent)] border border-[var(--rule)] hover:bg-[var(--accent)] hover:text-white transition-all cursor-pointer"
          >
            <MessageSquare size={14} /> Send Us an Email
          </a>
        </div>

        {/* HONEST, CASUAL INDEPENDENT FOUNDRY DISCLAIMER */}
        <div className="max-w-xl mx-auto p-4 border border-[var(--rule)] bg-[var(--accent-tint)] text-left text-xs text-[var(--ink)] leading-relaxed space-y-1.5">
          <div className="flex items-center gap-1.5 font-semibold uppercase text-[10px] tracking-wider text-[var(--ink)]">
            <Sparkles size={13} className="text-[var(--accent)]" /> Studio Note
          </div>
          <p className="font-medium text-[11px] sm:text-xs">
            Subqi is an independent type design studio. Every inquiry is personally reviewed and replied to by the actual designer behind the fonts—no automated bot responses. While response times might not be instantaneous (typically within 24 to 48 hours), you are guaranteed direct, honest communication and solutions. Thanks for supporting independent type!
          </p>
        </div>
      </div>

      {/* QUICK ASSISTANCE CARDS */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="p-6 border border-[var(--rule)] bg-[var(--surface)] space-y-2">
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider">
            <ShieldCheck size={16} className="text-[var(--accent)]" />
            <span>Commercial Rights</span>
          </div>
          <p className="text-xs text-[var(--ink-muted)] leading-relaxed font-medium">
            Need an enterprise tier, mobile application packaging, or custom broadcast licensing? Let us know your project scope for custom quotes.
          </p>
        </div>

        <div className="p-6 border border-[var(--rule)] bg-[var(--surface)] space-y-2">
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider">
            <FileText size={16} className="text-[var(--accent)]" />
            <span>Orders & Downloads</span>
          </div>
          <p className="text-xs text-[var(--ink-muted)] leading-relaxed font-medium">
            Need file re-delivery (OTF, TTF, WOFF2) or updated transaction receipts? Access them anytime in your <strong>My Library</strong> or email us.
          </p>
        </div>

        <div className="p-6 border border-[var(--rule)] bg-[var(--surface)] space-y-2">
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider">
            <ExternalLink size={16} className="text-[var(--accent)]" />
            <span>Affiliate Hub</span>
          </div>
          <p className="text-xs text-[var(--ink-muted)] leading-relaxed font-medium">
            Inquiries regarding payout schedules, attribution logs, or custom coupon codes can be answered directly via email assistance.
          </p>
        </div>
      </div>
    </div>
  );
};

export default Support;
