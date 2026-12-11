import { useEffect, useRef, useState } from 'react'
import { FOUNDRY_FONT_SPECS, fetchDisplayBuffer } from '../../utils/displayMetricsLoader'
import { useInViewOnce } from '../../hooks/useScrollProgress'

const PAIRS = [
  { text: 'AV', label: 'A + V', units: -194 },
  { text: 'To', label: 'T + o', units: -217 },
  { text: 'Wa', label: 'W + a', units: -128 },
  { text: 'Ty', label: 'T + y', units: -255 },
]

/**
 * Optical Kerning Pass using Kovanov Bold (OpenType-PS) native GPOS kern table.
 * Auto-snaps from Kern Off (0 u) -> Native GPOS Kern when scrolled into view so
 * visitors immediately see the optical spacing difference.
 */
export function KerningLab() {
  const boxRef = useRef<HTMLDivElement | null>(null)
  const inView = useInViewOnce(boxRef, 0.35)
  const [opticalKern, setOpticalKern] = useState(false)
  const [userToggled, setUserToggled] = useState(false)
  const [ready, setReady] = useState(false)

  useEffect(() => {
    let mounted = true
    fetchDisplayBuffer(FOUNDRY_FONT_SPECS.kovanov).then(() => {
      if (mounted) setReady(true)
    })
    return () => {
      mounted = false
    }
  }, [])

  useEffect(() => {
    if (!inView || userToggled) return
    const id = window.setTimeout(() => setOpticalKern(true), 460)
    return () => window.clearTimeout(id)
  }, [inView, userToggled])

  return (
    <div ref={boxRef} className="border border-[var(--rule)] bg-[var(--surface)] p-5 sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-[var(--rule)]">
        <div>
          <h3 className="text-base font-medium text-[var(--ink)]">
            Optical Kerning Pass · Kovanov OpenType-PS
          </h3>
          <p className="text-sm text-[var(--ink-secondary)] mt-0.5">
            Toggle unkerned raw metrics against Kovanov&apos;s native OpenType GPOS kerning table.
          </p>
        </div>

        <div className="inline-flex border border-[var(--rule)] bg-[var(--canvas)] p-0.5">
          <button
            type="button"
            onClick={() => {
              setUserToggled(true)
              setOpticalKern(false)
            }}
            className={`px-3.5 h-10 text-xs font-mono-tech transition-colors cursor-pointer ${
              !opticalKern
                ? 'bg-[var(--ink)] text-[var(--canvas)]'
                : 'text-[var(--ink-secondary)] hover:text-[var(--ink)]'
            }`}
          >
            Kern Off
          </button>
          <button
            type="button"
            onClick={() => {
              setUserToggled(true)
              setOpticalKern(true)
            }}
            className={`px-3.5 h-10 text-xs font-mono-tech transition-colors cursor-pointer ${
              opticalKern
                ? 'bg-[var(--accent)] text-[var(--on-accent)]'
                : 'text-[var(--ink-secondary)] hover:text-[var(--ink)]'
            }`}
          >
            Native GPOS Kern
          </button>
        </div>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x divide-[var(--rule)] pt-5">
        {PAIRS.map((pair) => (
          <div key={pair.text} className="py-4 sm:py-3 px-3 flex flex-col items-center">
            <div
              style={{
                fontFamily: `'${FOUNDRY_FONT_SPECS.kovanov.family}', Georgia, serif`,
                fontKerning: opticalKern ? 'normal' : 'none',
                fontFeatureSettings: opticalKern ? '"kern" 1' : '"kern" 0',
                opacity: ready ? 1 : 0.4,
              }}
              className="text-5xl sm:text-6xl text-[var(--ink)] leading-none select-none transition-opacity"
              aria-label={`Kerning pair ${pair.text} in Kovanov`}
            >
              {pair.text}
            </div>
            <span className="font-mono-tech text-xs mt-3 text-[var(--ink-muted)]">
              {pair.label} · {opticalKern ? `${pair.units} u` : '0 u'}
            </span>
          </div>
        ))}
      </div>
    </div>
  )
}
