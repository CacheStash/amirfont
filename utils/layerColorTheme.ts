export interface LayerStackPresetItem {
  fontIndex: number;
  color: string;       // Dark-mode / base hex color
  lightColor?: string; // Optional explicit light-mode override
}

const LAYER_EFFECT_RE = /(shadow|extrude|outline|inline|bevel|shade|3d|inner|layer|deco|fill|engraved|drop)/i;
const VARIABLE_FILE_RE = /(\bvar\b|\bvariable\b|\bvf\b|-var\b|_var\b)/i;

export function isFontLayered(font: any): boolean {
  const files: string[] = Array.isArray(font?.font_files) ? font.font_files : [];
  if (files.length < 2) return false;
  if (font?.metadata?.is_layered) return true;
  if (Array.isArray(font?.metadata?.default_layer_stack) && font.metadata.default_layer_stack.length >= 2) return true;
  return files.some((f) => LAYER_EFFECT_RE.test(String(f)));
}

export function isFontVariable(font: any): boolean {
  if (font?.metadata?.is_variable) return true;
  const files: string[] = Array.isArray(font?.font_files) ? font.font_files : [];
  if (files.some((f) => VARIABLE_FILE_RE.test(String(f)))) return true;
  const name = String(font?.name || '');
  if (VARIABLE_FILE_RE.test(name)) return true;
  const tags = Array.isArray(font?.tags) ? font.tags.join(' ') : String(font?.tags || '');
  return /\bvariable\b/i.test(tags);
}

export function inferStyleName(file: string, fontName: string, idx: number): string {
  const clean = String(file || '')
    .split('/')
    .pop()
    ?.replace(/^\d{10,}-/, '')
    .replace(/\.[^/.]+$/, '') || '';
  const escaped = String(fontName || '').replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const stripped = escaped ? clean.replace(new RegExp(`^${escaped}[-_\\s]*`, 'i'), '').trim() : clean;
  const spaced = (stripped || clean)
    .replace(/[_-]+/g, ' ')
    .replace(/([a-z])([A-Z])/g, '$1 $2')
    .trim();
  return spaced || `Style ${String(idx + 1).padStart(2, '0')}`;
}

