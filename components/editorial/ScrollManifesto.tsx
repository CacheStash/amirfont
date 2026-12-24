import React, { useEffect, useRef, useState } from 'react';
import GlyphStudy from './GlyphStudy';

const MANIFESTO_WORDS = [
  'Crafted',
  'for',
  'clarity.',
  'Engineered',
  'for',
  'scale.',
  'Every',
  'display,',
  'layered,',
  'and',
  'variable',
  'typeface',
  'from',
  'Subqi',
  'Studio',
  'is',
  'built',
  'with',
  'precision',
  'to',
  'outlast',
  'trends.',
];

const ACCENT_WORDS = new Set(['clarity.', 'scale.', 'layered,', 'variable', 'Subqi', 'Studio', 'precision']);

/**
 * Scroll-scrubbed kinetic typography band tailored to Subqi Studio font products.
 */
export const ScrollManifesto: React.FC = () => {
  const sectionRef = useRef<HTMLElement | null>(null);
  const [progress, setProgress] = useState(0.25);

  useEffect(() => {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    let rafId = 0;

    const compute = () => {
      if (mq.matches) {
        setProgress(1);
        return;
      }
      if (!sectionRef.current) return;
      const rect = sectionRef.current.getBoundingClientRect();
      const vh = window.innerHeight || 800;
      const start = vh * 0.88;
      const end = vh * 0.18;
      const raw = (start - rect.top) / (start - end + rect.height * 0.35);
      setProgress(Math.max(0.08, Math.min(1, raw)));
    };

    const onScroll = () => {
      if (mq.matches) return;
      cancelAnimationFrame(rafId);
      rafId = requestAnimationFrame(compute);
    };

    const onMotionChange = () => {
      cancelAnimationFrame(rafId);
      compute();
    };

    compute();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll, { passive: true });
    if (typeof mq.addEventListener === 'function') {
      mq.addEventListener('change', onMotionChange);
    }
    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
      if (typeof mq.removeEventListener === 'function') {
        mq.removeEventListener('change', onMotionChange);
      }
    };
  }, []);

  return (
    <section
      ref={sectionRef}
      className="bg-[#0d0d0c] text-[#f2f0ea] border-b border-[#262522] relative overflow-hidden"
    >
      <div className="w-full max-w-[1680px] mx-auto px-5 sm:px-8 lg:px-12 py-24 sm:py-32 lg:py-36 relative">
        <div className="flex flex-wrap items-center justify-between gap-4 pb-10 mb-10 border-b border-[#262522] font-mono-tech text-xs text-[#8a877e]">
          <span>SUBQI STUDIO · FOUNDRY STANDARD</span>
          <span className="text-[#4d88ff]">
            {Math.round(progress * 100)}%
          </span>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_minmax(280px,420px)] xl:grid-cols-[minmax(0,1fr)_minmax(340px,480px)] items-center gap-10 lg:gap-12">
          <p className="text-[2rem] sm:text-5xl lg:text-[4.25rem] font-medium tracking-[-0.035em] leading-[1.1] max-w-[24ch] flex flex-wrap gap-x-[0.26em] gap-y-[0.08em]">
            {MANIFESTO_WORDS.map((word, idx) => {
              const threshold = idx / MANIFESTO_WORDS.length;
              const lit = progress >= threshold;
              const isAccent = ACCENT_WORDS.has(word);
              return (
                <span
                  key={`${word}-${idx}`}
                  className={`transition-all duration-300 ${
                    lit
                      ? isAccent
                        ? 'text-[#4d88ff] font-serif-display italic font-normal'
                        : 'text-[#f2f0ea]'
                      : 'text-[#2c2b28]'
                  }`}
                >
                  {word}
                </span>
              );
            })}
          </p>

          <div className="w-full flex items-center justify-center lg:justify-end">
            <GlyphStudy className="w-full max-w-[460px] h-[260px] sm:h-[320px] lg:h-[380px] text-[#4d88ff]" />
          </div>
        </div>

        <div className="mt-14 pt-8 border-t border-[#262522] grid grid-cols-1 sm:grid-cols-3 gap-6 text-sm">
          <div>
            <span className="font-mono-tech text-xs text-[#7d7a72] block">OPENTYPE SYSTEMS</span>
            <p className="mt-1.5 text-[#d8d5cc]">Full stylistic alternates, ligatures, multilingual glyphs, and clean curves.</p>
          </div>
          <div>
            <span className="font-mono-tech text-xs text-[#7d7a72] block">DIRECT LICENSING</span>
            <p className="mt-1.5 text-[#d8d5cc]">Transparent single-screen commercial tiers from solo studios to global brands.</p>
          </div>
          <div>
            <span className="font-mono-tech text-xs text-[#7d7a72] block">STUDIO ECOSYSTEM</span>
            <p className="mt-1.5 text-[#d8d5cc]">Every paid license unlocks VIP access to Subqi FontCanvas Studio &amp; instant updates.</p>
          </div>
        </div>
      </div>
    </section>
  );
};

export default ScrollManifesto;
