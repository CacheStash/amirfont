import React, { useEffect, useRef, useState } from 'react';

interface LoaderNode {
  nx: number;
  ny: number;
  r: number;
  phase: number;
  speedX: number;
  speedY: number;
  ampX: number;
  ampY: number;
  glow: number;
}

interface LoaderEdge {
  a: number;
  b: number;
}

function seededRandom(seed: number) {
  let s = seed;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

function buildLoaderMesh(count: number): { nodes: LoaderNode[]; edges: LoaderEdge[] } {
  const rand = seededRandom(7001);
  const nodes: LoaderNode[] = [];
  const cols = 8;
  const rows = Math.ceil(count / cols);
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      if (nodes.length >= count) break;
      nodes.push({
        nx: -0.12 + ((c + 0.1 + rand() * 0.8) / cols) * 1.24,
        ny: -0.1 + ((r + 0.1 + rand() * 0.8) / rows) * 1.2,
        r: rand() > 0.72 ? 2.4 : 1.4,
        phase: rand() * Math.PI * 2,
        speedX: 0.6 + rand() * 0.8,
        speedY: 0.55 + rand() * 0.75,
        ampX: 12 + rand() * 14,
        ampY: 10 + rand() * 12,
        glow: 0,
      });
    }
  }

  const edges: LoaderEdge[] = [];
  const seen = new Set<string>();
  for (let i = 0; i < nodes.length; i++) {
    const dists: Array<{ j: number; d: number }> = [];
    for (let j = 0; j < nodes.length; j++) {
      if (i === j) continue;
      const dx = (nodes[i].nx - nodes[j].nx) * 1.4;
      const dy = nodes[i].ny - nodes[j].ny;
      const d = Math.hypot(dx, dy);
      if (d < 0.28) dists.push({ j, d });
    }
    dists.sort((a, b) => a.d - b.d);
    for (const n of dists.slice(0, 3)) {
      const a = Math.min(i, n.j);
      const b = Math.max(i, n.j);
      const key = `${a}-${b}`;
      if (!seen.has(key)) {
        seen.add(key);
        edges.push({ a, b });
      }
    }
  }
  return { nodes, edges };
}

/**
 * Full-Screen Living Constellation 0 -> 100% Preloader.
 * Matches the site's organically drifting bleeding polygon mesh + random glowing sparks,
 * dissolving seamlessly into the main page's ScrollConstellation.
 */