function hexToRgb(hex: string): [number, number, number] | null {
  const clean = String(hex || '').trim().replace(/^#/, '');
  if (!/^[0-9a-f]{3}$|^[0-9a-f]{6}$/i.test(clean)) return null;
  const full = clean.length === 3 ? clean.split('').map((c) => c + c).join('') : clean;
  return [
    parseInt(full.slice(0, 2), 16),
    parseInt(full.slice(2, 4), 16),
    parseInt(full.slice(4, 6), 16),
  ];
}

function rgbToHsl(r: number, g: number, b: number): [number, number, number] {
  r /= 255; g /= 255; b /= 255;
  const max = Math.max(r, g, b), min = Math.min(r, g, b);
  let h = 0, s = 0;
  const l = (max + min) / 2;
  if (max !== min) {
    const d = max - min;
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    switch (max) {
      case r: h = (g - b) / d + (g < b ? 6 : 0); break;
      case g: h = (b - r) / d + 2; break;
      case b: h = (r - g) / d + 4; break;
    }
    h /= 6;
  }
  return [h, s, l];
}

function hslToHex(h: number, s: number, l: number): string {
  const hue2rgb = (p: number, q: number, t: number) => {
    if (t < 0) t += 1;
    if (t > 1) t -= 1;
    if (t < 1 / 6) return p + (q - p) * 6 * t;
    if (t < 1 / 2) return q;
    if (t < 2 / 3) return p + (q - p) * (2 / 3 - t) * 6;
    return p;
  };
  let r: number, g: number, b: number;
  if (s === 0) {
    r = g = b = l;
  } else {
    const q = l < 0.5 ? l * (1 + s) : l + s - l * s;
    const p = 2 * l - q;
    r = hue2rgb(p, q, h + 1 / 3);
    g = hue2rgb(p, q, h);
    b = hue2rgb(p, q, h - 1 / 3);
  }
  const toHex = (x: number) => Math.round(Math.max(0, Math.min(255, x * 255))).toString(16).padStart(2, '0');
  return `#${toHex(r)}${toHex(g)}${toHex(b)}`;
}

/**
 * Smart Dark/Light Mode Color Adaptation:
 * - Preserves brand hue/saturation while guaranteeing strong contrast on both dark (#0f0f0e) and light (#f4f2ec) stages.
 * - Uses explicit `lightColor` override if admin configured one.
 */
export function resolveThemeLayerColor(hex: string, isDark: boolean, lightOverride?: string): string {
  if (!isDark && lightOverride && hexToRgb(lightOverride)) {
    return lightOverride;
  }
  const rgb = hexToRgb(hex);
  if (!rgb) return isDark ? '#f2f0ea' : '#111110';
  const [r, g, b] = rgb;
  const lum = (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255;
  const [h, s, l] = rgbToHsl(r, g, b);

  if (isDark) {
    // On dark canvas, lift near-black colors slightly so they remain distinguishable
    if (lum < 0.06) return hslToHex(h, Math.min(s, 0.35), 0.78);
    return hex;
  } else {
    // On light canvas, invert very bright/white colors to deep contrasting tones preserving hue
    if (lum > 0.72) {
      const targetL = Math.max(0.12, Math.min(0.32, 1 - l));
      return hslToHex(h, Math.min(1, s * 1.05), targetL);
    }
    return hex;
  }
}

export function toTitleCase(input: string): string {
  return String(input || '')
    .trim()
    .split(/\s+/)
    .map((w) => (w ? w.charAt(0).toUpperCase() + w.slice(1).toLowerCase() : ''))
    .join(' ');
}

const DEFAULT_DARK_PALETTE = ['#f2f0ea', '#4d88ff', '#93c5fd', '#1d4ed8', '#c1cafb', '#252893'];

// Exact 7-Layer Rotten Banquet signature stack (Top -> Bottom) matching Home
const ROTTEN_BANQUET_PRESET = [
  { token: 'innerhighlight', label: 'Inner Highlight', darkColor: '#252893', lightColor: '#252893' },
  { token: 'gradientengraved', label: 'Gradient Engraved', darkColor: '#95B7EE', lightColor: '#5B8BE0' },
  { token: 'innercontour', label: 'Inner Contour', darkColor: '#4E87F9', lightColor: '#3B6FD8' },
  { token: 'regular', label: 'Regular', darkColor: '#3C6EBE', lightColor: '#2D58A8' },
  { token: 'outline', label: 'Outline', darkColor: '#FFFFFF', lightColor: '#111110' },
  { token: 'extrude', label: 'Extrude', darkColor: '#10096C', lightColor: '#10096C' },
  { token: 'shadowengraved', label: 'Shadow Engraved', darkColor: '#C1CAFB', lightColor: '#8B9AE8' },
];

/**
 * Resolves the default top-to-bottom layer stack for any layered font:
 * 1. Admin-configured `font.metadata.default_layer_stack` (exact order + colors)
 * 2. Exact Rotten Banquet 7-layer signature match (when DB files match)
 * 3. Smart fallback using `layer_font_indices` or `font_files`
 */
export function resolveDefaultLayerStack(font: any, isDark: boolean): Array<{
  fontIndex: number;
  label: string;
  color: string;
  rawDarkColor: string;
  lightColor?: string;
}> {
  const files: string[] = Array.isArray(font?.font_files) ? font.font_files : [];
  if (files.length === 0) return [];

  const adminStack: LayerStackPresetItem[] = Array.isArray(font?.metadata?.default_layer_stack)
    ? font.metadata.default_layer_stack
    : [];

  if (adminStack.length > 0) {
    return adminStack
      .filter((item) => typeof item.fontIndex === 'number' && item.fontIndex >= 0 && item.fontIndex < files.length)
      .map((item, idx) => {
        const darkColor = item.color || DEFAULT_DARK_PALETTE[idx % DEFAULT_DARK_PALETTE.length];
        return {
          fontIndex: item.fontIndex,
          label: inferStyleName(files[item.fontIndex], font.name, item.fontIndex),
          rawDarkColor: darkColor,
          lightColor: item.lightColor,
          color: resolveThemeLayerColor(darkColor, isDark, item.lightColor),
        };
      });
  }

  // Exact signature match for Rotten Banquet 7-layer stack (matches Home 1:1)
  const normFiles = files.map((f) => String(f).toLowerCase().replace(/[^a-z0-9]/g, ''));
  const rbMatched: Array<{ fontIndex: number; label: string; color: string; rawDarkColor: string; lightColor?: string }> = [];
  for (const spec of ROTTEN_BANQUET_PRESET) {
    const idx = normFiles.findIndex((nf) => {
      if (spec.token === 'regular') {
        return nf.includes('regular') && !nf.includes('rough') && !nf.includes('engraved') && !nf.includes('shadow');
      }
      return nf.includes(spec.token);
    });
    if (idx !== -1 && !rbMatched.some((m) => m.fontIndex === idx)) {
      rbMatched.push({
        fontIndex: idx,
        label: spec.label,
        rawDarkColor: spec.darkColor,
        lightColor: spec.lightColor,
        color: isDark ? spec.darkColor : spec.lightColor,
      });
    }
  }
  if (rbMatched.length >= 5) {
    return rbMatched;
  }

  // Fallback: use layer_font_indices if set, otherwise pick primary + first 1–2 effect layers
  const configuredIndices: number[] =
    Array.isArray(font?.metadata?.layer_font_indices) && font.metadata.layer_font_indices.length > 0
      ? font.metadata.layer_font_indices.filter((i: number) => i >= 0 && i < files.length)
      : files.map((_, i) => i).slice(0, Math.min(4, files.length));

  const primaryIdx = Number(font?.metadata?.primary_font_index || 0);
  const ordered = [
    ...(configuredIndices.includes(primaryIdx) ? [primaryIdx] : []),
    ...configuredIndices.filter((i) => i !== primaryIdx),
  ].slice(0, 5);

  return ordered.map((fIdx, idx) => {
    const darkColor = DEFAULT_DARK_PALETTE[idx % DEFAULT_DARK_PALETTE.length];
    return {
      fontIndex: fIdx,
      label: inferStyleName(files[fIdx], font.name, fIdx),
      rawDarkColor: darkColor,
      color: resolveThemeLayerColor(darkColor, isDark),
    };
  });
}
