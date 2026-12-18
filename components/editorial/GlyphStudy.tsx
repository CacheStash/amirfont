import React, { useEffect, useRef, useState } from 'react';

type Family = { id: string; name: string };
export function identity(value: string) {
  let n = 2166136261;
  for (const c of value) n = Math.imul(n ^ c.charCodeAt(0), 16777619);
  return n >>> 0;
}

// Project an original S outline in depth. The path stays local to the artwork.
export default function GlyphStudy({ fonts }: { fonts: Family[] }) {
  const [selected, select] = useState('');
  const [turn, setTurn] = useState(0);
  const font = fonts.find((f) => String(f.id) === selected) ?? fonts[0];
  const seed = identity(String(font?.id || 'studio'));
  const ref = useRef<HTMLCanvasElement>(null);
  const turnRef = useRef(turn);
  const redrawRef = useRef<(() => void) | null>(null);
  useEffect(() => {
    turnRef.current = turn;
    redrawRef.current?.();
  }, [turn]);
  useEffect(() => {
    const canvas = ref.current!,
      ctx = canvas.getContext('2d');
    if (!ctx) return;
    const guide = document.createElementNS('http://www.w3.org/2000/svg', 'path');
    guide.setAttribute(
      'd',
      'M89 -86 C48 -145 -88 -133 -88 -54 C-88 27 46 1 46 48 C46 86 -33 85 -67 42 L-101 80 C-46 148 99 133 99 46 C99 -35 -34 -13 -34 -56 C-34 -88 27 -87 57 -48 Z',
    );
    const length = guide.getTotalLength();
    const points = Array.from({ length: 192 }, (_, i) => guide.getPointAtLength((i * length) / 192));
    const reduced = matchMedia('(prefers-reduced-motion: reduce)');
    let frame = 0,
      visible = false,
      px = 0,
      py = 0,
      rx = 0,
      ry = 0,
      last = 0;
    const render = (time: number) => {
      frame = 0;
      if (!visible || document.hidden) return;
      if (!reduced.matches && time - last < 32) {
        schedule();
        return;
      }
      last = time;
      const rect = canvas.getBoundingClientRect();
      const dpr = Math.min(devicePixelRatio, 2);
      const w = Math.round(rect.width * dpr),
        h = Math.round(rect.height * dpr);
      if (!w || !h) return;
      if (canvas.width !== w || canvas.height !== h) {
        canvas.width = w;
        canvas.height = h;
      }
      const progress = reduced.matches
        ? 0
        : (innerHeight / 2 - rect.top - rect.height / 2) / (innerHeight + rect.height);
      rx += (px - rx) * 0.16;
      ry += (py - ry) * 0.16;
      const a =
        (turnRef.current * Math.PI) / 180 -
        0.36 +
        progress * 1.75 +
        (reduced.matches ? 0 : rx * 0.58 + 0.06 * Math.sin(time * 0.0007));
      const b = 0.15 + (reduced.matches ? 0 : ry * 0.42);
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.clearRect(0, 0, w, h);
      const scale = Math.min(w, h) / 338;
      ctx.setTransform(scale, 0, 0, scale, w / 2, h / 2);
      ctx.strokeStyle = getComputedStyle(canvas).color;
      const count = 14 + (seed % 13);
      for (let j = 0; j < count; j++) {
        const t = j / (count - 1) - 0.5,
          z = t * (96 + (seed % 86));
        const twist = t * ((seed % 17) - 8) * 0.055;
        ctx.beginPath();
        for (const p of points) {
          const x = p.x * Math.cos(twist) - p.y * Math.sin(twist),
            y = p.y * Math.cos(twist) + p.x * Math.sin(twist);
          const depth = z * Math.cos(a) - x * Math.sin(a),
            k = 700 / (700 - depth * Math.cos(b) - y * Math.sin(b));
          ctx.lineTo((x * Math.cos(a) + z * Math.sin(a)) * k, (y * Math.cos(b) - depth * Math.sin(b)) * k);
        }
        ctx.closePath();
        ctx.lineWidth = j === count - 1 ? 1.7 : 0.78;
        ctx.globalAlpha = 0.25 + 0.67 * (t + 0.5);
        ctx.stroke();
      }
      if (!reduced.matches) schedule();
    };
    function schedule() {
      if (!frame && visible && !document.hidden) frame = requestAnimationFrame(render);
    }
    redrawRef.current = schedule;
    const view = new IntersectionObserver(([e]) => {
      visible = e.isIntersecting;
      schedule();
    });
    const resize = new ResizeObserver(schedule);
    const theme = new MutationObserver(schedule);
    theme.observe(document.documentElement, { attributes: true, attributeFilter: ['class', 'data-theme'] });
    const pointer = (e: PointerEvent) => {
      const r = canvas.getBoundingClientRect();
      px = (e.clientX - r.left) / r.width - 0.5;
      py = (e.clientY - r.top) / r.height - 0.5;
    };
    const leave = () => {
      px = py = 0;
    };
    view.observe(canvas);
    resize.observe(canvas);
    canvas.addEventListener('pointermove', pointer);
    canvas.addEventListener('pointerleave', leave);
    document.addEventListener('visibilitychange', schedule);
    reduced.addEventListener('change', schedule);
    return () => {
      redrawRef.current = null;
      cancelAnimationFrame(frame);
      view.disconnect();
      resize.disconnect();
      theme.disconnect();
      canvas.removeEventListener('pointermove', pointer);
      canvas.removeEventListener('pointerleave', leave);
      document.removeEventListener('visibilitychange', schedule);
      reduced.removeEventListener('change', schedule);
    };
  }, [seed]);
  return (
    <section aria-label="Glyph sculpture" className="border-b border-[var(--rule)]">
      <div className="mx-auto max-w-[1600px] px-6 md:px-12 grid md:grid-cols-[1fr_2fr] items-center gap-4 py-10">
        <div className="max-w-sm">
          <p className="font-mono-tech text-xs text-[var(--accent)]">S / {seed.toString(16).toUpperCase()}</p>
          <h2 className="text-4xl tracking-tight mt-3 mb-4">Form in depth</h2>
          <p className="text-[var(--ink-secondary)] mb-5">
            Choose a family to change the spacing and twist of the studio monogram.
          </p>
          {font && (
            <select
              aria-label="Family study"
              value={font.id}
              onChange={(e) => select(e.target.value)}
              className="w-full border border-[var(--rule)] bg-[var(--surface)] p-3 hover:border-[var(--accent)]"
            >
              {fonts.map((f) => (
                <option key={f.id} value={f.id}>
                  {f.name}
                </option>
              ))}
            </select>
          )}
          <label className="flex gap-4 items-center mt-4 text-sm">
            Rotation
            <input
              type="range"
              min="-180"
              max="180"
              value={turn}
              onChange={(e) => setTurn(+e.target.value)}
              className="min-w-0 flex-1 accent-[var(--accent)]"
            />
            {turn}°
          </label>
        </div>
        <canvas
          ref={ref}
          className="w-full h-[clamp(270px,40vw,500px)] text-[var(--accent)]"
          aria-label="Rotating contour study of the letter S"
        />
      </div>
    </section>
  );
}
