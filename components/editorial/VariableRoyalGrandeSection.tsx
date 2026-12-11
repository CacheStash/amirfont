import React, { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowUpRight, Pause, Play } from 'lucide-react';
import { FOUNDRY_FONT_SPECS, fetchDisplayBuffer } from '../../utils/displayMetricsLoader';
import { useElementScrollProgress } from '../../hooks/useScrollProgress';
import { SlotRollText } from './SlotRollText';

function getResponsiveRoyalText() {
  if (typeof window === 'undefined') return 'Royal Grande Type';
  if (window.innerWidth < 640) return 'Royal';
  if (window.innerWidth < 1280) return 'Royal Grande';
  return 'Royal Grande Type';
}

type DriveMode = 'scroll' | 'wave' | 'manual';

/**
 * Full-Bleed International Cobalt Blue (#0044ff) Section showcasing
 * Royal Grande Variable Font across its 2 real axes: wght (100..950) & slnt (0..8).
 */
export const VariableRoyalGrandeSection: React.FC = () => {
  const sectionRef = useRef<HTMLElement | null>(null);
  const scrollProgress = useElementScrollProgress(sectionRef, 0.35);

  const [text, setText] = useState<string>(getResponsiveRoyalText);
  const [userEdited, setUserEdited] = useState(false);
  const [mode, setMode] = useState<DriveMode>('scroll');
  const [wght, setWght] = useState(420);
  const [slnt, setSlnt] = useState(2.5);
  const [ready, setReady] = useState(false);
  const padRef = useRef<HTMLDivElement | null>(null);
  const draggingRef = useRef(false);

  useEffect(() => {
    let mounted = true;
    fetchDisplayBuffer(FOUNDRY_FONT_SPECS.royalGrandeVF).then(() => {
      if (mounted) setReady(true);
    });
    return () => {
      mounted = false;
    };
  }, []);

  useEffect(() => {
    if (userEdited) return;
    const onResize = () => setText(getResponsiveRoyalText());
    window.addEventListener('resize', onResize, { passive: true });
    return () => window.removeEventListener('resize', onResize);
  }, [userEdited]);

  useEffect(() => {
    if (mode !== 'scroll') return;
    const nextWght = Math.round(120 + scrollProgress * 820);
    const nextSlnt = Number((Math.sin(scrollProgress * Math.PI) * 7.8).toFixed(1));
    setWght(nextWght);
    setSlnt(nextSlnt);
  }, [mode, scrollProgress]);

  useEffect(() => {
    const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (mode !== 'wave' || prefersReduced) return;

    let rafId = 0;
    const start = performance.now();
    const tick = (now: number) => {
      const t = (now - start) * 0.0011;
      setWght(Math.round(525 + Math.sin(t) * 410));
      setSlnt(Number((4 + Math.cos(t * 0.78) * 3.9).toFixed(1)));
      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [mode]);

  const updateFromPad = (clientX: number, clientY: number) => {
    if (!padRef.current) return;
    const rect = padRef.current.getBoundingClientRect();
    const nx = Math.max(0, Math.min(1, (clientX - rect.left) / rect.width));
    const ny = Math.max(0, Math.min(1, 1 - (clientY - rect.top) / rect.height));
    setWght(Math.round(100 + nx * 850));
    setSlnt(Number((ny * 8).toFixed(1)));
  };

  const dotX = ((wght - 100) / 850) * 100;
  const dotY = (1 - slnt / 8) * 100;

  return (
    <section
      ref={sectionRef}
      id="variable"
      className="bg-[#0044ff] text-white border-b border-white/20 scroll-mt-16 relative overflow-hidden"
    >
      <div className="max-w-[1440px] mx-auto px-5 sm:px-8 lg:px-12 py-20 sm:py-28">
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 pb-10 border-b border-white/20">
          <div>
            <span className="font-mono-tech text-xs text-white/75 block mb-3 uppercase tracking-wider">
              Variable Type System · 2-Axis Continuous Interpolation
            </span>
            <h2 className="text-4xl sm:text-5xl lg:text-6xl font-medium tracking-[-0.035em] leading-[1.02] text-white">
              Royal Grande{' '}
              <span className="font-serif-display italic font-normal text-white/90">Variable</span>
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setMode((m) => (m === 'wave' ? 'scroll' : 'wave'))}
              className="group inline-flex items-center gap-2 h-10 px-4 border border-white/35 bg-white/10 hover:bg-white hover:text-[#0044ff] text-xs font-mono-tech transition-colors cursor-pointer"
            >
              {mode === 'wave' ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
              <SlotRollText text={mode === 'wave' ? 'Pause Wave' : 'Auto-Wave'} />
            </button>

            <Link
              to="/font/royal-grande"
              className="group inline-flex items-center gap-1.5 h-10 px-5 bg-white text-[#0044ff] text-xs font-mono-tech font-semibold uppercase tracking-wider hover:bg-white/90 transition-colors"
            >
              <SlotRollText text="Explore Royal Grande" />
              <ArrowUpRight className="w-3.5 h-3.5" />
            </Link>
          </div>
        </div>

        <div className="mt-10 grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch relative z-[20]">
          <div className="lg:col-span-8 border border-white/25 bg-[#0036cc] p-6 sm:p-10 flex flex-col justify-between min-h-[300px] sm:min-h-[370px]">
            <div className="flex flex-wrap items-center justify-between gap-2 font-mono-tech text-xs text-white/70">
              <span>wght: {wght}</span>
              <span>slnt: {slnt.toFixed(1)}°</span>
              <span>{ready ? 'RoyalGrande-Var Active' : 'Loading variable axis...'}</span>
            </div>

            <div className="my-8 overflow-hidden">
              <label htmlFor="vf-sample" className="sr-only">
                Edit Royal Grande Variable Font preview text
              </label>
              <input
                id="vf-sample"
                type="text"
                value={text}
                onChange={(e) => {
                  setUserEdited(true);
                  setText(e.target.value);
                }}
                style={{
                  fontFamily: `'${FOUNDRY_FONT_SPECS.royalGrandeVF.family}', 'Royal Grande Variable', 'Plus Jakarta Sans', sans-serif`,
                  fontVariationSettings: `'wght' ${wght}, 'slnt' ${slnt}`,
                  fontSize: 'clamp(3rem, 6.4vw, 6.2rem)',
                  opacity: ready ? 1 : 0.5,
                }}
                className="w-full bg-transparent text-white leading-[1.06] tracking-[-0.015em] focus:outline-none border-b border-transparent focus:border-white/50 pb-2 transition-opacity"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-5 pt-5 border-t border-white/20">
              <label className="flex flex-col gap-2 text-xs font-mono-tech text-white/85">
                <span className="flex justify-between">
                  <span>Weight (wght)</span>
                  <span>{wght}</span>
                </span>
                <input
                  type="range"
                  min={100}
                  max={950}
                  value={wght}
                  onChange={(e) => {
                    setMode('manual');
                    setWght(Number(e.target.value));
                  }}
                  className="accent-white cursor-pointer"
                />
              </label>

              <label className="flex flex-col gap-2 text-xs font-mono-tech text-white/85">
                <span className="flex justify-between">
                  <span>Slant (slnt)</span>
                  <span>{slnt.toFixed(1)}°</span>
                </span>
                <input
                  type="range"
                  min={0}
                  max={8}
                  step={0.1}
                  value={slnt}
                  onChange={(e) => {
                    setMode('manual');
                    setSlnt(Number(e.target.value));
                  }}
                  className="accent-white cursor-pointer"
                />
              </label>
            </div>
          </div>

          {/* 2D DESIGN SPACE PAD */}
          <div className="lg:col-span-4 border border-white/25 bg-[#0036cc] p-6 flex flex-col justify-between">
            <div className="flex items-center justify-between font-mono-tech text-xs text-white/75 mb-4">
              <span>2D Axis Pad</span>
              <span>Drag to tune</span>
            </div>

            <div
              ref={padRef}
              onPointerDown={(e) => {
                draggingRef.current = true;
                setMode('manual');
                updateFromPad(e.clientX, e.clientY);
              }}
              onPointerMove={(e) => {
                if (draggingRef.current) updateFromPad(e.clientX, e.clientY);
              }}
              onPointerUp={() => {
                draggingRef.current = false;
              }}
              onPointerLeave={() => {
                draggingRef.current = false;
              }}
              className="relative flex-1 min-h-[210px] border border-white/30 bg-[#002eb3] cursor-crosshair select-none touch-none"
              style={{
                backgroundImage:
                  'linear-gradient(to right, rgba(255,255,255,0.12) 1px, transparent 1px), linear-gradient(to bottom, rgba(255,255,255,0.12) 1px, transparent 1px)',
                backgroundSize: '25% 25%',
              }}
            >
              <div
                style={{ left: `${dotX}%`, top: `${dotY}%` }}
                className="absolute -translate-x-1/2 -translate-y-1/2 w-5 h-5 rounded-full bg-white border-2 border-[#0044ff] shadow-lg pointer-events-none"
              />
              <span className="absolute bottom-2 left-2 font-mono-tech text-[10px] text-white/60">100 · 0°</span>
              <span className="absolute top-2 right-2 font-mono-tech text-[10px] text-white/60">950 · 8°</span>
            </div>

            <p className="mt-4 text-xs text-white/80 leading-relaxed">
              One continuous variable file spanning thin editorial headlines to heavy display statements without discrete weight jumps.
            </p>
          </div>
        </div>
      </div>
    </section>
  );
};

export default VariableRoyalGrandeSection;
