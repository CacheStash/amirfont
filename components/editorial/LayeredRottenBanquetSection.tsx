import React, { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowUpRight, Layers, Eye, EyeOff } from 'lucide-react';
import { FOUNDRY_FONT_SPECS, preloadFoundryMetrics } from '../../utils/displayMetricsLoader';
import { useElementScrollProgress } from '../../hooks/useScrollProgress';
import { getFontSlug } from '../../utils/fontCache';
import { SlotRollText } from './SlotRollText';

/**
 * Exact 7-Layer Rotten Banquet Stack (Top to Bottom) matching user reference:
 * #1 Inner Highlight   #252893
 * #2 Gradient Engraved #95B7EE
 * #3 Inner Contour     #4E87F9
 * #4 Regular           #3C6EBE
 * #5 Outline           #FFFFFF
 * #6 Extrude           #10096C
 * #7 Shadow Engraved   #C1CAFB
 */
const ROTTEN_LAYERS = [
  {
    key: 'shadowEngraved',
    order: 7,
    label: 'Shadow Engraved',
    color: '#C1CAFB',
    family: FOUNDRY_FONT_SPECS.rbShadowEngraved.family,
    depth: -3,
  },
  {
    key: 'extrude',
    order: 6,
    label: 'Extrude',
    color: '#10096C',
    family: FOUNDRY_FONT_SPECS.rbExtrude.family,
    depth: -2,
  },
  {
    key: 'outline',
    order: 5,
    label: 'Outline',
    color: '#FFFFFF',
    family: FOUNDRY_FONT_SPECS.rbOutline.family,
    depth: -1,
  },
  {
    key: 'regular',
    order: 4,
    label: 'Regular',
    color: '#3C6EBE',
    family: FOUNDRY_FONT_SPECS.rbRegular.family,
    depth: 0,
  },
  {
    key: 'innerContour',
    order: 3,
    label: 'Inner Contour',
    color: '#4E87F9',
    family: FOUNDRY_FONT_SPECS.rbInnerContour.family,
    depth: 1,
  },
  {
    key: 'gradientEngraved',
    order: 2,
    label: 'Gradient Engraved',
    color: '#95B7EE',
    family: FOUNDRY_FONT_SPECS.rbGradientEngraved.family,
    depth: 2,
  },
  {
    key: 'innerHighlight',
    order: 1,
    label: 'Inner Highlight',
    color: '#252893',
    family: FOUNDRY_FONT_SPECS.rbInnerHighlight.family,
    depth: 3,
  },
] as const;

type LayerKey = (typeof ROTTEN_LAYERS)[number]['key'];
type ViewMode = 'scroll' | 'exploded' | 'flat';

/**
 * Straight-on Deep 3D Perspective Layer Explode for Rotten Banquet (Subqi Studio).
 * - Zero sideways skew (rotateY=0, rotateZ=0)
 * - Transitions smoothly on scroll from flat (0deg tight stack) -> deep frontal 3D tilt (rotateX 44deg)
 *   with vertical separation across all 7 chromatic plates.
 */
function getResponsiveBanquetText() {
  if (typeof window === 'undefined') return 'Rotten Banquet';
  return window.innerWidth < 640 ? 'Banquet' : 'Rotten Banquet';
}

