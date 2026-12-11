import { useEffect, useState, type RefObject } from 'react'

/**
 * Returns a normalized 0..1 progress as an element scrolls through the viewport.
 * 0 = element top enters bottom of viewport, 1 = element passes upper viewport.
 */
export function useElementScrollProgress(ref: RefObject<HTMLElement | null>, initial = 0) {
  const [progress, setProgress] = useState(initial)

  useEffect(() => {
    const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    if (prefersReduced) {
      setProgress(1)
      return
    }

    let rafId = 0
    const compute = () => {
      if (!ref.current) return
      const rect = ref.current.getBoundingClientRect()
      const vh = window.innerHeight || 800
      const total = vh + rect.height * 0.55
      const raw = (vh * 0.92 - rect.top) / total
      setProgress(Math.max(0, Math.min(1, raw)))
    }

    const onScroll = () => {
      cancelAnimationFrame(rafId)
      rafId = requestAnimationFrame(compute)
    }

    compute()
    window.addEventListener('scroll', onScroll, { passive: true })
    window.addEventListener('resize', onScroll, { passive: true })
    return () => {
      cancelAnimationFrame(rafId)
      window.removeEventListener('scroll', onScroll)
      window.removeEventListener('resize', onScroll)
    }
  }, [ref])

  return progress
}

/**
 * Triggers once when an element enters the viewport (for crisp staggered reveals).
 */
export function useInViewOnce(ref: RefObject<HTMLElement | null>, threshold = 0.16) {
  const [inView, setInView] = useState(false)

  useEffect(() => {
    const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    if (prefersReduced) {
      setInView(true)
      return
    }
    const el = ref.current
    if (!el) return

    const obs = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting) {
          setInView(true)
          obs.disconnect()
        }
      },
      { threshold },
    )
    obs.observe(el)
    return () => obs.disconnect()
  }, [ref, threshold])

  return inView
}