export const Preloader: React.FC = () => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [pct, setPct] = useState(0);
  const [exiting, setExiting] = useState(false);
  const [done, setDone] = useState(false);

  useEffect(() => {
    const markPreloaderComplete = () => {
      try {
        (window as unknown as { __SUBQI_PRELOADER_DONE__?: boolean }).__SUBQI_PRELOADER_DONE__ = true;
        window.dispatchEvent(new CustomEvent('subqi:preloader-done'));
      } catch (_) {}
    };

    const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced) {
      setDone(true);
      markPreloaderComplete();
      return;
    }

    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    const mesh = buildLoaderMesh(56);

    let vw = window.innerWidth;
    let vh = window.innerHeight;
    const resize = () => {
      if (!canvas || !ctx) return;
      vw = window.innerWidth;
      vh = window.innerHeight;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = vw * dpr;
      canvas.height = vh * dpr;
      canvas.style.width = `${vw}px`;
      canvas.style.height = `${vh}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    window.addEventListener('resize', resize, { passive: true });

    let rafId = 0;
    let exited = false;
    const duration = 1020;
    const start = performance.now();
    let lastSparkAt = 0;

    const tick = (now: number) => {
      const elapsed = now - start;
      const t = Math.min(1, elapsed / duration);
      const eased = 1 - Math.pow(1 - t, 2.3);
      const nextPct = Math.round(eased * 100);
      setPct(nextPct);

      if (now - lastSparkAt > 90 && t < 1) {
        lastSparkAt = now;
        const pick = Math.floor(Math.random() * mesh.nodes.length);
        mesh.nodes[pick].glow = 0.85 + Math.random() * 0.15;
      }

      if (ctx) {
        ctx.clearRect(0, 0, vw, vh);
        const time = now * 0.0007;
        const coords = mesh.nodes.map((n) => {
          n.glow = n.glow > 0.01 ? n.glow * 0.945 : 0;
          return {
            x: n.nx * vw + Math.sin(time * n.speedX + n.phase) * n.ampX,
            y: n.ny * vh + Math.cos(time * n.speedY + n.phase) * n.ampY,
          };
        });

        ctx.lineWidth = 0.9;
        const baseEdgeAlpha = 0.06 + eased * 0.12;
        for (const e of mesh.edges) {
          const a = coords[e.a];
          const b = coords[e.b];
          const g = Math.max(mesh.nodes[e.a].glow, mesh.nodes[e.b].glow);
          const alpha = baseEdgeAlpha + g * 0.28;
          ctx.strokeStyle =
            g > 0.15
              ? `rgba(92, 150, 255, ${alpha.toFixed(3)})`
              : `rgba(185, 204, 255, ${alpha.toFixed(3)})`;
          ctx.beginPath();
          ctx.moveTo(a.x, a.y);
          ctx.lineTo(b.x, b.y);
          ctx.stroke();
        }

        for (let i = 0; i < mesh.nodes.length; i++) {
          const n = mesh.nodes[i];
          const c = coords[i];
          if (n.glow > 0.04) {
            const haloR = 11 + n.glow * 15;
            const grad = ctx.createRadialGradient(c.x, c.y, 0.5, c.x, c.y, haloR);
            grad.addColorStop(0, `rgba(225, 238, 255, ${(n.glow * 0.72).toFixed(3)})`);
            grad.addColorStop(0.45, `rgba(77, 136, 255, ${(n.glow * 0.3).toFixed(3)})`);
            grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
            ctx.fillStyle = grad;
            ctx.beginPath();
            ctx.arc(c.x, c.y, haloR, 0, Math.PI * 2);
            ctx.fill();
          }

          const alpha = 0.18 + eased * 0.22 + n.glow * 0.6;
          ctx.fillStyle =
            n.glow > 0.18
              ? `rgba(235, 244, 255, ${Math.min(1, alpha).toFixed(3)})`
              : `rgba(120, 168, 255, ${Math.min(0.7, alpha).toFixed(3)})`;
          ctx.beginPath();
          ctx.arc(c.x, c.y, n.r + n.glow * 1.8, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      if (t < 1) {
        rafId = requestAnimationFrame(tick);
      } else if (!exited) {
        exited = true;
        window.setTimeout(() => setExiting(true), 140);
        window.setTimeout(() => {
          setDone(true);
          markPreloaderComplete();
        }, 740);
      }
    };

    rafId = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
    };
  }, []);

  if (done) return null;

  return (
    <div
      aria-hidden="true"
      className={`fixed inset-0 z-[1200] bg-[#0d0d0c] text-[#f2f0ea] flex flex-col justify-between p-6 sm:p-10 transition-all duration-600 ease-[cubic-bezier(0.83,0,0.17,1)] ${
        exiting ? 'opacity-0 pointer-events-none' : 'opacity-100'
      }`}
    >
      <canvas ref={canvasRef} className="absolute inset-0 pointer-events-none" />

      <div className="relative z-10 flex items-center justify-between font-mono-tech text-xs text-[#8a877e]">
        <span className="inline-flex items-center gap-2">
          <span className="inline-block w-2 h-2 rounded-full bg-[#4d88ff]" />
          SUBQI STUDIO — TYPE FOUNDRY
        </span>
        <span>YOGYAKARTA · ID</span>
      </div>

      <div className="relative z-10 flex flex-col gap-5">
        <div className="h-px w-full bg-[#262522] relative overflow-hidden">
          <div
            className="absolute inset-y-0 left-0 bg-[#4d88ff] transition-[width] duration-75"
            style={{ width: `${pct}%` }}
          />
        </div>
        <div className="flex items-end justify-between gap-4">
          <span className="font-mono-tech text-xs text-[#8a877e] uppercase">
            Initializing foundry specimens
          </span>
          <div className="font-medium tracking-[-0.04em] leading-none tabular-nums text-[clamp(3.75rem,11vw,9.5rem)] text-[#f2f0ea]">
            {String(pct).padStart(2, '0')}
            <sup className="text-[0.3em] text-[#4d88ff] font-mono-tech ml-1 align-super">%</sup>
          </div>
        </div>
      </div>
    </div>
  );
};
