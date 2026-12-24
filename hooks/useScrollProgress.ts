import { useEffect, useState, type RefObject } from 'react'

/**
 * Returns a normalized 0..1 progress as an element scrolls through the viewport.
 * 0 = element top enters bottom of viewport, 1 = element passes upper viewport.
 * Responds live to prefers-reduced-motion changes without requiring a reload.
 */
export function useElementScrollProgress(
  ref: RefObject<HTMLElement | null>,
  initial = 0,
  reducedFallback = 1,
) {
  const [progress, setProgress] = useState(initial)

  useEffect(() => {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)')
    let rafId = 0

    const compute = () => {
      if (mq.matches) {
        setProgress(reducedFallback)
        return
      }
      if (!ref.current) return
      const rect = ref.current.getBoundingClientRect()
      const vh = window.innerHeight || 800
      const total = vh + rect.height * 0.55
      const raw = (vh * 0.92 - rect.top) / total
      setProgress(Math.max(0, Math.min(1, raw)))
    }

    const onScroll = () => {
      if (mq.matches) return
      cancelAnimationFrame(rafId)
      rafId = requestAnimationFrame(compute)
    }

    const onMotionChange = () => {
      cancelAnimationFrame(rafId)
      compute()
    }

    compute()
    window.addEventListener('scroll', onScroll, { passive: true })
    window.addEventListener('resize', onScroll, { passive: true })
    if (typeof mq.addEventListener === 'function') {
      mq.addEventListener('change', onMotionChange)
    }
    return () => {
      cancelAnimationFrame(rafId)
      window.removeEventListener('scroll', onScroll)
      window.removeEventListener('resize', onScroll)
      if (typeof mq.removeEventListener === 'function') {
        mq.removeEventListener('change', onMotionChange)
      }
    }
  }, [ref, reducedFallback])

  return progress
}

/**
 * Triggers once when an element enters the viewport (for crisp staggered reveals).
 */
export function useInViewOnce(ref: RefObject<HTMLElement | null>, threshold = 0.16) {
  const [inView, setInView] = useState(false)

  useEffect(() => {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)')
    if (mq.matches) {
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

    const onMotionChange = () => {
      if (mq.matches) {
        setInView(true)
        obs.disconnect()
      }
    }
    if (typeof mq.addEventListener === 'function') {
      mq.addEventListener('change', onMotionChange)
    }
    return () => {
      obs.disconnect()
      if (typeof mq.removeEventListener === 'function') {
        mq.removeEventListener('change', onMotionChange)
      }
    }
  }, [ref, threshold])

  return inView
}
