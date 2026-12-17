import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Layers, Eye, EyeOff, Pause, Play } from 'lucide-react';
import {
  appendMetricProjectionParam,
  loadProtectedFontFace,
  loadProtectedOpenType,
  projectDisplayText,
} from '../../utils/secureFontLoader';
import { FOUNDRY_FONT_SPECS, fetchDisplayBuffer } from '../../utils/displayMetricsLoader';
import { useElementScrollProgress } from '../../hooks/useScrollProgress';
import { useTheme } from '../../context/ThemeContext';
import {
  isFontLayered,
  isFontVariable,
  resolveDefaultLayerStack,
  toTitleCase,
} from '../../utils/layerColorTheme';

function getResponsiveTitle(fontName: string): string {
  const clean = toTitleCase(fontName || 'Specimen');
  if (typeof window === 'undefined') return clean;
  if (window.innerWidth < 640) {
    const words = clean.split(/\s+/);
    if (words.length > 1) return words[words.length - 1].length >= 5 ? words[words.length - 1] : words[0];
  }
  return clean;
}

/* ==========================================================================
   1. SMART-AWARE VARIABLE FONT SHOWCASE (Matches Home 2-Panel Sliders + 2D Pad)
   ========================================================================== */
const FontDetailVariableCard: React.FC<{ font: any }> = ({ font }) => {
  const sectionRef = useRef<HTMLDivElement | null>(null);
  const padRef = useRef<HTMLDivElement | null>(null);
  const draggingRef = useRef(false);
  const scrollProgress = useElementScrollProgress(sectionRef, 0.35);

  const displayTitle = useMemo(() => toTitleCase(font?.name || 'Variable'), [font?.name]);
  const [text, setText] = useState<string>(() => getResponsiveTitle(font?.name || ''));
  const [userEdited, setUserEdited] = useState(false);
  const [mode, setMode] = useState<'scroll' | 'wave' | 'manual'>('scroll');
  const [ready, setReady] = useState(false);

  const [axes, setAxes] = useState<Array<{ tag: string; name: string; min: number; max: number; def: number }>>([
    { tag: 'wght', name: 'Weight', min: 100, max: 950, def: 420 },
    { tag: 'slnt', name: 'Slant', min: 0, max: 8, def: 2.5 },
  ]);
  const [axisA, setAxisA] = useState(420);
  const [axisB, setAxisB] = useState(2.5);

  const familyName = `fd-var-${font.id}`;
  const files: string[] = Array.isArray(font?.font_files) ? font.font_files : [];
  const vfFile = useMemo(
    () =>
      files.find((f) => /var/i.test(String(f)) && /\.ttf$/i.test(String(f))) ||
      files.find((f) => /var/i.test(String(f))) ||
      files.find((f) => /\.ttf$/i.test(String(f))) ||
      files[0],
    [files]
  );

  useEffect(() => {
    setUserEdited(false);
    setText(getResponsiveTitle(font?.name || ''));
  }, [font?.id, font?.name]);

  useEffect(() => {
    if (userEdited) return;
    const onResize = () => setText(getResponsiveTitle(font?.name || ''));
    window.addEventListener('resize', onResize, { passive: true });
    return () => window.removeEventListener('resize', onResize);
  }, [userEdited, font?.name]);

  useEffect(() => {
    let mounted = true;
    setReady(false);
    if (!vfFile) return;

    const rawUrl = vfFile.startsWith('http') || vfFile.startsWith('/') ? vfFile : `/api/fonts/${vfFile}?v=fd_vf_2`;
    const url = appendMetricProjectionParam(rawUrl, vfFile);

    loadProtectedFontFace(familyName, url, { weight: '100 950', style: 'oblique -12deg 12deg' })
      .then(() => {
        if (mounted) setReady(true);
      })
      .catch(() => {
        if (/royal\s*grande/i.test(String(font?.name || ''))) {
          fetchDisplayBuffer(FOUNDRY_FONT_SPECS.royalGrandeVF).then(() => {
            if (mounted) setReady(true);
          });
        }
      });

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
  }, [vfFile, familyName, font?.name]);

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
    ? `'${primaryAxis.tag}' ${axisA}, '${secondaryAxis.tag}' ${axisB}`
    : `'${primaryAxis.tag}' ${axisA}`;

  const dotX = Math.max(0, Math.min(100, ((axisA - primaryAxis.min) / Math.max(1, primaryAxis.max - primaryAxis.min)) * 100));
  const dotY = secondaryAxis
    ? Math.max(0, Math.min(100, (1 - (axisB - secondaryAxis.min) / Math.max(0.01, secondaryAxis.max - secondaryAxis.min)) * 100))
    : 50;

  const isRoyal = /royal\s*grande/i.test(String(font?.name || ''));
  const resolvedFontFamily = isRoyal
    ? `'${familyName}', '${FOUNDRY_FONT_SPECS.royalGrandeVF.family}', sans-serif`
    : `'${familyName}', sans-serif`;

  const displaySpecimen = projectDisplayText(text || displayTitle, vfFile);

  return (
    <section className="relative bg-transparent">
      <div className="w-full max-w-[1680px] mx-auto px-5 sm:px-8 lg:px-12 pt-10 sm:pt-12 pb-2">
        <div
          ref={sectionRef}
          className="border border-white/20 bg-[#0044ff] text-white p-6 sm:p-10 lg:p-12 overflow-hidden"
        >
          {/* Header Row */}
          <div className="flex flex-wrap items-end justify-between gap-4 pb-7 border-b border-white/20">
            <div>
              <span className="font-mono-tech text-[10px] uppercase tracking-[0.22em] text-white/75 block mb-2">
                Variable Type System
              </span>
              <h2 className="text-3xl sm:text-4xl lg:text-5xl font-medium tracking-[-0.035em] leading-[1.04] text-white">
                {displayTitle}{' '}
                <span className="font-serif-display italic font-normal text-white/90">Variable</span>
              </h2>
            </div>

            <div className="flex items-center gap-2 font-mono-tech text-xs">
              <button
                type="button"
                onClick={() => setMode((m) => (m === 'scroll' ? 'wave' : 'scroll'))}
                className="inline-flex items-center gap-2 h-10 px-4 border border-white/35 bg-white/10 hover:bg-white hover:text-[#0044ff] text-xs font-mono-tech transition-colors cursor-pointer"
              >
                {mode === 'wave' ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                <span>
                  {mode === 'scroll' ? 'Mode: Scroll' : mode === 'wave' ? 'Mode: Auto-Wave' : 'Resume Scroll'}
                </span>
              </button>
            </div>
          </div>

          {/* 2-Panel Layout matching Home 1:1 */}
          <div className="mt-8 grid grid-cols-1 lg:grid-cols-12 gap-7 items-stretch">
            {/* LEFT PANEL: Specimen + Axis Sliders */}
            <div className="lg:col-span-8 border border-white/25 bg-[#0036cc] p-6 sm:p-9 flex flex-col justify-between min-h-[290px] sm:min-h-[350px]">
              <div className="flex flex-wrap items-center justify-between gap-2 font-mono-tech text-xs text-white/75">
                <span>{primaryAxis.tag}: {axisA}</span>
                {secondaryAxis && (
                  <span>
                    {secondaryAxis.tag}: {axisB.toFixed(1)}{secondaryAxis.tag === 'slnt' ? '°' : ''}
                  </span>
                )}
                <span>{ready ? `${displayTitle} Variable Active` : 'Loading variable axis...'}</span>
              </div>

              <div className="my-7 overflow-hidden">
                <input
                  type="text"
                  value={userEdited ? text : displaySpecimen}
                  onChange={(e) => {
                    setUserEdited(true);
                    setText(e.target.value);
                  }}
                  aria-label="Variable font preview text"
                  style={{
                    fontFamily: resolvedFontFamily,
                    fontVariationSettings: variationStr,
                    fontSize: 'clamp(2.8rem, 6.4vw, 6.2rem)',
                    opacity: ready ? 1 : 0.35,
                  }}
                  className="w-full bg-transparent text-white leading-[1.06] tracking-[-0.015em] focus:outline-none border-b border-transparent focus:border-white/50 pb-2 transition-opacity"
                />
              </div>

              {/* Interactive Sliders Underneath (matching Home) */}
              <div className={`grid grid-cols-1 ${secondaryAxis ? 'sm:grid-cols-2' : ''} gap-5 pt-5 border-t border-white/20`}>
                <label className="flex flex-col gap-2 text-xs font-mono-tech text-white/85">
                  <div className="flex justify-between">
                    <span>{primaryAxis.name.toUpperCase()} ({primaryAxis.tag})</span>
                    <span>{axisA} / {primaryAxis.max}</span>
                  </div>
                  <input
                    type="range"
                    min={primaryAxis.min}
                    max={primaryAxis.max}
                    value={axisA}
                    onChange={(e) => {
                      setMode('manual');
                      setAxisA(Number(e.target.value));
                    }}
                    className="w-full accent-white cursor-pointer"
                  />
                </label>

                {secondaryAxis && (
                  <label className="flex flex-col gap-2 text-xs font-mono-tech text-white/85">
                    <div className="flex justify-between">
                      <span>{secondaryAxis.name.toUpperCase()} ({secondaryAxis.tag})</span>
                      <span>
                        {axisB.toFixed(1)}{secondaryAxis.tag === 'slnt' ? '°' : ''} / {secondaryAxis.max.toFixed(1)}{secondaryAxis.tag === 'slnt' ? '°' : ''}
                      </span>
                    </div>
                    <input
                      type="range"
                      min={secondaryAxis.min}
                      max={secondaryAxis.max}
                      step={secondaryAxis.max - secondaryAxis.min <= 20 ? 0.1 : 1}
                      value={axisB}
                      onChange={(e) => {
                        setMode('manual');
                        setAxisB(Number(e.target.value));
                      }}
                      className="w-full accent-white cursor-pointer"
                    />
                  </label>
                )}
              </div>
            </div>

            {/* RIGHT PANEL: 2D Axis Design Space Pad (matching Home) */}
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
                  updateFromPad(e.clientX, e.clientY);
                }}
                onPointerMove={(e) => {
                  if (draggingRef.current) updateFromPad(e.clientX, e.clientY);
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
                <div className="absolute top-0 bottom-0 w-px bg-white/45 pointer-events-none" style={{ left: `${dotX}%` }} />
                <div className="absolute left-0 right-0 h-px bg-white/45 pointer-events-none" style={{ top: `${dotY}%` }} />
                <div
                  className="absolute w-5 h-5 -translate-x-1/2 -translate-y-1/2 bg-white border-2 border-[#0044ff] shadow-md pointer-events-none"
                  style={{ left: `${dotX}%`, top: `${dotY}%` }}
                />

                <span className="absolute top-2 left-2.5 font-mono-tech text-[10px] text-white/65 pointer-events-none uppercase">
                  {secondaryAxis ? `MIN ${primaryAxis.tag} · MAX ${secondaryAxis.tag}` : `MIN ${primaryAxis.tag}`}
                </span>
                <span className="absolute top-2 right-2.5 font-mono-tech text-[10px] text-white/65 pointer-events-none uppercase">
                  {secondaryAxis ? `MAX ${primaryAxis.tag} · MAX ${secondaryAxis.tag}` : `MAX ${primaryAxis.tag}`}
                </span>
                <span className="absolute bottom-2 left-2.5 font-mono-tech text-[10px] text-white/65 pointer-events-none uppercase">
                  {secondaryAxis ? `MIN ${primaryAxis.tag} · MIN ${secondaryAxis.tag}` : ''}
                </span>
                <span className="absolute bottom-2 right-2.5 font-mono-tech text-[10px] text-white/65 pointer-events-none uppercase">
                  {secondaryAxis ? `MAX ${primaryAxis.tag} · MIN ${secondaryAxis.tag}` : ''}
                </span>
              </div>

              <div className="mt-3 font-mono-tech text-[11px] text-white/70">
                Scroll to adjust axes · or drag pad directly
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};

/* ==========================================================================
   2. SMART-AWARE LAYERED 3D EXPLODE SHOWCASE (Matches Home 1:1 + Smart Dark/Light)
   ========================================================================== */
const FontDetailLayeredCard: React.FC<{ font: any }> = ({ font }) => {
  const { dark } = useTheme();
  const stageBoxRef = useRef<HTMLDivElement | null>(null);
  const scrollProgress = useElementScrollProgress(stageBoxRef, 0);

  const displayTitle = useMemo(() => toTitleCase(font?.name || 'Layered'), [font?.name]);
  const [text, setText] = useState<string>(() => getResponsiveTitle(font?.name || ''));
  const [userEdited, setUserEdited] = useState(false);
  const [viewMode, setViewMode] = useState<'scroll' | 'exploded' | 'flat'>('scroll');
  const [hiddenIndices, setHiddenIndices] = useState<Record<number, boolean>>({});
  const [soloLayerIdx, setSoloLayerIdx] = useState<number | null>(null);
  const [loadedMap, setLoadedMap] = useState<Record<number, boolean>>({});

  const files: string[] = Array.isArray(font?.font_files) ? font.font_files : [];
  // Top-to-bottom stack: Admin preset -> Rotten Banquet exact 7-layer signature -> smart fallback
  const topToBottomStack = useMemo(() => resolveDefaultLayerStack(font, dark), [font, dark]);
  const renderLayers = useMemo(() => [...topToBottomStack].reverse(), [topToBottomStack]);

  useEffect(() => {
    setUserEdited(false);
    setText(getResponsiveTitle(font?.name || ''));
    setHiddenIndices({});
  }, [font?.id, font?.name]);

  useEffect(() => {
    if (userEdited) return;
    const onResize = () => setText(getResponsiveTitle(font?.name || ''));
    window.addEventListener('resize', onResize, { passive: true });
    return () => window.removeEventListener('resize', onResize);
  }, [userEdited, font?.name]);

  useEffect(() => {
    let mounted = true;
    topToBottomStack.forEach((layer) => {
      const file = files[layer.fontIndex];
      if (!file) return;
      const fam = `fd-lay-${font.id}-${layer.fontIndex}`;
      const baseUrl = file.startsWith('http') || file.startsWith('/') ? file : `/api/fonts/${file}?v=fd_lay_2`;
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

  const [scrollExplodeP, setScrollExplodeP] = useState(0);

  useEffect(() => {
    const onScroll = () => {
      // Symmetrical FontDetail scroll curve:
      // 0..35px: strictly flat (0)
      // 35..300px: smoothly explode (0 -> 1)
      // 300..650px: hold at full exploded (1) while showcase is visible on screen
      // 650..850px: gently fold back (1 -> 0) as it scrolls past
      const y = window.scrollY || 0;
      let p = 0;
      if (y > 35 && y < 300) {
        p = (y - 35) / 265;
      } else if (y >= 300 && y <= 650) {
        p = 1;
      } else if (y > 650 && y < 850) {
        p = 1 - (y - 650) / 200;
      }
      setScrollExplodeP(Math.max(0, Math.min(1, p)));
    };
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  const rawExplode =
    viewMode === 'flat'
      ? 0
      : viewMode === 'exploded' || soloLayerIdx !== null
        ? 1
        : scrollExplodeP;
  const eased = rawExplode * rawExplode * (3 - 2 * rawExplode);
  const rotateX = Number((eased * 44).toFixed(2));
  const layerCount = Math.max(1, renderLayers.length);
  const mid = (layerCount - 1) / 2;
  // Exact 1:1 Home 3D explode separation inside rotated parent frame
  const verticalStepPx = eased * (layerCount >= 5 ? 26 : layerCount >= 3 ? 32 : 38);
  const depthStepPx = eased * 28;

  const allLayersLoaded =
    renderLayers.length > 0 && renderLayers.every((l) => Boolean(loadedMap[l.fontIndex]));

  const dotColor = dark ? 'rgba(255,255,255,0.16)' : 'rgba(17,17,16,0.16)';

  return (
    <section className="relative bg-transparent">
      <div className="w-full max-w-[1680px] mx-auto px-5 sm:px-8 lg:px-12 pt-10 sm:pt-12 pb-2">
        <div className="border border-[var(--rule)] bg-[var(--surface-opaque)] backdrop-blur-sm text-[var(--ink)] overflow-hidden">
          {/* Header Row */}
          <div className="flex flex-wrap items-center justify-between gap-4 px-6 sm:px-8 py-5 border-b border-[var(--rule)]">
            <div className="flex items-center gap-3">
              <Layers size={16} className="text-[var(--accent)]" />
              <div>
                <span className="font-mono-tech text-[10px] uppercase tracking-[0.22em] text-[var(--accent)] block">
                  {topToBottomStack.length} Registered Chromatic Cuts Active
                </span>
                <h2 className="text-2xl sm:text-3xl font-medium tracking-[-0.03em] text-[var(--ink)]">
                  {displayTitle}{' '}
                  <span className="font-serif-display italic font-normal text-[var(--accent)]">Layered</span>
                </h2>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 font-mono-tech text-[11px]">
              <input
                type="text"
                value={text}
                onChange={(e) => {
                  setUserEdited(true);
                  setText(e.target.value);
                }}
                placeholder="Edit specimen..."
                aria-label="Layered showcase preview text"
                className="h-8 px-3 bg-[var(--canvas)] border border-[var(--rule)] focus:border-[var(--accent)] font-mono-tech text-xs text-[var(--ink)] outline-none w-44 sm:w-52"
              />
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
                  {m === 'scroll' ? 'Scroll 3D' : m}
                </button>
              ))}
            </div>
          </div>

          {/* 3D Perspective Stage with Tilting Dot-Grid (Exact 1:1 Home 900px Parent-Rotated 3D Geometry) */}
          <div
            ref={stageBoxRef}
            className="relative w-full h-[380px] sm:h-[470px] lg:h-[510px] flex items-center justify-center overflow-hidden px-6 pb-8 select-none"
            style={{ perspective: '900px' }}
          >
            {/* Perspective Dot Grid */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -inset-24 transition-transform duration-150 ease-out will-change-transform"
              style={{
                transformStyle: 'preserve-3d',
                backgroundImage: `radial-gradient(circle, ${dotColor} 1.25px, transparent 1.25px)`,
                backgroundSize: '22px 22px',
                transform: `rotateX(${rotateX}deg) translateZ(${(-depthStepPx * 3.4).toFixed(1)}px)`,
              }}
            />

            {/* Horizontal Hairline + Pulsing Dots Preloader (fades out once all layers finish loading) */}
            <div
              aria-hidden={allLayersLoaded}
              className={`pointer-events-none absolute inset-0 z-20 flex flex-col items-center justify-center gap-3 transition-opacity duration-500 ${
                allLayersLoaded ? 'opacity-0' : 'opacity-100'
              }`}
            >
              <div className="relative flex items-center justify-between w-56 sm:w-72">
                <span className="absolute left-0 right-0 top-1/2 -translate-y-1/2 h-px bg-[var(--ink)]/20" />
                {[0, 1, 2, 3, 4].map((dotIdx) => (
                  <span
                    key={dotIdx}
                    style={{ animationDelay: `${dotIdx * 140}ms` }}
                    className={`relative z-10 w-2 h-2 rounded-full subqi-line-node ${
                      dotIdx === 2 ? 'bg-[var(--accent)]' : 'bg-[var(--ink)]/75'
                    }`}
                  />
                ))}
              </div>
              <span className="font-mono-tech text-[10px] uppercase tracking-[0.24em] text-[var(--ink-muted)]">
                Syncing {topToBottomStack.length} Chromatic Layers
              </span>
            </div>

            {/* Stacked Chromatic Plates inside Parent-Rotated 3D Frame (Matches Home 1:1) */}
            <div
              className={`relative inline-grid place-items-center -translate-y-4 transition-[transform,opacity] duration-500 ease-out ${
                allLayersLoaded ? 'opacity-100' : 'opacity-0'
              }`}
              style={{
                transformStyle: 'preserve-3d',
                transform: `rotateX(${rotateX}deg)`,
              }}
            >
              {renderLayers.map((layer, rIdx) => {
                const isShown = !hiddenIndices[layer.fontIndex];
                const isDimmed = soloLayerIdx !== null && soloLayerIdx !== layer.fontIndex;
                const depth = rIdx - mid;
                const ty = -depth * verticalStepPx;
                const tz = depth * depthStepPx;
                const file = files[layer.fontIndex];
                const displayStr = projectDisplayText(text || displayTitle, file);

                return (
                  <span
                    key={`${layer.fontIndex}-${rIdx}`}
                    style={{
                      gridArea: '1 / 1',
                      fontFamily: `"fd-lay-${font.id}-${layer.fontIndex}", Georgia, serif`,
                      color: layer.color,
                      fontSize: 'clamp(3.2rem, 8.8vw, 8.6rem)',
                      lineHeight: 1,
                      letterSpacing: '0.01em',
                      opacity: !isShown ? 0 : isDimmed ? 0.16 : 1,
                      transform: `translate3d(0, ${ty.toFixed(1)}px, ${tz.toFixed(1)}px)`,
                    }}
                    className="whitespace-nowrap transition-[transform,opacity] duration-150 ease-out will-change-transform pointer-events-none block"
                  >
                    {displayStr}
                  </span>
                );
              })}
            </div>
          </div>

          {/* Bottom Plate Legend Cards (Hover to Solo-Isolate Layer, Click to Toggle Visibility) */}
          <div
            className="p-4 sm:p-5 border-t border-[var(--rule)] bg-[var(--surface-subtle)] grid gap-2.5"
            style={{ gridTemplateColumns: `repeat(auto-fit, minmax(150px, 1fr))` }}
          >
            {topToBottomStack.map((layer, idx) => {
              const isHidden = Boolean(hiddenIndices[layer.fontIndex]);
              const isSolo = soloLayerIdx === layer.fontIndex;
              return (
                <button
                  key={`${layer.fontIndex}-${idx}`}
                  type="button"
                  onClick={() =>
                    setHiddenIndices((prev) => ({ ...prev, [layer.fontIndex]: !prev[layer.fontIndex] }))
                  }
                  onMouseEnter={() => setSoloLayerIdx(layer.fontIndex)}
                  onMouseLeave={() => setSoloLayerIdx(null)}
                  className={`p-3 border text-left transition-all cursor-pointer flex flex-col justify-between gap-2 ${
                    isSolo
                      ? 'border-[var(--accent)] bg-[var(--accent-tint)]'
                      : isHidden
                        ? 'opacity-40 border-[var(--rule)] bg-transparent'
                        : 'border-[var(--rule)] bg-[var(--surface)] hover:border-[var(--accent)]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-1.5">
                    <span className="inline-flex items-center gap-1.5 font-mono-tech text-[10px] text-[var(--ink-muted)]">
                      <span
                        className="w-2.5 h-2.5 border border-[var(--rule)] shrink-0"
                        style={{ backgroundColor: layer.color }}
                      />
                      #{idx + 1}
                    </span>
                    {isHidden ? <EyeOff size={11} className="text-[var(--ink-muted)]" /> : <Eye size={11} className="text-[var(--ink-muted)]" />}
                  </div>
                  <div>
                    <div className="text-xs font-medium text-[var(--ink)] truncate">
                      {(() => {
                        const base = String(font?.name || displayTitle || '').trim();
                        if (!base) return layer.label;
                        const escaped = base.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/\s+/g, '[\\s_-]+');
                        const stripped = String(layer.label || '').replace(new RegExp(`^${escaped}[\\s_-]*`, 'i'), '').trim();
                        return stripped || layer.label || 'Regular';
                      })()}
                    </div>
                    <div className="font-mono-tech text-[10px] text-[var(--ink-muted)] uppercase mt-0.5">
                      {layer.color}
                    </div>
                  </div>
                </button>
              );
            })}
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
