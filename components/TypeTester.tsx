/**
 * PANDUAN PENGEMBANG (INTERNAL GUIDE):
 * - `RasterMetricTile`: Komponen render piksel kanvas (HTML5 Canvas 2D) untuk menggantikan
 *   eksposur kurva vektor SVG <path> pada tab Glyph Map & Alternate Popover.
 *   Tujuannya mencegah pembajakan/scraping koordinat kurva Bézier master font dari DOM browser.
 */

import React, { useState, useEffect, useRef, useLayoutEffect } from 'react';
import { Link } from 'react-router-dom';
import { AlignLeft, AlignCenter, AlignRight, Grid, ChevronDown, ChevronLeft, ChevronRight, Layers, Plus, Trash2, ArrowUp, ArrowDown, Eye, EyeOff, GripVertical } from 'lucide-react';
import { FontConfig } from '../types';
import opentype from 'opentype.js';
import { loadProtectedFontFace, loadProtectedOpenType, appendMetricProjectionParam, projectGlyphChar } from '../utils/secureFontLoader';
import { useTheme } from '../context/ThemeContext';
import { isFontLayered, resolveDefaultLayerStack, resolveThemeLayerColor } from '../utils/layerColorTheme';
import { getCanvasUrlWithSession } from '../lib/canvasSession';
import { SlotRollText } from './editorial/SlotRollText';

interface RasterMetricTileProps {
  glyphIdx: number;
  size?: number;
  fontObj: any;
  color?: string;
  className?: string;
}

const RasterMetricTile: React.FC<RasterMetricTileProps> = React.memo(({
  glyphIdx,
  size = 24,
  fontObj,
  color,
  className = ""
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !fontObj) return;

    const glyph = fontObj.glyphs?.get(glyphIdx);
    if (!glyph) return;

    const dpr = typeof window !== 'undefined' ? Math.min(window.devicePixelRatio || 2, 2.5) : 2;
    canvas.width = Math.round(size * dpr);
    canvas.height = Math.round(size * dpr);

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.scale(dpr, dpr);

    const unitsPerEm = fontObj.unitsPerEm || 1000;
    const ascender =
      fontObj.tables?.os2?.sTypoAscender ||
      fontObj.tables?.hhea?.ascender ||
      unitsPerEm * 0.8;
    const descender = Math.abs(
      fontObj.tables?.os2?.sTypoDescender ||
      fontObj.tables?.hhea?.descender ||
      unitsPerEm * 0.2
    );
    const metricSpan = Math.max(unitsPerEm, ascender + descender, 1);

    try {
      // Measure actual glyph ink bbox so swashes/descenders/overhangs never clip
      const measurePath = glyph.getPath(0, 0, unitsPerEm);
      const bb = measurePath.getBoundingBox();
      const inkW = Math.max(0, bb.x2 - bb.x1);
      const inkH = Math.max(0, bb.y2 - bb.y1);
      if (inkW === 0 && inkH === 0) return;

      const pad = Math.max(2, size * 0.1);
      const inner = Math.max(4, size - pad * 2);

      // Keep consistent typographic scale for normal glyphs, auto-shrink only if ink exceeds safe box
      const baseScale = (inner * 0.78) / metricSpan;
      const fitScaleX = inkW > 0 ? inner / inkW : Infinity;
      const fitScaleY = inkH > 0 ? inner / inkH : Infinity;
      const finalScale = Math.min(baseScale, fitScaleX, fitScaleY);

      // Horizontally center true ink bbox (handles negative left bearings & right overhangs)
      const xOffset = (size - (bb.x1 + bb.x2) * finalScale) / 2;

      // Start on shared typographic baseline, then clamp vertically inside [pad, size - pad]
      const ascRatio = ascender / Math.max(1, ascender + descender);
      let baselineY = pad + inner * ascRatio;
      const inkTop = baselineY + bb.y1 * finalScale;
      const inkBottom = baselineY + bb.y2 * finalScale;
      if (inkTop < pad) baselineY += pad - inkTop;
      if (inkBottom > size - pad) baselineY -= inkBottom - (size - pad);

      const path = glyph.getPath(xOffset, baselineY, unitsPerEm * finalScale);
      ctx.fillStyle = color || '#000000';
      path.draw(ctx);
      ctx.fill();
    } catch (e) {
      // Ignored
    }
  }, [glyphIdx, size, fontObj, color]);

  return (
    <canvas
      ref={canvasRef}
      style={{ width: `${size}px`, height: `${size}px` }}
      className={`pointer-events-none transition-all ${className}`}
    />
  );
});

interface DnaDropdownOption { value: number; label: string }
interface DnaDropdownProps {
  options: DnaDropdownOption[];
  value?: number | null;
  onSelect: (v: number) => void;
  header?: string;
  align?: 'left' | 'right';
  renderTrigger: (p: { open: boolean; toggle: () => void }) => React.ReactNode;
}

/** Dropdown bergaya DNA toolbar. Otomatis membuka ke atas/bawah sesuai ruang & tidak pernah menutupi toolbar. */
const DnaDropdown: React.FC<DnaDropdownProps> = ({ options, value, onSelect, header, align = 'left', renderTrigger }) => {
  const [open, setOpen] = useState(false);
  const [dir, setDir] = useState<{ up: boolean; maxH: number }>({ up: false, maxH: 260 });
  const wrapRef = useRef<HTMLDivElement | null>(null);

  const toggle = () => {
    if (!open && wrapRef.current) {
      const r = wrapRef.current.getBoundingClientRect();
      const root = wrapRef.current.closest('[data-tt-root]');
      const bar = root?.querySelector('[data-tt-toolbar]') as HTMLElement | null;
      const barBottom = bar ? Math.max(0, bar.getBoundingClientRect().bottom) : 0;
      const below = window.innerHeight - r.bottom - 12;
      const above = r.top - barBottom - 8;
      const up = below < 220 && above > below;
      setDir({ up, maxH: Math.max(120, Math.min(300, up ? above : below)) });
    }
    setOpen(o => !o);
  };

  return (
    <div className="relative inline-block" ref={wrapRef}>
      {renderTrigger({ open, toggle })}
      {open && (
        <>
          <div className="fixed inset-0 z-[110]" onClick={() => setOpen(false)} />
          <div
            className={`absolute ${dir.up ? 'bottom-full mb-1' : 'top-full mt-1'} ${align === 'right' ? 'right-0' : 'left-0'} z-[120] min-w-[11rem] overflow-y-auto custom-scrollbar bg-[var(--surface-opaque)] backdrop-blur-xl border border-[var(--rule)] shadow-2xl divide-y divide-[var(--rule)]`}
            style={{ maxHeight: dir.maxH }}
          >
            {header && (
              <div className="sticky top-0 px-4 py-2 font-mono-tech text-[10px] font-semibold uppercase tracking-widest text-[var(--ink-muted)] bg-[var(--surface-subtle-opaque)] border-b border-[var(--rule)]">
                {header}
              </div>
            )}
            {options.map(o => (
              <button
                key={o.value}
                type="button"
                onClick={() => { onSelect(o.value); setOpen(false); }}
                className={`w-full text-left px-4 py-2.5 font-mono-tech text-[11px] font-semibold uppercase tracking-wider transition-colors block cursor-pointer ${
                  value === o.value
                    ? 'bg-[var(--accent)] !text-[var(--on-accent)]'
                    : 'text-[var(--ink)] hover:bg-[var(--surface-subtle)] hover:text-[var(--accent)]'
                }`}
              >
                {o.label}
              </button>
            ))}
          </div>
        </>
      )}
    </div>
  );
};

interface TypeTesterProps {
  config: FontConfig & { 
    metadata?: { 
      primary_font_index?: number;
      is_layered?: boolean;
      layer_font_indices?: number[];
    } 
  };
  defaultText?: string;
  isEven?: boolean;
}

interface FontLayerItem {
  id: string;
  fontIndex: number;
  isInverted: boolean;
  isVisible: boolean;
  color?: string;
}

interface AlternateGlyph {
  char: string;
  glyphIndex: number;
  featureTag: string;
}

