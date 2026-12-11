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
      const raw = (vh * 0.96 - rect.top) / Math.max(260, vh * 0.8);
      const c = Math.max(0, Math.min(1, raw));
      const e = c * c * (3 - 2 * c);

      const scale = 0.58 + 0.42 * e;
      const rotX = (1 - e) * 28;
      const rotY = (1 - e) * -11;
      const rotZ = (1 - e) * -3.5;
      const ty = (1 - e) * 96;
      const opacity = 0.55 + 0.45 * e;

      inner.style.transform = `translate3d(0, ${ty.toFixed(1)}px, 0) scale(${scale.toFixed(4)}) rotateX(${rotX.toFixed(2)}deg) rotateY(${rotY.toFixed(2)}deg) rotateZ(${rotZ.toFixed(2)}deg)`;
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
      style={{ perspective: '1100px' }}
      className={className}
    >
      <div
        ref={innerRef}
        style={{ transformStyle: 'preserve-3d' }}
        className="will-change-transform origin-center"
      >
        {children}
      </div>
    </div>
  );
}
