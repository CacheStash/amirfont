import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Layers, Eye, EyeOff, Pause, Play } from 'lucide-react';
import {
  appendMetricProjectionParam,
  loadProtectedFontFace,
  loadProtectedOpenType,
  projectDisplayText,
} from '../../utils/secureFontLoader';
import { useElementScrollProgress } from '../../hooks/useScrollProgress';
import { useTheme } from '../../context/ThemeContext';
import {
  isFontLayered,
  isFontVariable,
  resolveDefaultLayerStack,
} from '../../utils/layerColorTheme';

function getResponsiveTitle(fontName: string): string {
  const clean = String(fontName || 'Specimen').trim();
  if (typeof window === 'undefined') return clean;
  if (window.innerWidth < 640) {
    const words = clean.split(/\s+/);
    if (words.length > 1) return words[words.length - 1].length >= 5 ? words[words.length - 1] : words[0];
  }
  return clean;
}

/* ==========================================================================
   1. SMART-AWARE VARIABLE FONT SHOWCASE (For any Variable Font in FontDetail)
   ========================================================================== */
const FontDetailVariableCard: React.FC<{ font: any }> = ({ font }) => {
  const sectionRef = useRef<HTMLDivElement | null>(null);
  const padRef = useRef<HTMLDivElement | null>(null);
  const draggingRef = useRef(false);
  const scrollProgress = useElementScrollProgress(sectionRef, 0.3);

  const [text, setText] = useState<string>(() => getResponsiveTitle(font.name));
  const [userEdited, setUserEdited] = useState(false);
  const [mode, setMode] = useState<'scroll' | 'wave' | 'manual'>('scroll');
  const [ready, setReady] = useState(false);

  const [axes, setAxes] = useState<Array<{ tag: string; name: string; min: number; max: number; def: number }>>([
    { tag: 'wght', name: 'Weight', min: 100, max: 900, def: 400 },
    { tag: 'slnt', name: 'Slant', min: 0, max: 8, def: 0 },
  ]);
  const [axisA, setAxisA] = useState(420);
  const [axisB, setAxisB] = useState(0);

  const familyName = `fd-var-${font.id}`;
  const files: string[] = Array.isArray(font?.font_files) ? font.font_files : [];
  const vfFile = useMemo(
    () =>
      files.find((f) => /(\bvar\b|\bvariable\b|\bvf\b|-var\b|_var\b)/i.test(String(f))) ||
      files.find((f) => /\.ttf$/i.test(String(f))) ||
      files[0],
    [files]
  );

  useEffect(() => {
    setUserEdited(false);
    setText(getResponsiveTitle(font.name));
  }, [font?.id, font?.name]);

  useEffect(() => {
    if (userEdited) return;
    const onResize = () => setText(getResponsiveTitle(font.name));
    window.addEventListener('resize', onResize, { passive: true });
    return () => window.removeEventListener('resize', onResize);
  }, [userEdited, font?.name]);

  useEffect(() => {
    if (!vfFile) return;
    let mounted = true;
    const url = vfFile.startsWith('http') || vfFile.startsWith('/') ? vfFile : `/api/fonts/${vfFile}?v=fd_vf`;

    loadProtectedFontFace(familyName, url, { weight: '100 950', style: 'oblique -12deg 12deg' })
      .then(() => {
        if (mounted) setReady(true);
      })
      .catch(() => {});

    loadProtectedOpenType(url)
      .then((otFont: any) => {
        if (!mounted || !otFont?.tables?.fvar?.axes?.length) return;
        const parsed = otFont.tables.fvar.axes.slice(0, 2).map((ax: any) => ({
          tag: ax.tag,
          name: ax.name?.en || ax.tag.toUpperCase(),
          min: Number(ax.minValue ?? 100),
          max: Number(ax.maxValue ?? 900),
          def: Number(ax.defaultValue ?? 400),
        }));
        if (parsed.length > 0) {
          setAxes(parsed);
          setAxisA(parsed[0].def);
          if (parsed[1]) setAxisB(parsed[1].def);
        }
      })
      .catch(() => {});

    return () => {
      mounted = false;
    };
  }, [vfFile, familyName]);

  const primaryAxis = axes[0];
  const secondaryAxis = axes[1] || null;

  useEffect(() => {
    if (mode !== 'scroll') return;
    setAxisA(Math.round(primaryAxis.min + scrollProgress * (primaryAxis.max - primaryAxis.min)));
    if (secondaryAxis) {
      const span = secondaryAxis.max - secondaryAxis.min;
      setAxisB(Number((secondaryAxis.min + Math.sin(scrollProgress * Math.PI) * span).toFixed(1)));
    }
  }, [mode, scrollProgress, primaryAxis, secondaryAxis]);

  useEffect(() => {
    const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (mode !== 'wave' || prefersReduced) return;
    let rafId = 0;
    const start = performance.now();
    const tick = (now: number) => {
      const t = (now - start) * 0.0011;
      const midA = (primaryAxis.min + primaryAxis.max) / 2;
      const ampA = (primaryAxis.max - primaryAxis.min) * 0.46;
      setAxisA(Math.round(midA + Math.sin(t) * ampA));
      if (secondaryAxis) {
        const midB = (secondaryAxis.min + secondaryAxis.max) / 2;
        const ampB = (secondaryAxis.max - secondaryAxis.min) * 0.46;
        setAxisB(Number((midB + Math.cos(t * 0.78) * ampB).toFixed(1)));
      }
      rafId = requestAnimationFrame(tick);
    };
    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [mode, primaryAxis, secondaryAxis]);

  const updateFromPad = (clientX: number, clientY: number) => {
    if (!padRef.current) return;
    const rect = padRef.current.getBoundingClientRect();
    const nx = Math.max(0, Math.min(1, (clientX - rect.left) / rect.width));
    const ny = Math.max(0, Math.min(1, 1 - (clientY - rect.top) / rect.height));
    setMode('manual');
    setAxisA(Math.round(primaryAxis.min + nx * (primaryAxis.max - primaryAxis.min)));
    if (secondaryAxis) {
      setAxisB(Number((secondaryAxis.min + ny * (secondaryAxis.max - secondaryAxis.min)).toFixed(1)));
    }
  };

  const variationStr = secondaryAxis
    ? `"${primaryAxis.tag}" ${axisA}, "${secondaryAxis.tag}" ${axisB}`
    : `"${primaryAxis.tag}" ${axisA}`;

  const normX = Math.max(0, Math.min(1, (axisA - primaryAxis.min) / Math.max(1, primaryAxis.max - primaryAxis.min)));
  const normY = secondaryAxis
    ? Math.max(0, Math.min(1, (axisB - secondaryAxis.min) / Math.max(0.01, secondaryAxis.max - secondaryAxis.min)))
    : 0.5;

  return (
    <section className="relative border-b border-[var(--rule)] bg-transparent">
      <div className="w-full max-w-[1680px] mx-auto px-5 sm:px-8 lg:px-12 pt-10 sm:pt-12">
        <div
          ref={sectionRef}
          className="border border-white/20 bg-[#0044ff] text-white p-6 sm:p-10 lg:p-12 overflow-hidden"
        >
          <div className="flex flex-wrap items-center justify-between gap-4 pb-6 border-b border-white/20">
            <div>
              <span className="font-mono-tech text-[10px] uppercase tracking-[0.22em] text-white/75 block mb-1">
                Variable System · Scroll-Driven Axes
              </span>
              <h2 className="text-2xl sm:text-3xl font-medium tracking-[-0.03em] text-white">
                {font.name} <span className="font-serif-display italic font-normal text-white/90">Variable</span>
              </h2>
            </div>

            <div className="flex items-center gap-2 font-mono-tech text-[11px]">
              {(['scroll', 'wave'] as const).map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => setMode(m)}
                  className={`h-8 px-3 border uppercase tracking-wider inline-flex items-center gap-1.5 transition-colors cursor-pointer ${
                    mode === m
                      ? 'bg-white text-[#0044ff] border-white font-semibold'
                      : 'border-white/30 text-white/85 hover:border-white'
                  }`}
                >
                  {m === 'wave' ? (mode === 'wave' ? <Pause size={11} /> : <Play size={11} />) : null}
                  {m}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center pt-8">
            <div className="lg:col-span-8 min-w-0">
              <input
                type="text"
                value={text}
                onChange={(e) => {
                  setUserEdited(true);
                  setText(e.target.value);
                }}
                aria-label="Variable font preview text"
                style={{
                  fontFamily: `"${familyName}", sans-serif`,
                  fontVariationSettings: variationStr,
                  fontSize: 'clamp(2.4rem, 7.2vw, 6.2rem)',
                }}
                className={`w-full bg-transparent text-white leading-[1.05] tracking-tight outline-none border-b border-white/20 focus:border-white pb-3 transition-opacity duration-300 ${
                  ready ? 'opacity-100' : 'opacity-40'
                }`}
              />
              <div className="mt-4 flex flex-wrap items-center gap-4 font-mono-tech text-xs text-white/80">
                <span>
                  {primaryAxis.tag.toUpperCase()} <strong className="text-white">{axisA}</strong>
                </span>
                {secondaryAxis && (
                  <span>
                    {secondaryAxis.tag.toUpperCase()} <strong className="text-white">{axisB}</strong>
                  </span>
                )}
                <span className="text-white/60">· Scroll or drag the 2D axis pad</span>
              </div>
            </div>

            {/* 2D Axis Pad */}
            <div className="lg:col-span-4 flex justify-center lg:justify-end">
              <div
                ref={padRef}
                onPointerDown={(e) => {
                  draggingRef.current = true;
                  (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
                  updateFromPad(e.clientX, e.clientY);
                }}
                onPointerMove={(e) => {
                  if (draggingRef.current) updateFromPad(e.clientX, e.clientY);
                }}
                onPointerUp={() => {
                  draggingRef.current = false;
                }}
                className="relative w-full max-w-[230px] aspect-square border border-white/35 bg-black/15 cursor-crosshair select-none touch-none"
              >
                <div className="absolute inset-x-0 border-t border-white/25 pointer-events-none" style={{ top: `${(1 - normY) * 100}%` }} />
                <div className="absolute inset-y-0 border-l border-white/25 pointer-events-none" style={{ left: `${normX * 100}%` }} />
                <div
                  className="absolute w-3.5 h-3.5 -ml-[7px] -mt-[7px] bg-white border border-[#0044ff] pointer-events-none"
                  style={{ left: `${normX * 100}%`, top: `${(1 - normY) * 100}%` }}
                />
                <span className="absolute top-2 left-2 font-mono-tech text-[9px] text-white/65 uppercase">
                  {secondaryAxis ? `${secondaryAxis.tag} ${secondaryAxis.max}` : `${primaryAxis.tag} ${primaryAxis.min}`}
                </span>
                <span className="absolute bottom-2 right-2 font-mono-tech text-[9px] text-white/65 uppercase">
                  {primaryAxis.tag} {primaryAxis.max}
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};

/* ==========================================================================
   2. SMART-AWARE LAYERED 3D EXPLODE SHOWCASE (For any Layered Font in FontDetail)
   ========================================================================== */
const FontDetailLayeredCard: React.FC<{ font: any }> = ({ font }) => {
  const { dark } = useTheme();
  const stageBoxRef = useRef<HTMLDivElement | null>(null);
  const scrollProgress = useElementScrollProgress(stageBoxRef, 0);

  const [text, setText] = useState<string>(() => getResponsiveTitle(font.name));
  const [userEdited, setUserEdited] = useState(false);
  const [viewMode, setViewMode] = useState<'scroll' | 'exploded' | 'flat'>('scroll');
  const [hiddenIndices, setHiddenIndices] = useState<Record<number, boolean>>({});
  const [loadedMap, setLoadedMap] = useState<Record<number, boolean>>({});

  const files: string[] = Array.isArray(font?.font_files) ? font.font_files : [];
  // Top-to-bottom stack resolved from Admin default_layer_stack (or smart fallback), theme-aware!
  const topToBottomStack = useMemo(() => resolveDefaultLayerStack(font, dark), [font, dark]);
  // Render back-to-front (bottom layer first, top layer last)
  const renderLayers = useMemo(() => [...topToBottomStack].reverse(), [topToBottomStack]);

  useEffect(() => {
    setUserEdited(false);
    setText(getResponsiveTitle(font.name));
    setHiddenIndices({});
  }, [font?.id, font?.name]);

  useEffect(() => {
    if (userEdited) return;
    const onResize = () => setText(getResponsiveTitle(font.name));
    window.addEventListener('resize', onResize, { passive: true });
    return () => window.removeEventListener('resize', onResize);
  }, [userEdited, font?.name]);

  useEffect(() => {
    let mounted = true;
    topToBottomStack.forEach((layer) => {
      const file = files[layer.fontIndex];
      if (!file) return;
      const fam = `fd-lay-${font.id}-${layer.fontIndex}`;
      const baseUrl = file.startsWith('http') || file.startsWith('/') ? file : `/api/fonts/${file}?v=fd_lay`;
      const url = appendMetricProjectionParam(baseUrl, file);
      loadProtectedFontFace(fam, url)
        .then(() => {
          if (mounted) setLoadedMap((p) => ({ ...p, [layer.fontIndex]: true }));
        })
        .catch(() => {});
    });
    return () => {
      mounted = false;
    };
  }, [font?.id, files, topToBottomStack]);

  const rawExplode = viewMode === 'flat' ? 0 : viewMode === 'exploded' ? 1 : Math.max(0, Math.min(1, (scrollProgress - 0.16) / 0.56));
  const eased = rawExplode * rawExplode * (3 - 2 * rawExplode);
  const rotateX = eased * 42;
  const layerCount = Math.max(1, renderLayers.length);
  const mid = (layerCount - 1) / 2;
  const maxStepY = layerCount >= 6 ? 20 : layerCount >= 4 ? 26 : 34;

  const dotColor = dark ? 'rgba(255,255,255,0.16)' : 'rgba(17,17,16,0.16)';

  return (
    <section className="relative border-b border-[var(--rule)] bg-transparent">
      <div className="w-full max-w-[1680px] mx-auto px-5 sm:px-8 lg:px-12 pt-10 sm:pt-12">
        <div className="border border-[var(--rule)] bg-[var(--surface-opaque)] backdrop-blur-sm text-[var(--ink)] overflow-hidden">
          {/* Header */}
          <div className="flex flex-wrap items-center justify-between gap-4 px-6 sm:px-8 py-5 border-b border-[var(--rule)]">
            <div className="flex items-center gap-3">
              <Layers size={16} className="text-[var(--accent)]" />
              <div>
                <span className="font-mono-tech text-[10px] uppercase tracking-[0.22em] text-[var(--accent)] block">
                  Chromatic Layered System · {topToBottomStack.length} Active Plates
                </span>
                <h2 className="text-xl sm:text-2xl font-medium tracking-[-0.02em] text-[var(--ink)]">
                  {font.name} <span className="font-serif-display italic font-normal text-[var(--accent)]">3D Stack</span>
                </h2>
              </div>
            </div>

            <div className="flex items-center gap-1.5 font-mono-tech text-[11px]">
              {(['scroll', 'exploded', 'flat'] as const).map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => setViewMode(m)}
                  className={`h-8 px-3 border uppercase tracking-wider transition-colors cursor-pointer ${
                    viewMode === m
                      ? 'bg-[var(--accent)] text-[var(--on-accent)] border-[var(--accent)] font-semibold'
                      : 'bg-[var(--surface)] text-[var(--ink-secondary)] border-[var(--rule)] hover:border-[var(--accent)] hover:text-[var(--accent)]'
                  }`}
                >
                  {m}
                </button>
              ))}
            </div>
          </div>

          {/* 3D Perspective Stage with Tilting Dot-Grid */}
          <div
            ref={stageBoxRef}
            className="relative w-full min-h-[280px] sm:min-h-[360px] lg:min-h-[420px] flex items-center justify-center overflow-hidden px-4 py-12"
            style={{ perspective: '1100px' }}
          >
            {/* Perspective Dot Grid */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-[-20%] transition-transform duration-150 ease-out"
              style={{
                backgroundImage: `radial-gradient(${dotColor} 1.35px, transparent 1.35px)`,
                backgroundSize: '24px 24px',
                transform: `rotateX(${rotateX.toFixed(1)}deg) translateY(${(eased * 14).toFixed(1)}px)`,
                transformOrigin: 'center center',
              }}
            />

            {/* Stacked Chromatic Plates */}
            <div
              className="relative flex items-center justify-center w-full text-center select-none"
              style={{
                transformStyle: 'preserve-3d',
                minHeight: '1.3em',
                fontSize: 'clamp(2.5rem, 8.2vw, 7.2rem)',
              }}
            >
              {/* Invisible sizing anchor */}
              <span
                aria-hidden="true"
                className="invisible block leading-none whitespace-nowrap px-4"
                style={{ fontFamily: `"fd-lay-${font.id}-${topToBottomStack[0]?.fontIndex ?? 0}", serif` }}
              >
                {text || font.name}
              </span>

              {renderLayers.map((layer, rIdx) => {
                if (hiddenIndices[layer.fontIndex]) return null;
                const depth = rIdx - mid;
                const offsetY = -depth * maxStepY * eased;
                const offsetZ = depth * 22 * eased;
                const file = files[layer.fontIndex];
                const displayStr = projectDisplayText(text || font.name, file);

                return (
                  <span
                    key={`${layer.fontIndex}-${rIdx}`}
                    className="absolute inset-0 flex items-center justify-center leading-none whitespace-nowrap pointer-events-none transition-opacity duration-300"
                    style={{
                      fontFamily: `"fd-lay-${font.id}-${layer.fontIndex}", serif`,
                      color: layer.color,
                      opacity: loadedMap[layer.fontIndex] ? 1 : 0.35,
                      transform: `translate3d(0, ${offsetY.toFixed(1)}px, ${offsetZ.toFixed(1)}px) rotateX(${rotateX.toFixed(1)}deg)`,
                      zIndex: 10 + rIdx,
                    }}
                  >
                    {displayStr}
                  </span>
                );
              })}
            </div>
          </div>

          {/* Bottom Interactive Plate Controls + Editable Specimen Text */}
          <div className="px-6 sm:px-8 py-4 border-t border-[var(--rule)] bg-[var(--surface-subtle)] flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-1.5">
              {topToBottomStack.map((layer, idx) => {
                const isHidden = Boolean(hiddenIndices[layer.fontIndex]);
                return (
                  <button
                    key={`${layer.fontIndex}-${idx}`}
                    type="button"
                    onClick={() =>
                      setHiddenIndices((prev) => ({ ...prev, [layer.fontIndex]: !prev[layer.fontIndex] }))
                    }
                    className={`inline-flex items-center gap-1.5 px-2.5 py-1 border font-mono-tech text-[10px] uppercase tracking-wider transition-opacity cursor-pointer ${
                      isHidden
                        ? 'opacity-40 border-[var(--rule)] bg-transparent text-[var(--ink-muted)]'
                        : 'border-[var(--rule)] bg-[var(--surface)] text-[var(--ink)] hover:border-[var(--accent)]'
                    }`}
                  >
                    <span
                      className="w-2.5 h-2.5 border border-[var(--rule)] shrink-0"
                      style={{ backgroundColor: layer.color }}
                    />
                    <span>{layer.label}</span>
                    {isHidden ? <EyeOff size={10} /> : <Eye size={10} className="opacity-60" />}
                  </button>
                );
              })}
            </div>

            <input
              type="text"
              value={text}
              onChange={(e) => {
                setUserEdited(true);
                setText(e.target.value);
              }}
              placeholder="Type specimen..."
              aria-label="Layered showcase preview text"
              className="h-8 px-3 bg-[var(--canvas)] border border-[var(--rule)] focus:border-[var(--accent)] font-mono-tech text-xs text-[var(--ink)] outline-none w-full sm:w-52"
            />
          </div>
        </div>
      </div>
    </section>
  );
};

export const FontDetailSmartShowcase: React.FC<{ font: any }> = ({ font }) => {
  if (!font) return null;
  const showVariable = isFontVariable(font);
  const showLayered = isFontLayered(font);
  if (!showVariable && !showLayered) return null;

  return (
    <>
      {showVariable && <FontDetailVariableCard font={font} />}
      {showLayered && <FontDetailLayeredCard font={font} />}
    </>
  );
};

export default FontDetailSmartShowcase;
