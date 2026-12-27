import { useEffect, useRef, type ReactNode } from 'react';

interface PerspectiveShowcaseProps {
  children: ReactNode;
  className?: string;
}

/**
 * Scroll-driven 3D Perspective Tilt-Up & Scale-to-Full Showcase:
 * Starts slightly smaller and angled in 3D space as it enters from below,
 * then smoothly straightens to 0deg and expands to 100% scale once centered.
 * Writes directly to DOM styles inside rAF — zero React re-renders per frame.
 */
export function PerspectiveShowcase({ children, className = '' }: PerspectiveShowcaseProps) {
  const outerRef = useRef<HTMLDivElement | null>(null);
  const innerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const outer = outerRef.current;
    const inner = innerRef.current;
    if (!outer || !inner) return;

    const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced) {
      inner.style.transform = 'none';
      inner.style.opacity = '1';
      return;
    }

    let rafId = 0;
    const update = () => {
      const rect = outer.getBoundingClientRect();
      const vh = window.innerHeight || 800;
      const isCompact = window.innerWidth < 1024;
      const raw = (vh * 0.96 - rect.top) / Math.max(220, vh * (isCompact ? 0.52 : 0.65));
      const c = Math.max(0, Math.min(1, raw));
      const e = c * c * (3 - 2 * c);

      // Anchor from top and keep scale/rotation subtle on tall catalogs
      // so iPad/mobile never shows a giant empty gap or WebKit preserve-3d clipping.
      const scale = isCompact ? 0.94 + 0.06 * e : 0.88 + 0.12 * e;
      const rotX = (1 - e) * (isCompact ? 10 : 16);
      const rotY = (1 - e) * (isCompact ? 0 : -4);
      const ty = (1 - e) * (isCompact ? 28 : 48);
      const opacity = 0.82 + 0.18 * e;

      inner.style.transform = `translate3d(0, ${ty.toFixed(1)}px, 0) scale(${scale.toFixed(4)}) rotateX(${rotX.toFixed(2)}deg) rotateY(${rotY.toFixed(2)}deg)`;
      inner.style.opacity = opacity.toFixed(3);
    };

    const onScroll = () => {
      cancelAnimationFrame(rafId);
      rafId = requestAnimationFrame(update);
    };

    update();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll, { passive: true });
    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
    };
  }, []);

  return (
    <div
      ref={outerRef}
      style={{ perspective: '1200px' }}
      className={className}
    >
      <div
        ref={innerRef}
        className="will-change-transform origin-top"
        style={{ WebkitBackfaceVisibility: 'hidden', backfaceVisibility: 'hidden' }}
      >
        {children}
      </div>
    </div>
  );
}
