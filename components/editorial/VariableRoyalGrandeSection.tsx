import React, { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowUpRight, Pause, Play } from 'lucide-react';
import { FOUNDRY_FONT_SPECS, fetchDisplayBuffer } from '../../utils/displayMetricsLoader';
import { loadProtectedFontFace } from '../../utils/secureFontLoader';
import { useElementScrollProgress } from '../../hooks/useScrollProgress';
import { getFontSlug } from '../../utils/fontCache';
import { SlotRollText } from './SlotRollText';

function getResponsiveRoyalText() {
  if (typeof window === 'undefined') return 'Royal Grande Type';
  if (window.innerWidth < 1280) return 'Royal Grande';
  return 'Royal Grande Type';
}

type DriveMode = 'scroll' | 'wave' | 'manual' | 'pointer';

interface VariableRoyalGrandeSectionProps {
  font?: any;
}

/**
 * Full-Bleed International Cobalt Blue (#0044ff) Section showcasing
 * Royal Grande Variable Font across its 2 real axes: wght (100..950) & slnt (0..8).
 * Exact 1:1 2D Axis Design Space pad with crosshairs, square handle, and 4 corner anchors.
 */
export const VariableRoyalGrandeSection: React.FC<VariableRoyalGrandeSectionProps> = ({ font }) => {
  const sectionRef = useRef<HTMLElement | null>(null);
  // In reduced-motion mode, hold a balanced hero composition (wght ~530, slnt ~7.8deg) instead of clamping to 940 / 0deg
  const scrollProgress = useElementScrollProgress(sectionRef, 0.35, 0.5);

  const [text, setText] = useState<string>(getResponsiveRoyalText);
  const [userEdited, setUserEdited] = useState(false);
  const [mode, setMode] = useState<DriveMode>('scroll');
  const [wght, setWght] = useState(420);
  const [slnt, setSlnt] = useState(2.5);
  const [ready, setReady] = useState(false);
  const padRef = useRef<HTMLDivElement | null>(null);
  const draggingRef = useRef(false);

  const targetHref = font ? `/font/${getFontSlug(font)}` : '/font/royal-grande';

  useEffect(() => {
    let mounted = true;
    const dbFiles: string[] = Array.isArray(font?.font_files) ? font.font_files : [];
    const vfFile =
      dbFiles.find((f) => /var/i.test(String(f)) && /\.ttf$/i.test(String(f))) ||
      dbFiles.find((f) => /\.ttf$/i.test(String(f)));

    if (vfFile) {
      const url = vfFile.startsWith('http') || vfFile.startsWith('/') ? vfFile : `/api/fonts/${vfFile}?v=rg_vf`;
      loadProtectedFontFace(FOUNDRY_FONT_SPECS.royalGrandeVF.family, url, {
        weight: '100 950',
        style: 'oblique -8deg 8deg',
      })
        .then(() => {
          if (mounted) setReady(true);
        })
        .catch(() => {
          fetchDisplayBuffer(FOUNDRY_FONT_SPECS.royalGrandeVF).then(() => {
            if (mounted) setReady(true);
          });
        });
    } else {
      fetchDisplayBuffer(FOUNDRY_FONT_SPECS.royalGrandeVF).then(() => {
        if (mounted) setReady(true);
      });
    }
    return () => {
      mounted = false;
    };
  }, [font?.id, font?.font_files]);

  useEffect(() => {
    if (userEdited) return;
    const onResize = () => setText(getResponsiveRoyalText());
    window.addEventListener('resize', onResize, { passive: true });
    return () => window.removeEventListener('resize', onResize);
  }, [userEdited]);

  // Scroll-Driven Mode: smoothly interpolates both wght & slnt as user scrolls through section
  useEffect(() => {
    if (mode !== 'scroll') return;
    const nextWght = Math.round(120 + scrollProgress * 820);
    const nextSlnt = Number((Math.sin(scrollProgress * Math.PI) * 7.8).toFixed(1));
    setWght(nextWght);
    setSlnt(nextSlnt);
  }, [mode, scrollProgress]);

  // Optional continuous Lissajous wave mode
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
      <div className="w-full max-w-[1680px] mx-auto px-5 sm:px-8 lg:px-12 py-20 sm:py-28">
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 pb-10 border-b border-white/20">
          <div>
            <span className="font-mono-tech text-xs text-white/75 block mb-3 uppercase tracking-wider">
              04 / VARIABLE TYPE SYSTEM
            </span>
            <h2 className="text-4xl sm:text-5xl lg:text-6xl font-medium tracking-[-0.035em] leading-[1.02] text-white">
              Royal Grande{' '}
              <span className="font-serif-display italic font-normal text-white/90">Variable</span>
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setMode((m) => (m === 'scroll' ? 'wave' : m==='wave' ? 'pointer':'scroll'))}
              className="group inline-flex items-center gap-2 h-10 px-4 border border-white/35 bg-white/10 hover:bg-white hover:text-[#0044ff] text-xs font-mono-tech transition-colors cursor-pointer"
            >
              {mode === 'wave' ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
              <SlotRollText
                text={
                  mode === 'scroll'
                    ? 'Mode: Scroll'
                    : mode === 'wave'
                      ? 'Mode: Auto-Wave'
                      : mode==='pointer' ? 'Mode: Pointer' : 'Resume Scroll'
                }
              />
            </button>

            <Link
              to={targetHref}
              className="group inline-flex items-center gap-1.5 h-10 px-4 bg-white text-[#0044ff] text-xs font-mono-tech font-medium hover:bg-white/90 transition-colors"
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
                  title={mode==='pointer'?'Move horizontally for weight and vertically for slant':undefined}
                  onPointerMove={e=>{
                    if(mode!=='pointer'||e.pointerType!=='mouse'||window.matchMedia('(prefers-reduced-motion: reduce)').matches)return;
                    const box=e.currentTarget.getBoundingClientRect();
                    setWght(Math.round(100+850*Math.max(0,Math.min(1,(e.clientX-box.left)/box.width))));
                    setSlnt(+((1-Math.max(0,Math.min(1,(e.clientY-box.top)/box.height)))*8).toFixed(1));
                  }}
                type="text"
                value={text}
                onChange={(e) => {
                  setUserEdited(true);
                  setText(e.target.value);
                }}
                style={{
                  fontFamily: `'${FOUNDRY_FONT_SPECS.royalGrandeVF.family}', 'Plus Jakarta Sans', sans-serif`,
                  fontVariationSettings: `'wght' ${wght}, 'slnt' ${slnt}`,
                  fontSize: 'clamp(3.25rem, 6.8vw, 6.6rem)',
                  opacity: ready ? 1 : 0.4,
                }}
                className="w-full bg-transparent text-white leading-[1.06] tracking-[-0.015em] focus:outline-none border-b border-transparent focus:border-white/50 pb-2 transition-opacity"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-5 pt-5 border-t border-white/20">
              <label className="flex flex-col gap-2 text-xs font-mono-tech text-white/85">
                <div className="flex justify-between">
                  <span>WEIGHT (wght)</span>
                  <span>{wght} / 950</span>
                </div>
                <input
                  type="range"
                  min={100}
                  max={950}
                  value={wght}
                  onChange={(e) => {
                    setMode('manual');
                    setWght(Number(e.target.value));
                  }}
                  className="w-full accent-white cursor-pointer"
                />
              </label>

              <label className="flex flex-col gap-2 text-xs font-mono-tech text-white/85">
                <div className="flex justify-between">
                  <span>SLANT (slnt)</span>
                  <span>{slnt.toFixed(1)}° / 8.0°</span>
                </div>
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
                  className="w-full accent-white cursor-pointer"
                />
              </label>
            </div>
          </div>

          <div className="lg:col-span-4 border border-white/25 bg-[#0031ba] p-5 flex flex-col justify-between">
            <div className="flex items-center justify-between font-mono-tech text-xs text-white/75 mb-3">
              <span>2D AXIS DESIGN SPACE</span>
              <span>DRAG / TOUCH</span>
            </div>

            <div
              ref={padRef}
              onPointerDown={(e) => {
                e.currentTarget.setPointerCapture(e.pointerId);
                draggingRef.current = true;
                setMode('manual');
                updateFromPad(e.clientX, e.clientY);
              }}
              onPointerMove={(e) => {
                if (!draggingRef.current) return;
                updateFromPad(e.clientX, e.clientY);
              }}
              onPointerUp={() => {
                draggingRef.current = false;
              }}
              onPointerCancel={() => {
                draggingRef.current = false;
              }}
              className="relative flex-1 min-h-[210px] border border-white/30 bg-[#002eb3]/70 cursor-crosshair touch-none select-none overflow-hidden"
            >
              <div
                className="absolute inset-0 opacity-25 pointer-events-none"
                style={{
                  backgroundImage:
                    'linear-gradient(to right, #ffffff 1px, transparent 1px), linear-gradient(to bottom, #ffffff 1px, transparent 1px)',
                  backgroundSize: '25% 25%',
                }}
              />
              <div
                className="absolute top-0 bottom-0 w-px bg-white/45 pointer-events-none"
                style={{ left: `${dotX}%` }}
              />
              <div
                className="absolute left-0 right-0 h-px bg-white/45 pointer-events-none"
                style={{ top: `${dotY}%` }}
              />
              <div
                className="absolute w-5 h-5 -translate-x-1/2 -translate-y-1/2 bg-white border-2 border-[#0044ff] shadow-md pointer-events-none"
                style={{ left: `${dotX}%`, top: `${dotY}%` }}
              />

              <span className="absolute top-2 left-2.5 font-mono-tech text-[10px] text-white/65 pointer-events-none">
                THIN SLANTED
              </span>
              <span className="absolute top-2 right-2.5 font-mono-tech text-[10px] text-white/65 pointer-events-none">
                BLACK SLANTED
              </span>
              <span className="absolute bottom-2 left-2.5 font-mono-tech text-[10px] text-white/65 pointer-events-none">
                THIN UPRIGHT
              </span>
              <span className="absolute bottom-2 right-2.5 font-mono-tech text-[10px] text-white/65 pointer-events-none">
                BLACK UPRIGHT
              </span>
            </div>

            <p className="mt-3 font-mono-tech text-[11px] text-white/75">
              Scroll to adjust axes · or drag pad directly
            </p>
          </div>
        </div>
      </div>
    </section>
  );
};

export default VariableRoyalGrandeSection;