const TypeTester: React.FC<TypeTesterProps> = ({ 
  config, 
  defaultText = "One morning, when Gregor Samsa woke from troubled dreams, he found himself transformed in his bed into a horrible vermin.",
  isEven = true 
}) => {
  const [text, setText] = useState(config.randomText || defaultText);
  const [charOverrides, setCharOverrides] = useState<Record<number, string>>({});
  const [glyphOverrides, setGlyphOverrides] = useState<Record<number, number>>({});
  const [fontSize, setFontSize] = useState(64);
  const [align, setAlign] = useState<'left' | 'center' | 'right'>('left');
  
  const { dark } = useTheme();
  const [userEditedLayerColors, setUserEditedLayerColors] = useState(false);

  // Fitur Layered — default ON untuk font layered, mengikuti default_layer_stack dari Admin + Smart Dark/Light Color
  const isLayeredSupported = isFontLayered(config);
  const [isLayeredMode, setIsLayeredMode] = useState<boolean>(isLayeredSupported);
  const buildInitialLayers = (isDarkTheme: boolean): FontLayerItem[] => {
    const resolved = resolveDefaultLayerStack(config, isDarkTheme);
    if (resolved.length > 0) {
      return resolved.map((item, idx) => ({
        id: `layer-init-${item.fontIndex}-${idx}`,
        fontIndex: item.fontIndex,
        isInverted: false,
        isVisible: true,
        color: item.color,
      }));
    }
    return [
      { id: 'layer-top', fontIndex: config.metadata?.primary_font_index || 0, isInverted: false, isVisible: true, color: isDarkTheme ? '#f2f0ea' : '#111110' },
      ...(Array.isArray(config.font_files) && config.font_files.length > 1
        ? [{ id: 'layer-bottom', fontIndex: (config.metadata?.primary_font_index || 0) === 0 ? 1 : 0, isInverted: false, isVisible: true, color: '#4d88ff' }]
        : [])
    ];
  };
  const [layers, setLayers] = useState<FontLayerItem[]>(() => buildInitialLayers(dark));

  // Smart Dark/Light Mode Color Sync untuk layer default (jika user belum override warna manual)
  useEffect(() => {
    if (!isLayeredSupported || userEditedLayerColors) return;
    const resolved = resolveDefaultLayerStack(config, dark);
    if (resolved.length === 0) return;
    setLayers((prev) =>
      prev.map((layer, idx) => {
        const preset = resolved[idx];
        if (!preset || preset.fontIndex !== layer.fontIndex) {
          return { ...layer, color: resolveThemeLayerColor(layer.color || '#f2f0ea', dark) };
        }
        return { ...layer, color: preset.color };
      })
    );
  }, [dark, isLayeredSupported, userEditedLayerColors, config]);
  const [draggedLayerIdx, setDraggedLayerIdx] = useState<number | null>(null);
  const [isAddLayerOpen, setIsAddLayerOpen] = useState(false);

  const layerContainerRefs = useRef<Record<string, HTMLDivElement | null>>({});
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);

  const [detectedGlyphs, setDetectedGlyphs] = useState<any[]>([]); 
  const [filteredGlyphs, setFilteredGlyphs] = useState<any[]>([]); 
  const [isLoadingGlyphs, setIsLoadingGlyphs] = useState(false);
  const [detectedAxes, setDetectedAxes] = useState<any[]>([]);
  const [axesValues, setAxesValues] = useState<Record<string, number>>({});
  
  const [activeStyleIndex, setActiveStyleIndex] = useState(config.metadata?.primary_font_index || 0);
  const inferStyleLabelFromFilename = (file: string, fontName: string, idx: number): string => {
    const clean = String(file || '')
      .split('/')
      .pop()
      ?.replace(/^(?:\d{10,}-|ingest-[a-f0-9-]{36}-)/i, '')
      .replace(/\.[^/.]+$/, '') || '';
    const escaped = String(fontName || '').replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const stripped = escaped
      ? clean.replace(new RegExp(`^${escaped}[-_\\s]*`, 'i'), '').trim()
      : clean;
    const spaced = (stripped || clean)
      .replace(/[_-]+/g, ' ')
      .replace(/([a-z])([A-Z])/g, '$1 $2')
      .trim();
    return spaced || `Style ${String(idx + 1).padStart(2, '0')}`;
  };

  const [detectedStyleNames, setDetectedStyleNames] = useState<Record<number, string>>(() => {
    const files = Array.isArray(config.font_files) ? config.font_files : [];
    const initial: Record<number, string> = {};
    files.forEach((f, idx) => {
      initial[idx] = inferStyleLabelFromFilename(f, config.name, idx);
    });
    return initial;
  });
  const [loadedFontFamilies, setLoadedFontFamilies] = useState<Record<number, boolean>>({});

  const [activeFeatures, setActiveFeatures] = useState<Record<string, boolean>>({});
  const [dynamicFeatures, setDynamicFeatures] = useState<{ tag: string; name: string }[]>([]);
  
  const [lineHeight, setLineHeight] = useState(1.1);
  const [letterSpacing, setLetterSpacing] = useState(0);
  
  const [isMobile, setIsMobile] = useState(() => 
    typeof window !== 'undefined' ? window.innerWidth < 640 : false
  );
  const [mapPage, setMapPage] = useState(0);
  const [selectedMapGlyphIndex, setSelectedMapGlyphIndex] = useState<number | null>(null);
  const [mapGridSize, setMapGridSize] = useState(() => 
    typeof window !== 'undefined' && window.innerWidth < 640 ? 8 : 10
  );
  const [hoveredGlyphIdx, setHoveredGlyphIdx] = useState<number | null>(null);
  const [themeTick, setThemeTick] = useState(0);

  // Glyph map: saat Layered Mode ON, prioritaskan style Regular/Base agar jelas terbaca (bukan layer efek tipis seperti Inner Highlight);
  // saat Layered Mode OFF, ikuti style aktif yang dipilih user di TypeTester.
  const layeredRegularIndex = React.useMemo(() => {
    const files: string[] = Array.isArray(config.font_files) ? config.font_files : [];
    const EFFECT_RE = /(engraved|highlight|contour|outline|extrude|shadow|inline|bevel|shade|gradient|accent|3d|drop)/i;
    const REGULAR_RE = /(regular|base|solid|roman|normal|book)/i;
    const regIdx = files.findIndex((f, i) => {
      const hint = `${f || ''} ${detectedStyleNames[i] || ''}`;
      return REGULAR_RE.test(hint) && !EFFECT_RE.test(hint);
    });
    if (regIdx !== -1) return regIdx;
    const nonEffectIdx = files.findIndex((f, i) => {
      const hint = `${f || ''} ${detectedStyleNames[i] || ''}`;
      return !EFFECT_RE.test(hint);
    });
    if (nonEffectIdx !== -1) return nonEffectIdx;
    const pIdx = Number(config.metadata?.primary_font_index);
    if (Number.isInteger(pIdx) && pIdx >= 0 && pIdx < files.length) return pIdx;
    return layers[0]?.fontIndex ?? 0;
  }, [config.font_files, config.metadata?.primary_font_index, detectedStyleNames, layers]);

  const glyphSourceIndex = isLayeredMode ? layeredRegularIndex : activeStyleIndex;

  // Warna kanvas glyph harus nilai konkret: baca dari CSS variable tema aktif
  useEffect(() => {
    if (typeof MutationObserver === 'undefined' || typeof document === 'undefined') return;
    const mo = new MutationObserver(() => setThemeTick(t => t + 1));
    const opts = { attributes: true, attributeFilter: ['class', 'data-theme', 'style'] };
    mo.observe(document.documentElement, opts);
    mo.observe(document.body, opts);
    return () => mo.disconnect();
  }, []);
  void themeTick;
  const cssVar = (name: string, fallback: string) => {
    if (typeof document === 'undefined') return fallback;
    return getComputedStyle(document.body).getPropertyValue(name).trim() || fallback;
  };

  const [isDropdownOpen, setIsDropdownOpen] = useState(false);
  const [isSizeDropdownOpen, setIsSizeDropdownOpen] = useState(false);
  const PRESET_SIZES = [12, 14, 16, 18, 20, 24, 32, 36, 48, 64, 72, 96, 120, 144, 200];
  const styleDropdownRef = useRef<HTMLDivElement>(null);
  const sizeDropdownRef = useRef<HTMLDivElement>(null);

  const testerId = useRef(`tt-${Math.random().toString(36).substring(2, 9)}`).current;

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (styleDropdownRef.current && !styleDropdownRef.current.contains(event.target as Node)) {
        setIsDropdownOpen(false);
      }
      if (sizeDropdownRef.current && !sizeDropdownRef.current.contains(event.target as Node)) {
        setIsSizeDropdownOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  // Alternates State Cache
  const [loadedFontObj, setLoadedFontObj] = useState<opentype.Font | null>(null);
  const [loadedFontsMap, setLoadedFontsMap] = useState<Record<number, opentype.Font>>({});
  const [popoverPos, setPopoverPos] = useState<{ x: number; y: number } | null>(null);
  const [alternateGlyphs, setAlternateGlyphs] = useState<AlternateGlyph[]>([]);
  const [selectedCharIndex, setSelectedCharIndex] = useState<number | null>(null);
  const [cursorPos, setCursorPos] = useState<number | null>(null);
  const [isFocused, setIsFocused] = useState(false);
  const [caretCoords, setCaretCoords] = useState<{ left: number; top: number; height: number } | null>(null);
  const [selectionRange, setSelectionRange] = useState<{ start: number; end: number } | null>(null);
  const isDraggingSelection = useRef(false);
  const dragAnchorIdx = useRef<number | null>(null);
  const hasRandomizedPreset = useRef(false);
  const scrollContainerRef = useRef<HTMLDivElement | null>(null);

  const updateCaretPosition = (pos: number | null) => {
    if (pos === null || !textareaRef.current || !scrollContainerRef.current) {
      setCaretCoords(null);
      return;
    }
    const container = scrollContainerRef.current;
    const containerRect = container.getBoundingClientRect();

    if (pos >= text.length && text.length > 0) {
      const lastSpan = document.getElementById(`char-span-${testerId}-${text.length - 1}`);
      if (lastSpan) {
        const r = lastSpan.getBoundingClientRect();
        setCaretCoords({
          left: r.right - containerRect.left + container.scrollLeft,
          top: r.top - containerRect.top + container.scrollTop,
          height: r.height || fontSize * lineHeight
        });
        return;
      }
    }

    const currentSpan = document.getElementById(`char-span-${testerId}-${pos}`);
    if (currentSpan) {
      const r = currentSpan.getBoundingClientRect();
      setCaretCoords({
        left: r.left - containerRect.left + container.scrollLeft,
        top: r.top - containerRect.top + container.scrollTop,
        height: r.height || fontSize * lineHeight
      });
    } else {
      const firstSpan = document.getElementById(`char-span-${testerId}-0`);
      if (firstSpan) {
        const r = firstSpan.getBoundingClientRect();
        setCaretCoords({
          left: r.left - containerRect.left + container.scrollLeft,
          top: r.top - containerRect.top + container.scrollTop,
          height: r.height || fontSize * lineHeight
        });
      }
    }
  };

  const FEATURE_NAMES: Record<string, string> = {
    liga: 'Standard Ligatures',
    dlig: 'Discretionary Lig',
    calt: 'Contextual Alt',
    salt: 'Stylistic Alt',
    swsh: 'Swash',
    titl: 'Titling Alt'
  };

  const ALLOWED_TAGS = new Set([
    'liga', 'dlig', 'calt', 'salt', 'swsh', 'titl',
    ...Array.from({ length: 20 }, (_, i) => `ss${String(i + 1).padStart(2, '0')}`) 
  ]);

  const rowsPerPage = isMobile 
    ? (mapGridSize <= 6 ? 5 : mapGridSize <= 8 ? 6 : 7) 
    : (mapGridSize === 10 ? 4 : mapGridSize === 20 ? 6 : 8);
  const glyphsPerPage = mapGridSize * rowsPerPage;
  const totalPages = Math.max(1, Math.ceil(filteredGlyphs.length / glyphsPerPage));
  const gridOptions = isMobile ? [6, 8, 10] : [10, 20, 30];
  const currentGlyphSize = isMobile
    ? (mapGridSize <= 6 ? 36 : mapGridSize <= 8 ? 26 : 20)
    : (mapGridSize === 10 ? 56 : mapGridSize === 20 ? 30 : 18);

  const availableLayerIndices: number[] = React.useMemo(() => {
    if (!Array.isArray(config.font_files)) return [];
    if (config.metadata?.layer_font_indices && config.metadata.layer_font_indices.length > 0) {
      return config.metadata.layer_font_indices;
    }
    return config.font_files.map((_, idx) => idx);
  }, [config.font_files, config.metadata?.layer_font_indices]);

  // Reset scroll sync
  useEffect(() => {
    if (textareaRef.current) {
      textareaRef.current.scrollTop = 0;
      textareaRef.current.scrollLeft = 0;
    }
    Object.values(layerContainerRefs.current).forEach((el) => {
      if (el) {
        el.scrollTop = 0;
        el.scrollLeft = 0;
      }
    });
  }, [isLayeredMode]);

  useLayoutEffect(() => {
    if (!textareaRef.current) return;
    const currentTop = textareaRef.current.scrollTop;
    const currentLeft = textareaRef.current.scrollLeft;

    Object.values(layerContainerRefs.current).forEach((el) => {
      if (el) {
        el.scrollTop = currentTop;
        el.scrollLeft = currentLeft;
      }
    });
  }, [layers]);

  useEffect(() => {
    const files = Array.isArray(config.font_files) ? config.font_files : [];
    if (files.length === 0) return;

    const configAny = config as any;
    const version = new Date(configAny.updated_at || configAny.created_at || Date.now()).getTime();

    // 1. PRIORITAS UTAMA: Muat style yang sedang aktif langsung agar teks instan muncul
    const loadStyle = (index: number) => {
      const file = files[index];
      if (!file) return;
      const baseUrl = file.startsWith('http') || file.startsWith('/') ? file : `/api/fonts/${file}?v=s4_${version}`;
      const url = appendMetricProjectionParam(baseUrl, file);
      const fontNameIdentifier = `${config.name}-${index}`;

      loadProtectedFontFace(fontNameIdentifier, url)
        .then(() => setLoadedFontFamilies(prev => (prev[index] ? prev : { ...prev, [index]: true })))
        .catch((err) => {
          console.error(err);
          setLoadedFontFamilies(prev => (prev[index] ? prev : { ...prev, [index]: true }));
        });

      if (detectedStyleNames[index] && loadedFontsMap[index]) return;

      loadProtectedOpenType(url).then((font) => {
        if (font) {
          const names = font.names as any;
          const isVariable = font.tables.fvar?.axes?.length > 0;
          const detectedName = names.preferredSubfamily?.en || names.fontSubfamily?.en;
          const styleName = isVariable ? "Variable" : detectedName;

          if (styleName) {
            setDetectedStyleNames(prev => ({ ...prev, [index]: styleName }));
          }
          setLoadedFontsMap(prev => ({ ...prev, [index]: font }));
        }
      }).catch((err) => console.error("Error loading protected font with opentype:", err));
    };

    loadStyle(activeStyleIndex);

    // 2. LAZY LOAD: Prefetch style sekunder cepat agar perpindahan dropdown instan di RAM
    const idleTimer = setTimeout(() => {
      files.forEach((_, idx) => {
        if (idx !== activeStyleIndex) {
          loadStyle(idx);
        }
      });
    }, isLayeredMode ? 80 : 350);

    return () => clearTimeout(idleTimer);
  }, [config.font_files, activeStyleIndex, isLayeredMode]);

  useEffect(() => { setMapPage(0); setSelectedMapGlyphIndex(null); setHoveredGlyphIdx(null); }, [glyphSourceIndex]);

  useEffect(() => {
    let targetFile = '';
    const files = Array.isArray(config.font_files) && config.font_files.length > 0 
      ? config.font_files 
      : (config.file_url ? [config.file_url] : (config.file ? [config.file] : []));

    if (files[glyphSourceIndex]) {
      const f = files[glyphSourceIndex];
      const configAny = config as any;
      const version = new Date(configAny.updated_at || configAny.created_at || Date.now()).getTime();
      const baseTargetFile = f.startsWith('http') || f.startsWith('/') ? f : `/api/fonts/${f}?v=s4_${version}`;
      targetFile = appendMetricProjectionParam(baseTargetFile, f);
    }
    if (!targetFile) return;

    setIsLoadingGlyphs(true);
    
    loadProtectedOpenType(targetFile).then((font) => {
      setIsLoadingGlyphs(false);
      if (!font) return;

      setLoadedFontObj(font);
      const names = font.names as any;
      const isVariable = font.tables.fvar?.axes?.length > 0;
      const detectedName = names.preferredSubfamily?.en || names.fontSubfamily?.en;
      const rawStyleName = isVariable ? "Variable" : detectedName;
      
      if (rawStyleName) {
        setDetectedStyleNames(prev => ({ ...prev, [glyphSourceIndex]: rawStyleName }));
      }

      const glyphs = [];
      for (let i = 0; i < font.glyphs.length && i < 2500; i++) { 
        const glyph = font.glyphs.get(i);
        if (!glyph) continue;
        if (glyph.name === '.notdef' && (!glyph.path || glyph.path.commands.length === 0)) continue;

        glyphs.push({ 
          index: i, 
          char: glyph.unicode ? String.fromCharCode(glyph.unicode) : '', 
          unicode: glyph.unicode,
          name: glyph.name || `glyph_${i}`
        });
      }
      setDetectedGlyphs(glyphs);
      setFilteredGlyphs(glyphs); 

      if (font.tables.fvar?.axes?.length > 0) {
        const autoAxes = font.tables.fvar.axes.map((axis: any) => ({
          tag: axis.tag,
          name: axis.name?.en || axis.tag,
          min: axis.minValue, max: axis.maxValue, default: axis.defaultValue
        }));
        setDetectedAxes(autoAxes);
        const vals: Record<string, number> = {};
        autoAxes.forEach((axis: any) => vals[axis.tag] = axis.default);
        setAxesValues(prev => ({ ...prev, ...vals }));
      } else {
        setDetectedAxes([]);
      }

      const foundTags = new Set<string>();
      if (font.tables.gsub?.features) {
        font.tables.gsub.features.forEach((f: any) => {
          if (f.tag && ALLOWED_TAGS.has(f.tag)) foundTags.add(f.tag);
        });
      }

      setDynamicFeatures(Array.from(foundTags).sort().map(tag => ({
        tag, name: FEATURE_NAMES[tag] || (tag.startsWith('ss') ? `Stylistic Set ${parseInt(tag.slice(2))}` : tag.toUpperCase())
      })));

      setActiveFeatures({});
      setPopoverPos(null);
      setSelectedCharIndex(null);
    }).catch((err) => {
      setIsLoadingGlyphs(false);
      console.error("Failed to load active font glyphs/axes:", err);
    });
  }, [config, glyphSourceIndex]);

  useEffect(() => {
    setFilteredGlyphs(detectedGlyphs); 
  }, [detectedGlyphs]);

  useEffect(() => {
    const handleResize = () => {
      const mobile = window.innerWidth < 640;
      setIsMobile(mobile);
      if (mobile) {
        setMapGridSize(prev => (prev > 10 ? 8 : prev < 6 ? 6 : prev));
      }
    };
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  // Alternate Selection Logic
  const handleTextSelect = () => {
    if (!textareaRef.current || !loadedFontObj) {
      setPopoverPos(null);
      setSelectedCharIndex(null);
      return;
    }

    const el = textareaRef.current;
    const start = el.selectionStart;
    const end = el.selectionEnd;

    if (start === end || end - start !== 1) {
      setPopoverPos(null);
      setSelectedCharIndex(null);
      return;
    }

    const targetChar = text.charAt(start);
    if (!targetChar || targetChar === '\n' || targetChar === ' ') {
      setPopoverPos(null);
      setSelectedCharIndex(null);
      return;
    }

    const activeFiles = Array.isArray(config.font_files) && config.font_files.length > 0
      ? config.font_files
      : (config.file_url ? [config.file_url] : (config.file ? [config.file] : []));
    const activeFile = activeFiles[activeStyleIndex] || activeFiles[0];
    let glyphIndex = loadedFontObj.charToGlyphIndex(projectGlyphChar(targetChar, activeFile));
    if (!glyphIndex) {
      setPopoverPos(null);
      setSelectedCharIndex(null);
      return;
    }

    const alternates: AlternateGlyph[] = [];
    const gsub = loadedFontObj.tables.gsub;

    if (gsub && gsub.features && gsub.lookups) {
      gsub.features.forEach((featureRecord: any) => {
        featureRecord.feature.lookupListIndexes.forEach((lookupIndex: number) => {
          const lookup = gsub.lookups[lookupIndex];
          if (!lookup || !lookup.subtables) return;
          
          if (lookup.lookupType !== 1 && lookup.lookupType !== 3) return;

          lookup.subtables.forEach((subtable: any) => {
            try {
              let covIdx = -1;
              const cov = subtable.coverage;
              if (!cov) return;

              if (cov.format === 2 && Array.isArray(cov.ranges)) {
                const range = cov.ranges.find((r: any) => glyphIndex >= r.start && glyphIndex <= r.end);
                if (range) covIdx = range.index + (glyphIndex - range.start);
              } else if (Array.isArray(cov.glyphs)) {
                covIdx = cov.glyphs.indexOf(glyphIndex);
              } else if (Array.isArray(cov)) {
                covIdx = cov.indexOf(glyphIndex);
              }
              
              if (covIdx === -1) return;

              let extractedIndices: number[] = [];

              if (lookup.lookupType === 1) {
                if (subtable.deltaGlyphId !== undefined) {
                  extractedIndices.push((glyphIndex + subtable.deltaGlyphId) % 65536);
                } else if (Array.isArray(subtable.substitute)) {
                  extractedIndices.push(subtable.substitute[covIdx]);
                }
              } else if (lookup.lookupType === 3) {
                const altSets = subtable.alternateSets || subtable.alternates || [];
                const targetSet = altSets[covIdx];
                if (targetSet) {
                  if (Array.isArray(targetSet)) {
                    extractedIndices.push(...targetSet);
                  } else if (Array.isArray(targetSet.alternateGlyphs)) {
                    extractedIndices.push(...targetSet.alternateGlyphs);
                  } else if (Array.isArray(targetSet.alternates)) {
                    extractedIndices.push(...targetSet.alternates);
                  } else if (Array.isArray(targetSet.glyphs)) {
                    extractedIndices.push(...targetSet.glyphs);
                  }
                }
              }

             extractedIndices.forEach((altIdx: any, idxInFeature: number) => {
                const numIdx = Number(altIdx);
                if (isNaN(numIdx) || numIdx === glyphIndex || numIdx === 0) return;
                
                const targetGlyph = loadedFontObj.glyphs.get(numIdx);
                if (!targetGlyph) return;

                const charStr = targetGlyph.unicode 
                  ? String.fromCharCode(targetGlyph.unicode) 
                  : targetChar;

                const rawTag = featureRecord.tag === 'aalt' ? 'salt' : featureRecord.tag;
                // Jika fitur mendukung multi-varian, sertakan nomor urutannya ("salt" 1, "salt" 2, dst.)
                const effectiveTagWithIndex = (rawTag === 'salt' || rawTag === 'swsh') 
                  ? `"${rawTag}" ${idxInFeature + 1}`
                  : `"${rawTag}" 1`;

                // KUNCI: Cegah duplikasi murni berdasarkan glyphIndex
                if (!alternates.some(a => a.glyphIndex === numIdx)) {
                  alternates.push({ 
                    char: charStr, 
                    glyphIndex: numIdx, 
                    featureTag: effectiveTagWithIndex 
                  });
                }
              });
            } catch (e) {
              // silent catch
            }
          });
        });
      });
    }

    if (alternates.length > 0) {
      setSelectedCharIndex(start);
      let posX = 24;
      let posY = 16;
      const targetCharEl = document.getElementById(`char-span-${testerId}-${start}`);
      if (targetCharEl && textareaRef.current) {
        const containerRect = textareaRef.current.getBoundingClientRect();
        const charRect = targetCharEl.getBoundingClientRect();
        posX = charRect.left - containerRect.left;
        posY = charRect.top - containerRect.top;
      }
      setPopoverPos({ x: posX, y: posY });
      setAlternateGlyphs(alternates);
    } else {
      setPopoverPos(null);
      setSelectedCharIndex(null);
    }
  };


  const applyAlternate = (alt: AlternateGlyph) => {
    if (selectedCharIndex === null) return;

    if (!alt.glyphIndex || alt.glyphIndex === 0) {
      setGlyphOverrides(prev => {
        const next = { ...prev };
        delete next[selectedCharIndex];
        return next;
      });
      setCharOverrides(prev => {
        const next = { ...prev };
        delete next[selectedCharIndex];
        return next;
      });
    } else {
      setGlyphOverrides(prev => ({
        ...prev,
        [selectedCharIndex]: alt.glyphIndex
      }));
      setCharOverrides(prev => ({
        ...prev,
        [selectedCharIndex]: alt.featureTag || 'salt'
      }));
    }

    setPopoverPos(null);
    setSelectedCharIndex(null);
  };

  // Canvas Raster Tile Builder (Replaces exposed SVG vectors with secure pixel canvas)
  const renderGlyphSvg = (glyphIdx: number, size: number = 24, color: string = '#000000') => {
    if (!loadedFontObj) return null;
    const glyph = loadedFontObj.glyphs.get(glyphIdx);
    if (!glyph) return null;

    return (
      <RasterMetricTile
        glyphIdx={glyphIdx}
        size={size}
        fontObj={loadedFontObj}
        color={color}
      />
    );
  };

  const renderInlineGlyphSvg = (glyphIdx: number, targetSize: number, fontIdx: number) => {
    const targetFontObj = loadedFontsMap[fontIdx] || loadedFontObj;
    if (!targetFontObj) return null;

    const glyph = targetFontObj.glyphs.get(glyphIdx);
    if (!glyph) return null;

    const unitsPerEm = targetFontObj.unitsPerEm || 1000;
    const ascender = targetFontObj.tables.os2?.sTypoAscender || targetFontObj.tables.hhea?.ascender || (unitsPerEm * 0.8);
    const descender = Math.abs(targetFontObj.tables.os2?.sTypoDescender || targetFontObj.tables.hhea?.descender || (unitsPerEm * 0.2));
    const totalHeight = ascender + descender;

    const scale = targetSize / unitsPerEm;
    const advanceWidth = (glyph.advanceWidth || unitsPerEm * 0.6) * scale;
    const svgHeight = totalHeight * scale;
    const baselineY = ascender * scale;

    try {
      const pathData = glyph.getPath(0, baselineY, targetSize).toPathData(2);
      return (
        <span 
          className="inline relative pointer-events-none select-none"
          style={{ 
            display: 'inline-block',
            width: `${advanceWidth}px`, 
            height: 0,
            lineHeight: 0,
            verticalAlign: 'baseline'
          }}
        >
          <svg 
            style={{ 
              width: `${advanceWidth}px`, 
              height: `${svgHeight}px`,
              position: 'absolute',
              top: `-${baselineY}px`,
              left: 0,
              overflow: 'visible'
            }} 
            viewBox={`0 0 ${advanceWidth} ${svgHeight}`} 
            className="fill-current pointer-events-none"
          >
            <path d={pathData} />
          </svg>
        </span>
      );
    } catch (e) {
      return null;
    }
  };

  const toggleFeature = (tag: string) => {
    setActiveFeatures(prev => ({ ...prev, [tag]: !prev[tag] }));
  };

  // Setup Styles and Typography Settings
  const globalActiveFeatureString = Object.entries(activeFeatures)
    .filter(([_, on]) => on)
    .map(([t]) => `"${t}" 1`)
    .join(', ') || 'normal';

  const fontVariationSettings = Object.entries(axesValues).map(([t, v]) => `"${t}" ${v}`).join(', ');

  const activeTextareaFontIndex = isLayeredMode 
    ? (layers[0]?.fontIndex ?? config.metadata?.primary_font_index ?? 0)
    : activeStyleIndex;

  const commonFontStyle = {
    fontFamily: `"${config.name}-${activeTextareaFontIndex}"`,
    fontVariationSettings: fontVariationSettings || undefined,
  };

  const activeAxes = detectedAxes.length > 0 ? detectedAxes : config.axes;
  const hasAxes = activeAxes && activeAxes.length > 0;
  const hasFeatures = dynamicFeatures.length > 0;

  // Layer Helpers
  const addSpecificLayer = (fontIndex: number) => {
    const COLOR_PALETTE = ['#000000', '#555555', '#888888', '#aaaaaa'];
    const assignedColor = COLOR_PALETTE[layers.length % COLOR_PALETTE.length];
    const newLayer: FontLayerItem = {
      id: `layer-${Date.now()}`,
      fontIndex: fontIndex,
      isInverted: false,
      isVisible: true,
      color: assignedColor
    };
    setLayers(prev => [...prev, newLayer]);
    setIsAddLayerOpen(false);
  };
  const removeLayer = (id: string) => {
    if (layers.length <= 1) return;
    setLayers(prev => prev.filter(l => l.id !== id));
  };
  const moveLayer = (index: number, direction: 'up' | 'down') => {
    const targetIndex = direction === 'up' ? index - 1 : index + 1;
    if (targetIndex < 0 || targetIndex >= layers.length) return;
    const next = [...layers];
    const item = next[index];
    next[index] = next[targetIndex];
    next[targetIndex] = item;
    setLayers(next);
  };
  const toggleLayerVisibility = (id: string) => {
    setLayers(prev => prev.map(l => l.id === id ? { ...l, isVisible: !l.isVisible } : l));
  };
  const changeLayerFont = (id: string, fontIndex: number) => {
    setLayers(prev => prev.map(l => l.id === id ? { ...l, fontIndex } : l));
  };
  const changeLayerColor = (id: string, color: string) => {
    setUserEditedLayerColors(true);
    setLayers(prev => prev.map(l => l.id === id ? { ...l, color } : l));
  };

  const handleScrollSync = (e: React.UIEvent<HTMLTextAreaElement>) => {
    const { scrollTop, scrollLeft } = e.currentTarget;
    Object.values(layerContainerRefs.current).forEach((el) => {
      if (el) {
        el.scrollTop = scrollTop;
        el.scrollLeft = scrollLeft;
      }
    });
  };

  const handleMasterScroll = (e: React.UIEvent<HTMLDivElement>) => {
    const { scrollTop, scrollLeft } = e.currentTarget;

    if (textareaRef.current) {
      textareaRef.current.scrollTop = scrollTop;
      textareaRef.current.scrollLeft = scrollLeft;
    }

    Object.values(layerContainerRefs.current).forEach((el) => {
      if (el) {
        el.scrollTop = scrollTop;
        el.scrollLeft = scrollLeft;
      }
    });

    if (cursorPos !== null) {
      updateCaretPosition(cursorPos);
    }
  };

  // Rendering Helper for Overlays
  const checkAlternatesForChar = (index: number) => {
    if (!loadedFontObj) return;
    const targetChar = text.charAt(index);
    if (!targetChar || targetChar === '\n' || targetChar === ' ') {
      setPopoverPos(null);
      setSelectedCharIndex(null);
      return;
    }

    const activeFiles = Array.isArray(config.font_files) && config.font_files.length > 0
      ? config.font_files
      : (config.file_url ? [config.file_url] : (config.file ? [config.file] : []));
    const activeFile = activeFiles[activeStyleIndex] || activeFiles[0];
    const glyphIndex = loadedFontObj.charToGlyphIndex(projectGlyphChar(targetChar, activeFile));
    if (!glyphIndex) {
      setPopoverPos(null);
      setSelectedCharIndex(null);
      return;
    }

    const alternates: AlternateGlyph[] = [];
    const gsub = loadedFontObj.tables.gsub;

    if (gsub && gsub.features && gsub.lookups) {
      const altFeatureTags = [
        'salt', 'swsh', 'titl', 'calt', 'dlig',
        ...Array.from({ length: 20 }, (_, i) => `ss${String(i + 1).padStart(2, '0')}`)
      ];
      
      gsub.features.forEach((featureRecord: any) => {
        if (!altFeatureTags.includes(featureRecord.tag)) return;

        featureRecord.feature.lookupListIndexes?.forEach((lookupIndex: number) => {
          const lookup = gsub.lookups[lookupIndex];
          if (!lookup || !lookup.subtables) return;
          if (lookup.lookupType !== 1 && lookup.lookupType !== 3) return;

          lookup.subtables.forEach((subtable: any) => {
            try {
              let covIdx = -1;
              const cov = subtable.coverage;
              if (!cov) return;

              if (cov.format === 2 && Array.isArray(cov.ranges)) {
                const range = cov.ranges.find((r: any) => glyphIndex >= r.start && glyphIndex <= r.end);
                if (range) covIdx = range.index + (glyphIndex - range.start);
              } else if (Array.isArray(cov.glyphs)) {
                covIdx = cov.glyphs.indexOf(glyphIndex);
              } else if (Array.isArray(cov)) {
                covIdx = cov.indexOf(glyphIndex);
              }
              
              if (covIdx === -1) return;

              let extractedIndices: number[] = [];
              if (lookup.lookupType === 1) {
                if (subtable.deltaGlyphId !== undefined) {
                  extractedIndices.push((glyphIndex + subtable.deltaGlyphId) % 65536);
                } else if (Array.isArray(subtable.substitute)) {
                  const targetSub = subtable.substitute[covIdx];
                  if (targetSub !== undefined) extractedIndices.push(targetSub);
                }
              } else if (lookup.lookupType === 3) {
                const altSets = subtable.alternateSets || subtable.alternateSet || subtable.alternates || [];
                const targetSet = altSets[covIdx];
                if (targetSet) {
                  if (Array.isArray(targetSet)) {
                    extractedIndices.push(...targetSet);
                  } else if (Array.isArray(targetSet.alternateGlyphs)) {
                    extractedIndices.push(...targetSet.alternateGlyphs);
                  } else if (Array.isArray(targetSet.alternates)) {
                    extractedIndices.push(...targetSet.alternates);
                  } else if (Array.isArray(targetSet.glyphs)) {
                    extractedIndices.push(...targetSet.glyphs);
                  }
                }
              }

              extractedIndices.forEach((altIdx: any) => {
                const numIdx = Number(altIdx);
                if (isNaN(numIdx) || numIdx === glyphIndex || numIdx === 0) return;
                
                const targetGlyph = loadedFontObj.glyphs.get(numIdx);
                if (!targetGlyph) return;

                const charStr = targetGlyph.unicode 
                  ? String.fromCharCode(targetGlyph.unicode) 
                  : targetChar;

                // KUNCI: Cegah duplikasi murni berdasarkan glyphIndex
                if (!alternates.some(a => a.glyphIndex === numIdx)) {
                  alternates.push({ char: charStr, glyphIndex: numIdx, featureTag: featureRecord.tag });
                }
              });
            } catch (e) {}
          });
        });
      });
    }

    if (alternates.length > 0) {
      setSelectedCharIndex(index);
      let posX = 24;
      let posY = 16;
      const targetCharEl = document.getElementById(`char-span-${testerId}-${index}`);
      if (targetCharEl && textareaRef.current) {
        const containerRect = textareaRef.current.getBoundingClientRect();
        const charRect = targetCharEl.getBoundingClientRect();
        posX = charRect.left - containerRect.left;
        posY = charRect.top - containerRect.top;
      }
      setPopoverPos({ x: posX, y: posY });
      setAlternateGlyphs(alternates);
    } else {
      setPopoverPos(null);
      setSelectedCharIndex(null);
    }
  };

  const handleSelectionOrCursorChange = () => {
    if (!textareaRef.current) return;
    const { selectionStart, selectionEnd } = textareaRef.current;
    
    if (selectionStart === selectionEnd) {
      setCursorPos(selectionStart);
      setSelectionRange(null);
      updateCaretPosition(selectionStart);
      setPopoverPos(null);
      setSelectedCharIndex(null);
    } else {
      setCursorPos(null);
      setCaretCoords(null);
      setSelectionRange({ start: selectionStart, end: selectionEnd });
      if (selectionEnd - selectionStart === 1) {
        checkAlternatesForChar(selectionStart);
      } else {
        setPopoverPos(null);
        setSelectedCharIndex(null);
      }
    }
  };

  const handleSpanMouseDown = (index: number) => {
    isDraggingSelection.current = true;
    dragAnchorIdx.current = index;
    setSelectionRange({ start: index, end: index + 1 });
    if (textareaRef.current) {
      textareaRef.current.focus();
      textareaRef.current.setSelectionRange(index, index + 1);
    }
    checkAlternatesForChar(index);
  };

  const handleSpanMouseEnter = (index: number) => {
    if (!isDraggingSelection.current || dragAnchorIdx.current === null) return;
    const anchor = dragAnchorIdx.current;
    const start = Math.min(anchor, index);
    const end = Math.max(anchor, index) + 1;
    setSelectionRange({ start, end });
    if (textareaRef.current) {
      textareaRef.current.setSelectionRange(start, end);
    }
    if (end - start === 1) {
      checkAlternatesForChar(start);
    } else {
      setPopoverPos(null);
      setSelectedCharIndex(null);
    }
  };

  useEffect(() => {
    const handleGlobalMouseUp = () => {
      isDraggingSelection.current = false;
      dragAnchorIdx.current = null;
    };
    window.addEventListener('mouseup', handleGlobalMouseUp);
    return () => window.removeEventListener('mouseup', handleGlobalMouseUp);
  }, []);

  // Rendering Helper for Overlays
  const renderTextSpans = (fontIdx: number) => {
    const styleFontFamily = `"${config.name}-${fontIdx}"`;
    const layerFiles = Array.isArray(config.font_files) && config.font_files.length > 0
      ? config.font_files
      : (config.file_url ? [config.file_url] : (config.file ? [config.file] : []));
    const layerFile = layerFiles[fontIdx] || layerFiles[0];
    return text.split('').map((char, i) => {
      const overrideGlyphIdx = glyphOverrides[i];
      const overrideFeature = charOverrides[i];

      let activeCharFeatures = globalActiveFeatureString;
      if (overrideFeature && overrideFeature !== 'alt') {
        const featureStr = overrideFeature.includes('"') ? overrideFeature : `"${overrideFeature}" 1`;
        activeCharFeatures = globalActiveFeatureString === 'normal' 
          ? featureStr 
          : `${featureStr}, ${globalActiveFeatureString}`;
      }

      const isCurrentActiveLayer = isLayeredMode
        ? fontIdx === (layers[0]?.fontIndex ?? activeStyleIndex)
        : fontIdx === activeStyleIndex;
      const isSelected = selectionRange 
        ? (i >= Math.min(selectionRange.start, selectionRange.end) && i < Math.max(selectionRange.start, selectionRange.end))
        : (selectedCharIndex === i);

      return (
        <span 
          key={i}
          id={isCurrentActiveLayer ? `char-span-${testerId}-${i}` : undefined}
          data-char-idx={i}
          style={{
            fontFamily: styleFontFamily,
            fontVariationSettings: fontVariationSettings || undefined,
            fontFeatureSettings: activeCharFeatures,
            WebkitFontFeatureSettings: activeCharFeatures
          }}
          onMouseDown={(e) => {
            e.stopPropagation();
            handleSpanMouseDown(i);
          }}
          onMouseEnter={() => handleSpanMouseEnter(i)}
          className={`cursor-text select-none transition-colors ${
            isSelected ? 'bg-black text-white' : ''
          }`}
        >
          {(() => {
            if (overrideGlyphIdx !== undefined && loadedFontObj) {
              const g = loadedFontObj.glyphs.get(overrideGlyphIdx);
              if (g && g.unicode) {
                return String.fromCharCode(g.unicode);
              }
            }
            return projectGlyphChar(char, layerFile);
          })()}
        </span>
      );
    });
  };

  return (
    <div data-tt-root className="w-full h-full relative bg-transparent selection:bg-black selection:text-white">
      <div className="relative z-10 h-full flex flex-col">
        <div
          data-tt-toolbar
          className="grid grid-cols-2 lg:flex lg:flex-nowrap items-stretch justify-between border-b border-[var(--rule)] bg-[var(--surface-opaque)] backdrop-blur-xl text-[var(--ink)] relative z-50"
        >

          <div className="col-span-2 lg:col-span-1 flex flex-wrap items-center justify-between sm:justify-start gap-2.5 px-4 lg:px-7 py-3.5 lg:py-5 border-b lg:border-b-0 lg:border-r border-[var(--rule)]">

            {isLayeredSupported && (
              <button
                type="button"
                onClick={() => setIsLayeredMode(!isLayeredMode)}
                className={`group h-9 px-4 inline-flex items-center gap-2 font-mono-tech text-[11px] font-semibold uppercase tracking-wider transition-colors border shrink-0 cursor-pointer ${
                  isLayeredMode
                    ? 'bg-[var(--accent)] !text-[var(--on-accent)] border-[var(--accent)] hover:bg-[var(--accent-hover)]'
                    : 'bg-[var(--surface)] text-[var(--ink)] border-[var(--rule)] hover:border-[var(--accent)] hover:text-[var(--accent)]'
                }`}
              >
                <Layers size={14}/>
                <SlotRollText text={`Layer Mode ${isLayeredMode ? 'ON' : 'OFF'}`} hoverColorClass={isLayeredMode ? undefined : 'text-[var(--accent)]'} />
              </button>
            )}

            <a
              href={`https://canvas.subqi.com/?font=${encodeURIComponent(config.name)}&font_id=${encodeURIComponent(config.id || '')}&style=${activeStyleIndex}&layered=${isLayeredMode ? '1' : '0'}${isLayeredMode ? `&layers=${encodeURIComponent(JSON.stringify(layers.filter(l => l.isVisible).map(l => ({ fontIndex: l.fontIndex, color: l.color }))))}` : ''}`}
              target="_blank"
              rel="noopener noreferrer"
              onClick={async (e) => {
                e.preventDefault();
                const rawUrl = `https://canvas.subqi.com/?font=${encodeURIComponent(config.name)}&font_id=${encodeURIComponent(config.id || '')}&style=${activeStyleIndex}&layered=${isLayeredMode ? '1' : '0'}${isLayeredMode ? `&layers=${encodeURIComponent(JSON.stringify(layers.filter(l => l.isVisible).map(l => ({ fontIndex: l.fontIndex, color: l.color }))))}` : ''}`;
                const targetUrl = await getCanvasUrlWithSession(rawUrl);
                window.open(targetUrl, '_blank', 'noopener,noreferrer');
              }}
              className="group h-9 px-4 inline-flex items-center gap-1.5 font-mono-tech text-[11px] font-semibold uppercase tracking-wider transition-colors border border-[var(--rule)] bg-[var(--surface)] text-[var(--ink)] hover:border-[var(--accent)] hover:text-[var(--accent)] shrink-0 sm:ml-auto lg:ml-0"
              title="Open active font in FontCanvas Studio"
            >
              <SlotRollText text="FontCanvas" hoverColorClass="text-[var(--accent)]" />
              <span className="text-[11px]">↗</span>
            </a>
          </div>

          <div className="col-span-2 lg:col-span-1 lg:ml-auto flex items-center gap-6 px-4 lg:px-7 py-3.5 lg:py-5 border-b lg:border-b-0 lg:border-l border-[var(--rule)] justify-between lg:justify-end lg:order-last">
            {!isLayeredMode && (
              <div className="flex items-center gap-2 w-full lg:w-auto justify-between lg:justify-start">
                <span className="font-mono-tech text-[11px] text-[var(--ink-muted)] uppercase lg:hidden">Style</span>
                <div className="relative z-[100]" ref={styleDropdownRef}>
                  <button
                    type="button"
                    onClick={() => setIsDropdownOpen(!isDropdownOpen)}
                    className="group h-9 px-3 flex items-center gap-2.5 appearance-none font-mono-tech font-semibold text-[11px] uppercase tracking-wider text-[var(--ink)] hover:text-[var(--accent)] border border-transparent hover:border-[var(--rule)] bg-transparent outline-none cursor-pointer transition-colors min-w-[96px] justify-between relative z-10"
                  >
                    <SlotRollText
                      text={
                        detectedStyleNames[activeStyleIndex] || (
                          Array.isArray(config.font_files) && config.font_files.length > 0
                            ? `Style ${String(activeStyleIndex + 1).padStart(2, '0')}`
                            : 'Style 01'
                        )
                      }
                      hoverColorClass="text-[var(--accent)]"
                    />
                    <ChevronDown size={14} className={`transition-transform duration-200 ${isDropdownOpen ? 'rotate-180' : ''}`} />
                  </button>

                  {isDropdownOpen && (
                    <>
                      <div className="fixed inset-0 z-40" onClick={() => setIsDropdownOpen(false)} />
                      <div className="absolute right-0 top-full mt-2 w-52 bg-[var(--surface-opaque)] backdrop-blur-xl border border-[var(--rule)] z-50 overflow-hidden shadow-2xl divide-y divide-[var(--rule)]">
                        {Array.isArray(config.font_files) && config.font_files.length > 0 ? (
                          config.font_files.map((_, i) => (
                            <button
                              key={i}
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                setActiveStyleIndex(i);
                                setIsDropdownOpen(false);
                              }}
                              className={`w-full text-left px-4 py-3 font-mono-tech text-[11px] font-semibold uppercase tracking-wider transition-colors block cursor-pointer ${
                                activeStyleIndex === i
                                  ? 'bg-[var(--accent)] !text-[var(--on-accent)]'
                                  : 'text-[var(--ink)] hover:bg-[var(--surface-subtle)] hover:text-[var(--accent)]'
                              }`}
                            >
                              {detectedStyleNames[i] || `Style ${String(i + 1).padStart(2, '0')}`}
                            </button>
                          ))
                        ) : (
                          <button type="button" className="w-full text-left px-4 py-3 font-mono-tech text-[11px] font-semibold uppercase tracking-wider text-[var(--ink)] cursor-default">
                            Style 01
                          </button>
                        )}
                      </div>
                    </>
                  )}
                </div>
              </div>
            )}
          </div>

          <div className="flex items-center gap-2 px-4 lg:px-7 py-3.5 lg:py-5 border-r border-[var(--rule)] justify-center lg:justify-start">
            {(
              <>
                <div className="flex items-center gap-2">
                  <span className="font-mono-tech text-[11px] text-[var(--ink-muted)] uppercase lg:hidden">Size</span>
                  <div className="relative z-[110]" ref={sizeDropdownRef}>
                    <button
                      type="button"
                      onClick={() => setIsSizeDropdownOpen(!isSizeDropdownOpen)}
                      className="group h-9 px-3 flex items-center gap-2 appearance-none font-mono-tech font-semibold text-[11px] uppercase tracking-wider text-[var(--ink)] hover:text-[var(--accent)] border border-transparent hover:border-[var(--rule)] bg-transparent outline-none cursor-pointer transition-colors min-w-[78px] justify-between relative z-10"
                    >
                      <SlotRollText text={`${fontSize} PX`} hoverColorClass="text-[var(--accent)]" />
                      <ChevronDown size={14} className={`transition-transform duration-200 ${isSizeDropdownOpen ? 'rotate-180' : ''}`} />
                    </button>

                    {isSizeDropdownOpen && (
                      <>
                        <div className="fixed inset-0 z-40" onClick={() => setIsSizeDropdownOpen(false)} />
                        <div className="absolute left-0 top-full mt-2 w-36 bg-[var(--surface-opaque)] backdrop-blur-xl border border-[var(--rule)] z-50 overflow-y-auto max-h-[300px] shadow-2xl divide-y divide-[var(--rule)] custom-scrollbar">
                          {PRESET_SIZES.map((size) => (
                            <button
                              key={size}
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                setFontSize(size);
                                setIsSizeDropdownOpen(false);
                              }}
                              className={`w-full text-left px-4 py-2.5 font-mono-tech text-[11px] font-semibold uppercase tracking-wider transition-colors block cursor-pointer ${
                                fontSize === size
                                  ? 'bg-[var(--accent)] !text-[var(--on-accent)]'
                                  : 'text-[var(--ink)] hover:bg-[var(--surface-subtle)] hover:text-[var(--accent)]'
                              }`}
                            >
                              {size} PX
                            </button>
                          ))}
                        </div>
                      </>
                    )}
                  </div>
                </div>
              </>
            )}
          </div>

          <div className="flex items-center gap-1.5 px-4 lg:px-7 py-3.5 lg:py-5 justify-center xl:border-r xl:border-[var(--rule)] lg:justify-start">
            {(
              <>
                <button
                  type="button"
                  onClick={() => setAlign('left')}
                  aria-label="Align Left"
                  className={`w-9 h-9 border inline-flex items-center justify-center transition-colors cursor-pointer ${
                    align === 'left'
                      ? 'border-[var(--accent)] bg-[var(--accent)] !text-[var(--on-accent)]'
                      : 'border-[var(--rule)] bg-[var(--surface)] text-[var(--ink-secondary)] hover:border-[var(--accent)] hover:text-[var(--accent)]'
                  }`}
                >
                  <AlignLeft size={15}/>
                </button>
                <button
                  type="button"
                  onClick={() => setAlign('center')}
                  aria-label="Align Center"
                  className={`w-9 h-9 border inline-flex items-center justify-center transition-colors cursor-pointer ${
                    align === 'center'
                      ? 'border-[var(--accent)] bg-[var(--accent)] !text-[var(--on-accent)]'
                      : 'border-[var(--rule)] bg-[var(--surface)] text-[var(--ink-secondary)] hover:border-[var(--accent)] hover:text-[var(--accent)]'
                  }`}
                >
                  <AlignCenter size={15}/>
                </button>
                <button
                  type="button"
                  onClick={() => setAlign('right')}
                  aria-label="Align Right"
                  className={`w-9 h-9 border inline-flex items-center justify-center transition-colors cursor-pointer ${
                    align === 'right'
                      ? 'border-[var(--accent)] bg-[var(--accent)] !text-[var(--on-accent)]'
                      : 'border-[var(--rule)] bg-[var(--surface)] text-[var(--ink-secondary)] hover:border-[var(--accent)] hover:text-[var(--accent)]'
                  }`}
                >
                  <AlignRight size={15}/>
                </button>
              </>
            )}
          </div>

        </div>

        <div
          style={{ backgroundColor: 'var(--navbar-bg)' }}
          className="min-h-[300px] pt-6 sm:pt-8 mb-8 relative"
        >
          {(
            <div className="relative w-full min-h-[300px]">
              
              {/* RENDER LAYER/SINGLE OVERLAYS (Visual Interactive Area) */}
             <div 
                ref={scrollContainerRef}
                onScroll={handleMasterScroll}
                className="relative w-full h-[450px] overflow-y-auto overflow-x-clip custom-scrollbar"
              >
                {!isLayeredMode ? (
                  /* SINGLE STYLE DISPLAY */
                  <div 
                    ref={(el) => { layerContainerRefs.current['single'] = el; }}
                    className={`relative w-full pt-4 pr-4 pb-8 pl-6 md:pl-8 whitespace-pre-wrap wrap-break-word z-25 pointer-events-auto select-none min-h-full transition-opacity duration-200 ${loadedFontFamilies[activeStyleIndex] ? 'opacity-100' : 'opacity-0'}`}
                    style={{ 
                      ...commonFontStyle, 
                      fontSize: `${fontSize}px`, 
                      textAlign: align, 
                      lineHeight: lineHeight, 
                      letterSpacing: `${letterSpacing}em` 
                    }}
                    onClick={() => {
                      if (textareaRef.current) textareaRef.current.focus();
                    }}
                  >
                    {renderTextSpans(activeStyleIndex)}
                  </div>
                ) : (
                  /* MULTI-LAYER STACKING DISPLAY */
                  <div 
                    className="relative w-full min-h-full cursor-text"
                    onClick={() => {
                      if (textareaRef.current) textareaRef.current.focus();
                    }}
                  >
                    {layers.map((layer, stackIdx) => {
                      if (!layer.isVisible) return null;
                      const calculatedZIndex = layers.length - stackIdx;
                      const isFirstVisible = stackIdx === 0;

                      return (
                        <div 
                          key={layer.id}
                          ref={(el) => { layerContainerRefs.current[layer.id] = el; }}
                          className={`${isFirstVisible ? 'relative' : 'absolute inset-0'} w-full pt-4 pr-4 pb-8 pl-6 md:pl-8 whitespace-pre-wrap wrap-break-word select-none z-25 pointer-events-auto min-h-full transition-opacity duration-200 ${loadedFontFamilies[layer.fontIndex] ? 'opacity-100' : 'opacity-0'}`}
                          style={{ 
                            ...commonFontStyle,
                            fontFamily: `"${config.name}-${layer.fontIndex}"`,
                            fontSize: `${fontSize}px`, 
                            textAlign: align, 
                            lineHeight: lineHeight, 
                            letterSpacing: `${letterSpacing}em`,
                            zIndex: calculatedZIndex,
                            color: layer.color
                          }}
                        >
                          {renderTextSpans(layer.fontIndex)}
                        </div>
                      );
                    })}
                  </div>
                )}

                {/* ACCURATE VISUAL CARET */}
                {isFocused && caretCoords && (
                  <div 
                    className="absolute z-40 pointer-events-none animate-pulse"
                    style={{
                      left: `${caretCoords.left}px`,
                      top: `${caretCoords.top}px`,
                      height: `${caretCoords.height}px`,
                      width: '2px',
                      backgroundColor: '#000000'
                    }}
                  />
                )}

                {/* TEXTAREA INPUT */}
                <textarea 
                  ref={textareaRef}
                  value={text} 
                  onChange={(e) => { 
                    const nextText = e.target.value;
                    const prevText = text;
                    setText(nextText); 
                    
                    // Sesuaikan index overrides jika teks bertambah/berkurang
                    const diff = nextText.length - prevText.length;
                    const changePos = textareaRef.current?.selectionStart ?? nextText.length;
                    const insertPos = diff > 0 ? changePos - diff : changePos;

                    setGlyphOverrides(prev => {
                      const next: Record<number, number> = {};
                      Object.entries(prev).forEach(([k, val]) => {
                        const idx = Number(k);
                        if (diff > 0) {
                          if (idx < insertPos) {
                            next[idx] = val;
                          } else {
                            next[idx + diff] = val;
                          }
                        } else if (diff < 0) {
                          const deletedCount = Math.abs(diff);
                          if (idx < insertPos) {
                            next[idx] = val;
                          } else if (idx >= insertPos + deletedCount) {
                            next[idx - deletedCount] = val;
                          }
                        } else {
                          next[idx] = val;
                        }
                      });
                      return next;
                    });

                    setCharOverrides(prev => {
                      const next: Record<number, string> = {};
                      Object.entries(prev).forEach(([k, val]) => {
                        const idx = Number(k);
                        if (diff > 0) {
                          if (idx < insertPos) {
                            next[idx] = val;
                          } else {
                            next[idx + diff] = val;
                          }
                        } else if (diff < 0) {
                          const deletedCount = Math.abs(diff);
                          if (idx < insertPos) {
                            next[idx] = val;
                          } else if (idx >= insertPos + deletedCount) {
                            next[idx - deletedCount] = val;
                          }
                        } else {
                          next[idx] = val;
                        }
                      });
                      return next;
                    });

                    setPopoverPos(null); 
                    setSelectedCharIndex(null); 
                    setSelectionRange(null);
                    setTimeout(handleSelectionOrCursorChange, 0);
                  }}
                  onFocus={() => {
                    setIsFocused(true);
                    handleSelectionOrCursorChange();
                  }}
                  onBlur={() => {
                    setIsFocused(false);
                    setCaretCoords(null);
                  }}
                  onSelect={handleSelectionOrCursorChange}
                  onKeyUp={handleSelectionOrCursorChange}
                  onKeyDown={handleSelectionOrCursorChange}
                  onMouseUp={handleSelectionOrCursorChange}
                  onMouseDown={handleSelectionOrCursorChange}
                  className="absolute inset-0 w-full h-full bg-transparent outline-none resize-none pt-4 pr-4 pb-8 pl-6 md:pl-8 z-10 text-transparent caret-transparent selection:bg-transparent selection:text-transparent pointer-events-none overflow-hidden"
                  style={{ 
                    ...commonFontStyle,
                    fontSize: `${fontSize}px`, 
                    textAlign: align,
                    lineHeight: lineHeight,
                    letterSpacing: `${letterSpacing}em`
                  }} 
                  spellCheck={false} 
                />
              </div>

              {/* POPOVER ALTERNATE GLYPHS */}
              {popoverPos && alternateGlyphs.length > 0 && selectedCharIndex !== null && (
                <div 
                  className="absolute z-[60] bg-white border border-black shadow-xl p-2 flex items-center gap-2 pointer-events-auto"
                  style={{
                    left: `${Math.max(16, Math.min(popoverPos.x - 20, (textareaRef.current?.clientWidth || 600) - 280))}px`,
                    top: `${popoverPos.y > 70 ? popoverPos.y - 65 : popoverPos.y + fontSize + 15}px`
                  }}
                >
                  <span className="text-[10px] font-bold uppercase text-gray-400 border-r border-black pr-2">Alts</span>
                  <div className="flex items-center gap-1 overflow-x-auto max-w-[300px] custom-scrollbar">
                    <button
                      type="button"
                      onClick={() => applyAlternate({ char: text.charAt(selectedCharIndex), glyphIndex: 0, featureTag: '' })}
                      className={`h-10 min-w-10 px-2 flex flex-col items-center justify-center shrink-0 alt-popover-btn ${
                        !charOverrides[selectedCharIndex] ? 'active' : ''
                      }`}
                      title="Default Style"
                    >
                      <div className="h-6 flex items-center justify-center">
                        <div className="flex items-center justify-center alt-glyph-preview">
                          {(() => {
                            const activeFiles = Array.isArray(config.font_files) && config.font_files.length > 0
                              ? config.font_files
                              : (config.file_url ? [config.file_url] : (config.file ? [config.file] : []));
                            const activeFile = activeFiles[activeStyleIndex] || activeFiles[0];
                            const projectedChar = projectGlyphChar(text.charAt(selectedCharIndex), activeFile);
                            return renderGlyphSvg(
                              loadedFontObj ? loadedFontObj.charToGlyphIndex(projectedChar) : 0, 
                              20,
                              '#000000'
                            ) || (
                              <span style={{ ...commonFontStyle, fontSize: '16px', fontFeatureSettings: 'normal' }}>
                                {projectedChar}
                              </span>
                            );
                          })()}
                        </div>
                      </div>
                    </button>

                    {alternateGlyphs.map((alt, idx) => {
                      const isSelected = glyphOverrides[selectedCharIndex] === alt.glyphIndex || (!glyphOverrides[selectedCharIndex] && charOverrides[selectedCharIndex] === alt.featureTag && idx === 0);
                      return (
                        <button
                          key={idx}
                          type="button"
                          onClick={() => applyAlternate(alt)}
                          className={`h-10 min-w-10 px-2 flex flex-col items-center justify-center shrink-0 alt-popover-btn ${
                            isSelected ? 'active' : ''
                          }`}
                          title={`Glyph #${alt.glyphIndex}`}
                        >
                          <div className="h-6 flex items-center justify-center">
                            <div className="flex items-center justify-center alt-glyph-preview">
                              {renderGlyphSvg(alt.glyphIndex, 20, '#000000') || (
                                <span style={{ ...commonFontStyle, fontSize: '16px', fontFeatureSettings: `"${alt.featureTag}" 1` }}>
                                  {alt.char}
                                </span>
                              )}
                            </div>
                          </div>
                          <span className="text-[7px] uppercase font-sans mt-0.5 alt-label">
                            {alt.featureTag}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>

        {/* SETTINGS PANEL */}
        <div className="bg-transparent border-t border-[var(--rule)] relative">
          
          {isLayeredMode && (
            <div className="px-4 md:px-8 py-6 border-b border-[var(--rule)] bg-[var(--surface-opaque)]">
              <div className="flex items-center justify-between mb-4">
                <div className="flex items-center gap-2.5 text-[var(--ink-muted)]">
                  <Layers size={14} />
                  <span className="font-mono-tech text-[11px] font-semibold uppercase tracking-widest">Layer Settings</span>
                </div>

                <DnaDropdown
                  align="right"
                  header="Select Font"
                  options={availableLayerIndices.map(fIdx => ({ value: fIdx, label: detectedStyleNames[fIdx] || `Style ${fIdx + 1}` }))}
                  onSelect={addSpecificLayer}
                  renderTrigger={({ toggle }) => (
                    <button
                      type="button"
                      onClick={toggle}
                      className="h-9 px-4 inline-flex items-center gap-2 font-mono-tech text-[11px] font-semibold uppercase tracking-wider border border-[var(--rule)] bg-[var(--surface)] text-[var(--ink)] hover:border-[var(--accent)] hover:text-[var(--accent)] transition-colors cursor-pointer"
                    >
                      <Plus size={13} /> Add Layer
                    </button>
                  )}
                />
              </div>

              <div className="flex flex-col gap-2">
                {layers.map((layer, idx) => (
                  <div
                    key={layer.id}
                    onDragOver={(e) => e.preventDefault()}
                    onDrop={() => {
                      if (draggedLayerIdx === null || draggedLayerIdx === idx) return;
                      const updated = [...layers];
                      const item = updated.splice(draggedLayerIdx, 1)[0];
                      updated.splice(idx, 0, item);
                      setLayers(updated);
                      setDraggedLayerIdx(null);
                    }}
                    className={`flex flex-col sm:flex-row sm:items-center justify-between p-2.5 border bg-[var(--surface)] transition-colors gap-3 ${
                      draggedLayerIdx === idx ? 'border-dashed border-[var(--accent)] opacity-40' : 'border-[var(--rule)] hover:border-[var(--accent)]'
                    } ${!layer.isVisible ? 'opacity-50' : ''}`}
                  >
                    <div className="flex items-center gap-3">
                      <div
                        draggable
                        onDragStart={() => setDraggedLayerIdx(idx)}
                        onDragEnd={() => setDraggedLayerIdx(null)}
                        className="cursor-grab text-[var(--ink-muted)] hover:text-[var(--accent)] p-1 -m-1 transition-colors"
                      >
                        <GripVertical size={14} />
                      </div>
                      <span className="font-mono-tech text-[10px] font-semibold text-[var(--ink-muted)] w-5">#{idx + 1}</span>

                      <DnaDropdown
                        value={layer.fontIndex}
                        options={availableLayerIndices.map(fIdx => ({ value: fIdx, label: detectedStyleNames[fIdx] || `Style ${fIdx + 1}` }))}
                        onSelect={(v) => changeLayerFont(layer.id, v)}
                        renderTrigger={({ open, toggle }) => (
                          <button
                            type="button"
                            onClick={toggle}
                            className="h-9 px-3 min-w-[170px] flex items-center justify-between gap-3 border border-[var(--rule)] bg-[var(--surface)] font-mono-tech text-[11px] font-semibold uppercase tracking-wider text-[var(--ink)] hover:border-[var(--accent)] hover:text-[var(--accent)] transition-colors cursor-pointer"
                          >
                            <span className="truncate">{detectedStyleNames[layer.fontIndex] || `Style ${layer.fontIndex + 1}`}</span>
                            <ChevronDown size={14} className={`shrink-0 transition-transform duration-200 ${open ? 'rotate-180' : ''}`} />
                          </button>
                        )}
                      />
                    </div>

                    <div className="flex items-center gap-1.5 self-end sm:self-auto">
                      <div className="h-9 px-3 flex items-center gap-2 border border-[var(--rule)] bg-[var(--surface)] relative cursor-pointer hover:border-[var(--accent)] transition-colors">
                        <input
                          type="color"
                          value={layer.color || '#000000'}
                          onChange={(e) => changeLayerColor(layer.id, e.target.value)}
                          className="absolute inset-0 opacity-0 w-full h-full cursor-pointer z-10"
                        />
                        <div className="w-3.5 h-3.5 border border-[var(--rule)]" style={{ backgroundColor: layer.color || '#000000' }} />
                        <span className="font-mono-tech text-[11px] font-semibold uppercase text-[var(--ink)]">{layer.color || '#000000'}</span>
                      </div>

                      {[
                        { key: 'vis', icon: layer.isVisible ? <Eye size={14} /> : <EyeOff size={14} />, onClick: () => toggleLayerVisibility(layer.id), disabled: false, label: 'Toggle visibility' },
                        { key: 'up', icon: <ArrowUp size={14} />, onClick: () => moveLayer(idx, 'up'), disabled: idx === 0, label: 'Move up' },
                        { key: 'down', icon: <ArrowDown size={14} />, onClick: () => moveLayer(idx, 'down'), disabled: idx === layers.length - 1, label: 'Move down' },
                      ].map(b => (
                        <button
                          key={b.key}
                          type="button"
                          aria-label={b.label}
                          disabled={b.disabled}
                          onClick={b.onClick}
                          className="w-9 h-9 border border-[var(--rule)] bg-[var(--surface)] text-[var(--ink-secondary)] inline-flex items-center justify-center disabled:opacity-25 disabled:pointer-events-none hover:border-[var(--accent)] hover:text-[var(--accent)] transition-colors cursor-pointer"
                        >
                          {b.icon}
                        </button>
                      ))}
                      {layers.length > 1 && (
                        <button
                          type="button"
                          aria-label="Remove layer"
                          onClick={() => removeLayer(layer.id)}
                          className="w-9 h-9 border border-red-500/40 bg-[var(--surface)] text-red-500 inline-flex items-center justify-center hover:bg-red-500 hover:border-red-500 hover:text-white transition-colors cursor-pointer"
                        >
                          <Trash2 size={14} />
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          <div className={`grid grid-cols-1 md:grid-cols-2 ${(hasAxes || hasFeatures) ? 'border-b border-[var(--rule)]' : ''}`}>
            <div className="flex items-center gap-4 px-4 md:px-8 py-6 md:py-8 border-b md:border-b-0 md:border-r border-[var(--rule)]">
              <label className="w-24 font-mono-tech font-semibold text-[11px] uppercase tracking-wider text-[var(--ink)]">Leading</label>
              <input type="range" min="0.8" max="2.0" step="0.1" value={lineHeight} onChange={(e) => setLineHeight(parseFloat(e.target.value))} className="flex-grow h-px bg-[var(--ink-muted)] appearance-none cursor-pointer accent-[var(--accent)]"/>
              <span className="w-12 text-right font-mono-tech font-semibold text-[11px] text-[var(--ink)]">{lineHeight.toFixed(1)}</span>
            </div>
            <div className="flex items-center gap-4 px-4 md:px-8 py-6 md:py-8">
              <label className="w-24 font-mono-tech font-semibold text-[11px] uppercase tracking-wider text-[var(--ink)]">Tracking</label>
              <input type="range" min="-0.1" max="0.5" step="0.01" value={letterSpacing} onChange={(e) => setLetterSpacing(parseFloat(e.target.value))} className="flex-grow h-px bg-[var(--ink-muted)] appearance-none cursor-pointer accent-[var(--accent)]"/>
              <span className="w-12 text-right font-mono-tech font-semibold text-[11px] text-[var(--ink)]">{letterSpacing.toFixed(2)}</span>
            </div>
          </div>

          {(hasAxes || hasFeatures) && (
            <div className={`grid grid-cols-1 ${hasAxes && hasFeatures ? 'md:grid-cols-3' : 'md:grid-cols-1'}`}>
              {hasAxes && (
                <div className={`${hasFeatures ? 'md:col-span-2 border-b md:border-b-0' : 'md:col-span-1'} space-y-4 px-4 md:px-8 py-6 md:py-8 border-[var(--rule)]`}>
                  <h4 className="font-mono-tech font-semibold text-[11px] uppercase text-[var(--ink-muted)] mb-4 tracking-widest">Variable Axes</h4>
                  {activeAxes.map((axis: any) => (
                    <div key={axis.tag} className="flex items-center gap-4">
                      <label className="w-16 font-mono-tech font-semibold text-[11px] uppercase tracking-wider text-[var(--ink)] truncate">{axis.name}</label>
                      <input type="range" min={axis.min} max={axis.max} step={1} value={axesValues[axis.tag] ?? axis.default} onChange={(e) => setAxesValues(p => ({...p, [axis.tag]: parseFloat(e.target.value)}))} className="flex-grow h-px bg-[var(--ink-muted)] appearance-none cursor-pointer accent-[var(--accent)]"/>
                      <span className="w-12 text-right font-mono-tech font-semibold text-[11px] text-[var(--ink)]">{Math.round(axesValues[axis.tag] ?? axis.default)}</span>
                    </div>
                  ))}
                </div>
              )}
              
              {hasFeatures && (
                <div className={`${hasAxes ? 'md:col-span-1 md:border-l' : 'md:col-span-1'} border-[var(--rule)] px-4 md:px-8 py-6 md:py-8`}>
                  <h4 className="font-mono-tech font-semibold text-[11px] uppercase text-[var(--ink-muted)] mb-4 tracking-widest">Features</h4>
                  <div className="flex flex-col gap-1 max-h-[200px] overflow-y-auto custom-scrollbar pr-1">
                    {dynamicFeatures.map((feat) => (
                      <label
                        key={feat.tag}
                        className="group/feat flex items-center justify-between gap-4 cursor-pointer select-none px-3 py-2 border border-transparent hover:border-[var(--rule)] hover:bg-[var(--surface-subtle)] transition-colors"
                      >
                        <span className={`font-mono-tech text-[11px] font-semibold uppercase tracking-wider transition-colors group-hover/feat:text-[var(--accent)] ${activeFeatures[feat.tag] ? 'text-[var(--accent)]' : 'text-[var(--ink)]'}`}>
                          {feat.name} <span className="text-[var(--ink-muted)] text-[10px] ml-2">.{feat.tag}</span>
                        </span>
                        <div className="relative inline-flex items-center cursor-pointer shrink-0">
                          <input type="checkbox" className="sr-only peer" checked={activeFeatures[feat.tag] || false} onChange={() => toggleFeature(feat.tag)} />
                          <div className="w-9 h-5 bg-transparent border border-[var(--rule)] group-hover/feat:border-[var(--accent)] peer-checked:bg-[var(--accent)] peer-checked:border-[var(--accent)] transition-colors after:content-[''] after:absolute after:top-[3px] after:left-[3px] after:bg-[var(--ink-muted)] after:h-3.5 after:w-3.5 after:transition-all peer-checked:after:translate-x-full peer-checked:after:bg-[var(--on-accent)]"></div>
                        </div>
                      </label>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* GLYPH MAP: section tersendiri, otomatis mengikuti style aktif */}
          {(() => {
            const ink = cssVar('--ink', '#111110');
            const accent = cssVar('--accent', '#0044ff');
            const onAccent = cssVar('--on-accent', '#ffffff');
            const infoIdx = hoveredGlyphIdx ?? selectedMapGlyphIndex;
            const info = infoIdx !== null ? filteredGlyphs.find(g => g.index === infoIdx) : null;
            const pageItems = filteredGlyphs.slice(mapPage * glyphsPerPage, (mapPage + 1) * glyphsPerPage);
            return (
              <div className="border-t border-[var(--rule)]">
                <div className="flex flex-wrap items-center justify-between gap-3 px-4 md:px-8 py-4 border-b border-[var(--rule)]">
                  <div className="flex items-center gap-3 min-w-0">
                    <Grid size={14} className="text-[var(--ink-muted)] shrink-0" />
                    <h4 className="font-mono-tech font-semibold text-[11px] uppercase tracking-widest text-[var(--ink-muted)]">Glyph Map</h4>
                    <span className="font-mono-tech text-[10px] uppercase text-[var(--ink-muted)]">{filteredGlyphs.length} glyphs</span>
                    <span className="font-mono-tech text-[11px] font-semibold uppercase text-[var(--accent)] truncate min-w-[8rem]">
                      {info ? `${info.char ? info.char + ' ' : ''}#${info.index}${info.name ? ' · ' + info.name : ''}` : ''}
                    </span>
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5">
                    {gridOptions.map(size => (
                      <button
                        key={size}
                        type="button"
                        onClick={() => { setMapGridSize(size); setMapPage(0); }}
                        className={`h-9 px-3 font-mono-tech text-[11px] font-semibold uppercase border transition-colors cursor-pointer ${
                          mapGridSize === size
                            ? 'bg-[var(--accent)] !text-[var(--on-accent)] border-[var(--accent)]'
                            : 'bg-[var(--surface)] text-[var(--ink)] border-[var(--rule)] hover:border-[var(--accent)] hover:text-[var(--accent)]'
                        }`}
                      >
                        {size}
                      </button>
                    ))}
                    <span className="w-px h-6 bg-[var(--rule)] mx-1.5" />
                    <span className="text-[10px] font-mono-tech font-semibold text-[var(--ink-muted)] mr-1 select-none">{mapPage + 1}/{totalPages}</span>
                    <button
                      type="button"
                      aria-label="Previous page"
                      onClick={() => setMapPage(Math.max(0, mapPage - 1))}
                      disabled={mapPage === 0}
                      className="w-9 h-9 border border-[var(--rule)] bg-[var(--surface)] text-[var(--ink)] inline-flex items-center justify-center disabled:opacity-25 hover:border-[var(--accent)] hover:text-[var(--accent)] transition-colors cursor-pointer"
                    >
                      <ChevronLeft size={14} />
                    </button>
                    <button
                      type="button"
                      aria-label="Next page"
                      onClick={() => setMapPage(mapPage + 1)}
                      disabled={(mapPage + 1) * glyphsPerPage >= filteredGlyphs.length}
                      className="w-9 h-9 border border-[var(--rule)] bg-[var(--surface)] text-[var(--ink)] inline-flex items-center justify-center disabled:opacity-25 hover:border-[var(--accent)] hover:text-[var(--accent)] transition-colors cursor-pointer"
                    >
                      <ChevronRight size={14} />
                    </button>
                  </div>
                </div>

                {pageItems.length === 0 ? (
                  <div className="px-4 md:px-8 py-10 font-mono-tech text-[11px] uppercase tracking-widest text-[var(--ink-muted)]">
                    {isLoadingGlyphs ? 'Loading glyphs…' : 'No glyphs'}
                  </div>
                ) : (
                  <div
                    className="w-full grid content-start border-l border-[var(--rule)]"
                    style={{ gridTemplateColumns: `repeat(${mapGridSize}, minmax(0, 1fr))` }}
                    onMouseLeave={() => setHoveredGlyphIdx(null)}
                  >
                    {pageItems.map((item, idx) => {
                      const isSelected = selectedMapGlyphIndex === item.index;
                      const isHovered = !isSelected && hoveredGlyphIdx === item.index;
                      const glyphColor = isSelected ? onAccent : isHovered ? accent : ink;
                      const cssColor = isSelected ? 'var(--on-accent)' : isHovered ? 'var(--accent)' : 'var(--ink)';
                      return (
                        <div
                          key={item.index ?? idx}
                          onClick={() => setSelectedMapGlyphIndex(isSelected ? null : item.index)}
                          onMouseEnter={() => setHoveredGlyphIdx(item.index)}
                          className={`aspect-square flex items-center justify-center p-1 border-b border-r border-[var(--rule)] transition-colors cursor-pointer ${
                            isSelected
                              ? 'bg-[var(--accent)]'
                              : isHovered
                                ? 'bg-[var(--accent-tint)] shadow-[inset_0_0_0_1px_var(--accent)]'
                                : 'bg-transparent'
                          }`}
                        >
                          <div className="w-full h-full flex items-center justify-center pointer-events-none">
                            {renderGlyphSvg(item.index, currentGlyphSize, glyphColor) || (
                              item.char ? (
                                <span className="leading-none" style={{ ...commonFontStyle, fontSize: `${currentGlyphSize}px`, color: cssColor }}>
                                  {item.char}
                                </span>
                              ) : (
                                <span className="text-[9px] font-mono-tech" style={{ color: cssColor, opacity: 0.6 }}>#{item.index}</span>
                              )
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })()}
        </div>
      </div>
    </div>
  );
};

export default TypeTester;