export const LayeredRottenBanquetSection: React.FC<{ font?: any }> = ({ font }) => {
  const targetHref = font ? `/font/${getFontSlug(font)}` : '/font/rotten-banquet';
  const stageBoxRef = useRef<HTMLDivElement | null>(null);
  const scrollProgress = useElementScrollProgress(stageBoxRef, 0);

  const [text, setText] = useState<string>(getResponsiveBanquetText);
  const [userEdited, setUserEdited] = useState(false);
  const [viewMode, setViewMode] = useState<ViewMode>('scroll');
  const [soloLayer, setSoloLayer] = useState<LayerKey | null>(null);
  const [visible, setVisible] = useState<Record<LayerKey, boolean>>({
    innerHighlight: true,
    gradientEngraved: true,
    innerContour: true,
    regular: true,
    outline: true,
    extrude: true,
    shadowEngraved: true,
  });
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let mounted = true;
    preloadFoundryMetrics([
      'rbInnerHighlight',
      'rbGradientEngraved',
      'rbInnerContour',
      'rbRegular',
      'rbOutline',
      'rbExtrude',
      'rbShadowEngraved',
    ]).then(() => {
      if (mounted) setReady(true);
    });
    return () => {
      mounted = false;
    };
  }, []);

  useEffect(() => {
    if (userEdited) return;
    const onResize = () => setText(getResponsiveBanquetText());
    window.addEventListener('resize', onResize, { passive: true });
    return () => window.removeEventListener('resize', onResize);
  }, [userEdited]);

  // Delayed symmetrical scroll curve: stay flat until clearly centered (0.42), then explode smoothly
  let scrollCurve = 0;
  if (scrollProgress >= 0.42 && scrollProgress < 0.68) {
    scrollCurve = (scrollProgress - 0.42) / 0.26;
  } else if (scrollProgress >= 0.68 && scrollProgress <= 0.84) {
    scrollCurve = 1;
  } else if (scrollProgress > 0.84 && scrollProgress <= 0.98) {
    scrollCurve = 1 - (scrollProgress - 0.84) / 0.14;
  }

  const explodeFactor =
    viewMode === 'flat'
      ? 0
      : viewMode === 'exploded' || soloLayer !== null
        ? 1
        : scrollCurve;

  // Straight-on deep frontal perspective (NO sideways skew/tilt)
  const rotX = Number((explodeFactor * 44).toFixed(2));
  const verticalStepPx = explodeFactor * 26;
  const depthStepPx = explodeFactor * 28;

  const toggleLayer = (key: LayerKey) => {
    setVisible((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  return (
    <section
      id="layered"
      className="border-b border-[var(--rule)] bg-[var(--canvas)] text-[var(--ink)] scroll-mt-16 relative overflow-hidden"
    >
      <div className="w-full max-w-[1680px] mx-auto px-5 sm:px-8 lg:px-12 py-20 sm:py-28">
        {/* HEADER */}
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 pb-10 border-b border-[var(--rule)]">
          <div>
            <span className="font-mono-tech text-xs text-[var(--accent)] uppercase tracking-wider flex items-center gap-2 mb-3">
              <Layers size={14} /> Chromatic Layered Type System · 7 Registered Plates
            </span>
            <h2 className="text-4xl sm:text-5xl lg:text-6xl font-medium tracking-[-0.035em] leading-[1.02] text-[var(--ink)]">
              Rotten Banquet{' '}
              <span className="font-serif-display italic font-normal text-[var(--accent)]">Layered</span>
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {(['scroll', 'exploded', 'flat'] as const).map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => setViewMode(m)}
                className={`group h-10 px-4 border font-mono-tech text-xs uppercase tracking-wider transition-colors cursor-pointer ${
                  viewMode === m
                    ? 'bg-[var(--ink)] text-[var(--canvas)] border-[var(--ink)]'
                    : 'bg-[var(--surface)] text-[var(--ink-secondary)] border-[var(--rule)] hover:border-[var(--ink)] hover:text-[var(--ink)]'
                }`}
              >
                <SlotRollText text={m === 'scroll' ? 'Scroll 3D' : m === 'exploded' ? 'Exploded' : 'Flat'} />
              </button>
            ))}

            <Link
              to={targetHref}
              className="group h-10 px-5 bg-[var(--accent)] text-[var(--on-accent)] hover:bg-[var(--accent-hover)] font-mono-tech text-xs font-semibold uppercase tracking-wider inline-flex items-center gap-1.5 transition-colors"
            >
              <SlotRollText text="Explore Rotten Banquet" />
              <ArrowUpRight size={14} />
            </Link>
          </div>
        </div>

        {/* 3D STAGE (Amir Portfolio Warm Paper Stage — Clean Center Alignment & Title Case) */}
        <div
          ref={stageBoxRef}
          className="mt-10 border border-[var(--rule)] relative overflow-hidden bg-[#eae8e1] text-[#111110]"
        >
          <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-3.5 border-b border-black/10 font-mono-tech text-[11px] text-black/65 bg-white/50">
            <span>{ready ? '7 Registered Chromatic Cuts Active' : 'Loading 7 chromatic plates...'}</span>
            <input
              type="text"
              value={text}
              onChange={(e) => {
                setUserEdited(true);
                setText(e.target.value.slice(0, 22));
              }}
              aria-label="Edit Rotten Banquet 3D preview text"
              className="bg-white border border-black/20 px-3 py-1 text-xs font-mono-tech text-[#111110] outline-none focus:border-[#0044ff] w-48 sm:w-64"
              placeholder="Type sample..."
            />
          </div>

          <div
            className="relative h-[380px] sm:h-[470px] flex items-center justify-center px-6 pb-8 overflow-hidden select-none"
            style={{ perspective: '900px' }}
          >
            {/* 4 Spaced Registration Dots tilting in 3D perspective together with the exploded plates */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-10 sm:inset-14 transition-transform duration-150 ease-out will-change-transform"
              style={{
                transformStyle: 'preserve-3d',
                transform: `rotateX(${rotX}deg) translateZ(${(-depthStepPx * 3.2).toFixed(1)}px)`,
              }}
            >
              <span className="absolute top-0 left-0 w-1.5 h-1.5 rounded-full bg-[#111110]/35" />
              <span className="absolute top-0 right-0 w-1.5 h-1.5 rounded-full bg-[#111110]/35" />
              <span className="absolute bottom-0 left-0 w-1.5 h-1.5 rounded-full bg-[#111110]/35" />
              <span className="absolute bottom-0 right-0 w-1.5 h-1.5 rounded-full bg-[#111110]/35" />
            </div>

            <div
              className="relative inline-grid place-items-center -translate-y-4 transition-transform duration-150 ease-out"
              style={{
                transformStyle: 'preserve-3d',
                transform: `rotateX(${rotX}deg)`,
              }}
            >
              {ROTTEN_LAYERS.map((layer) => {
                const isShown = visible[layer.key];
                const isDimmed = soloLayer !== null && soloLayer !== layer.key;
                const ty = -layer.depth * verticalStepPx;
                const tz = layer.depth * depthStepPx;

                return (
                  <span
                    key={layer.key}
                    aria-hidden={layer.key !== 'regular'}
                    style={{
                      gridArea: '1 / 1',
                      fontFamily: `'${layer.family}', Georgia, serif`,
                      color: layer.color,
                      fontSize: 'clamp(3.6rem, 8.8vw, 8.6rem)',
                      lineHeight: 1,
                      letterSpacing: '0.01em',
                      opacity: !isShown ? 0 : isDimmed ? 0.16 : 1,
                      transform: `translate3d(0, ${ty.toFixed(1)}px, ${tz.toFixed(1)}px)`,
                      textShadow:
                        layer.key === 'extrude' && explodeFactor > 0.1
                          ? '0 16px 28px rgba(16,9,108,0.28)'
                          : 'none',
                    }}
                    className="whitespace-nowrap transition-[transform,opacity] duration-150 ease-out will-change-transform pointer-events-none block"
                  >
                    {text || 'Rotten Banquet'}
                  </span>
                );
              })}
            </div>
          </div>
        </div>

        {/* 7-LAYER CONTROL STRIP (EXACT ORDER #1 TO #7) */}
        <div className="mt-6 grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2">
          {[...ROTTEN_LAYERS].reverse().map((layer) => {
            const isShown = visible[layer.key];
            const isSolo = soloLayer === layer.key;
            return (
              <button
                key={layer.key}
                type="button"
                onClick={() => toggleLayer(layer.key)}
                onMouseEnter={() => setSoloLayer(layer.key)}
                onMouseLeave={() => setSoloLayer(null)}
                className={`p-3 border text-left transition-all cursor-pointer ${
                  isSolo
                    ? 'border-[var(--accent)] bg-[var(--accent-soft)]'
                    : isShown
                      ? 'border-[var(--rule)] bg-[var(--surface)] hover:border-[var(--ink)]'
                      : 'border-[var(--rule)] bg-[var(--canvas)] opacity-45'
                }`}
              >
                <div className="flex items-center justify-between gap-2 mb-1.5">
                  <span className="inline-flex items-center gap-1.5 font-mono-tech text-[10px] text-[var(--ink-muted)]">
                    <span
                      className="w-3 h-3 border border-black/25 inline-block shrink-0"
                      style={{ backgroundColor: layer.color }}
                    />
                    #{layer.order}
                  </span>
                  {isShown ? <Eye size={12} className="text-[var(--ink-muted)]" /> : <EyeOff size={12} className="text-[var(--ink-muted)]" />}
                </div>
                <span className="block text-xs font-medium text-[var(--ink)] truncate">{layer.label}</span>
                <span className="block font-mono-tech text-[10px] text-[var(--ink-muted)] mt-0.5">{layer.color}</span>
              </button>
            );
          })}
        </div>

        {/* SUBQI LAYERED PRODUCT COPY */}
        <div className="mt-8 grid grid-cols-1 md:grid-cols-3 gap-6 pt-8 border-t border-[var(--rule)] text-sm text-[var(--ink-secondary)]">
          <div>
            <h3 className="font-mono-tech text-xs uppercase tracking-wider text-[var(--ink)] mb-2">
              Shared Metrics &amp; Kerning
            </h3>
            <p className="leading-relaxed">
              Every Rotten Banquet layer shares identical advance widths and OpenType kerning tables — stack them in any layout software with zero manual realignment.
            </p>
          </div>
          <div>
            <h3 className="font-mono-tech text-xs uppercase tracking-wider text-[var(--ink)] mb-2">
              100% Editable Vector Effects
            </h3>
            <p className="leading-relaxed">
              Swap headlines, recolor individual bevels, contours, and engraved shadows instantly while keeping crisp live typography for packaging, apparel, and posters.
            </p>
          </div>
          <div>
            <h3 className="font-mono-tech text-xs uppercase tracking-wider text-[var(--ink)] mb-2">
              Ready for Canvas Studio
            </h3>
            <p className="leading-relaxed">
              Commercial licenses unlock all layered cuts directly inside Subqi FontCanvas Studio with instant high-resolution export and chromatic preset stacking.
            </p>
          </div>
        </div>
      </div>
    </section>
  );
};

export default LayeredRottenBanquetSection;
