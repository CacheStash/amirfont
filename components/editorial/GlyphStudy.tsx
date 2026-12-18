import React, { useEffect, useRef } from 'react';

// Project an original S outline in depth. The path stays local to the artwork.
export default function GlyphStudy({
  className = 'w-full h-[clamp(260px,34vw,420px)] text-[#4d88ff]',
}: {
  className?: string;
}) {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const guide = document.createElementNS('http://www.w3.org/2000/svg', 'path');
    guide.setAttribute(
      'd',
      'M89 -86 C48 -145 -88 -133 -88 -54 C-88 27 46 1 46 48 C46 86 -33 85 -67 42 L-101 80 C-46 148 99 133 99 46 C99 -35 -34 -13 -34 -56 C-34 -88 27 -87 57 -48 Z',
    );
    const length = guide.getTotalLength();
    const points = Array.from({ length: 192 }, (_, i) => guide.getPointAtLength((i * length) / 192));
    const reduced = matchMedia('(prefers-reduced-motion: reduce)');

    let frame = 0;
    let visible = false;
    let px = 0;
    let py = 0;
    let rx = 0;
    let ry = 0;
    let last = 0;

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
      const w = Math.round(rect.width * dpr);
      const h = Math.round(rect.height * dpr);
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

      const a = -0.34 + progress * 1.65 + (reduced.matches ? 0 : rx * 0.58 + 0.06 * Math.sin(time * 0.0007));
      const b = 0.14 + (reduced.matches ? 0 : ry * 0.42);

      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.clearRect(0, 0, w, h);
      const scale = Math.min(w, h) / 338;
      ctx.setTransform(scale, 0, 0, scale, w / 2, h / 2);
      ctx.strokeStyle = getComputedStyle(canvas).color;

      const count = 22;
      for (let j = 0; j < count; j++) {
        const t = j / (count - 1) - 0.5;
        const z = t * 148;
        const twist = t * 0.22;
        ctx.beginPath();
        for (const p of points) {
          const x = p.x * Math.cos(twist) - p.y * Math.sin(twist);
          const y = p.y * Math.cos(twist) + p.x * Math.sin(twist);
          const depth = z * Math.cos(a) - x * Math.sin(a);
          const k = 700 / (700 - depth * Math.cos(b) - y * Math.sin(b));
          ctx.lineTo((x * Math.cos(a) + z * Math.sin(a)) * k, (y * Math.cos(b) - depth * Math.sin(b)) * k);
        }
        ctx.closePath();
        ctx.lineWidth = j === count - 1 ? 1.7 : 0.78;
        ctx.globalAlpha = 0.22 + 0.7 * (t + 0.5);
        ctx.stroke();
      }

      if (!reduced.matches) schedule();
    };

    function schedule() {
      if (!frame && visible && !document.hidden) frame = requestAnimationFrame(render);
    }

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
      cancelAnimationFrame(frame);
      view.disconnect();
      resize.disconnect();
      theme.disconnect();
      canvas.removeEventListener('pointermove', pointer);
      canvas.removeEventListener('pointerleave', leave);
      document.removeEventListener('visibilitychange', schedule);
      reduced.removeEventListener('change', schedule);
    };
  }, []);

  return (
    <canvas
      ref={ref}
      className={className}
      aria-label="Rotating contour study of the Subqi Studio monogram S"
    />
  );
}
