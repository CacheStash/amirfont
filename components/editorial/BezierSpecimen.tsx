import { useEffect, useMemo, useRef, useState } from 'react'
import { KOVANOV_DATA } from '../../data/kovanovOutlines'
import { interpolateVariableGlyph } from '../../utils/variableContour'

type GlyphKey = 'S' | '@' | '&'

/**
 * Pure shape-based OpenType Node Inspector using real Kovanov contours.
 * Both scrolling down and hovering smoothly thin the glyph vector (wght 900 -> 220)
 * with all on-curve nodes and off-curve Bezier handles tracking in sync.
 */
export function BezierSpecimen() {
  const [glyphKey, setGlyphKey] = useState<GlyphKey>('S')
  const [showNodes, setShowNodes] = useState(true)
  const [fillMode, setFillMode] = useState<'outline' | 'solid'>('outline')
  const [hoveredNodeIdx, setHoveredNodeIdx] = useState<number | null>(null)
  const [thinProgress, setThinProgress] = useState(0)

  const cardRef = useRef<HTMLDivElement | null>(null)
  const scrollTargetRef = useRef(0)
  const hoverActiveRef = useRef(false)
  const currentThinRef = useRef(0)
  const animRafRef = useRef(0)

  // Smooth rAF spring/damping loop so both hover and scroll animate fluidly
  const kickAnimation = () => {
    if (animRafRef.current) return
    const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches

    const step = () => {
      const target = Math.max(scrollTargetRef.current, hoverActiveRef.current ? 1 : 0)
      if (prefersReduced) {
        currentThinRef.current = target
        setThinProgress(target)
        animRafRef.current = 0
        return
      }

      const diff = target - currentThinRef.current
      if (Math.abs(diff) < 0.002) {
        currentThinRef.current = target
        setThinProgress(target)
        animRafRef.current = 0
        return
      }

      currentThinRef.current += diff * 0.14
      setThinProgress(currentThinRef.current)
      animRafRef.current = requestAnimationFrame(step)
    }

    animRafRef.current = requestAnimationFrame(step)
  }

  useEffect(() => {
    const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    if (prefersReduced) return

    let scrollRaf = 0
    let anchorTop: number | null = null

    const computeScroll = () => {
      const el = cardRef.current
      if (!el) return
      const rect = el.getBoundingClientRect()
      const vh = window.innerHeight || 800
      if (anchorTop === null) {
        anchorTop = Math.min(rect.top + window.scrollY, vh * 0.24)
      }
      const travelSpan = Math.max(260, Math.min(420, rect.height * 0.72))
      const raw = (anchorTop - rect.top) / travelSpan
      const clamped = Math.max(0, Math.min(1, raw))
      scrollTargetRef.current = clamped * clamped * (3 - 2 * clamped)
      kickAnimation()
    }

    const onScroll = () => {
      cancelAnimationFrame(scrollRaf)
      scrollRaf = requestAnimationFrame(computeScroll)
    }

    const onResize = () => {
      anchorTop = null
      onScroll()
    }

    computeScroll()
    window.addEventListener('scroll', onScroll, { passive: true })
    window.addEventListener('resize', onResize, { passive: true })
    return () => {
      cancelAnimationFrame(scrollRaf)
      cancelAnimationFrame(animRafRef.current)
      animRafRef.current = 0
      window.removeEventListener('scroll', onScroll)
      window.removeEventListener('resize', onResize)
    }
  }, [])

  const handleStageEnter = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerType === 'touch') return
    hoverActiveRef.current = true
    kickAnimation()
  }

  const handleStageLeave = () => {
    hoverActiveRef.current = false
    setHoveredNodeIdx(null)
    kickAnimation()
  }

  const glyph = KOVANOV_DATA.heroGlyphs[glyphKey]
  const frame = useMemo(
    () => interpolateVariableGlyph(glyph, thinProgress),
    [glyph, thinProgress],
  )
  const b = glyph.bbox

  const pad = 54
  const vbMinX = b.minX - pad
  const vbMinY = b.minY - pad
  const vbWidth = b.maxX - b.minX + pad * 2
  const vbHeight = b.maxY - b.minY + pad * 2

  const wghtValue = Math.round(900 - thinProgress * 800)
  const hoveredNode = hoveredNodeIdx !== null ? frame.nodes[hoveredNodeIdx] ?? null : null
  const smoothCount = frame.nodes.filter((n) => n.kind === 'smooth').length
  const cornerCount = frame.nodes.length - smoothCount

  const strokeW = fillMode === 'solid' ? 1.4 : 3.4
  const handleStroke = 2.5
  const handleR = 7.5
  const smoothR = 13
  const cornerHalf = 12

  return (
    <div
      ref={cardRef}
      className="relative z-[20] border border-[var(--ink)]/20 bg-[var(--surface)] flex flex-col shadow-[0_24px_60px_-28px_rgba(0,0,0,0.16)]"
    >
      {/* Top Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 border-b border-[var(--rule)] bg-[var(--surface-subtle-opaque)]">
        <div className="flex items-center gap-1">
          {(['S', '@', '&'] as GlyphKey[]).map((g) => (
            <button
              key={g}
              type="button"
              onClick={() => {
                setGlyphKey(g)
                setHoveredNodeIdx(null)
              }}
              className={`w-9 h-9 text-xs font-mono-tech font-medium border transition-colors cursor-pointer ${
                glyphKey === g
                  ? 'border-[var(--accent)] bg-[var(--accent)] text-[var(--on-accent)]'
                  : 'border-[var(--rule)] bg-[var(--surface)] text-[var(--ink-secondary)] hover:border-[var(--ink)] hover:text-[var(--ink)]'
              }`}
              aria-label={`Inspect real Kovanov glyph ${g}`}
            >
              /{g}
            </button>
          ))}
          <span className="ml-2 font-mono-tech text-[11px] text-[var(--ink-muted)] hidden sm:inline">
            Kovanov · {glyph.code} ·{' '}
            <span className={thinProgress > 0.03 ? 'text-[var(--accent)] font-medium' : ''}>
              wght {wghtValue}
            </span>
          </span>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setFillMode((v) => (v === 'outline' ? 'solid' : 'outline'))}
            className={`px-3 h-9 text-xs font-mono-tech border transition-colors cursor-pointer ${
              fillMode === 'solid'
                ? 'border-[var(--ink)] bg-[var(--ink)] text-[var(--canvas)]'
                : 'border-[var(--rule)] text-[var(--ink-secondary)] hover:border-[var(--ink)]'
            }`}
          >
            {fillMode === 'outline' ? 'Outline' : 'Filled'}
          </button>
          <button
            type="button"
            onClick={() => setShowNodes((v) => !v)}
            className={`px-3 h-9 text-xs font-mono-tech border transition-colors cursor-pointer ${
              showNodes
                ? 'border-[var(--accent)] bg-[var(--accent)] text-[var(--on-accent)]'
                : 'border-[var(--rule)] text-[var(--ink-secondary)] hover:border-[var(--ink)]'
            }`}
          >
            Nodes
          </button>
        </div>
      </div>

      {/* Interactive Variable-Weight Shape Canvas (Hover or Scroll to Thin) */}
      <div
        onPointerEnter={handleStageEnter}
        onPointerLeave={handleStageLeave}
        className="relative bg-[var(--surface)] select-none overflow-hidden p-4 sm:p-6 cursor-crosshair"
      >
        <svg
          viewBox={`${vbMinX} ${vbMinY} ${vbWidth} ${vbHeight}`}
          className="w-full h-[340px] sm:h-[430px] block"
          preserveAspectRatio="xMidYMid meet"
          role="img"
          aria-label={`OpenType contour outline of Kovanov letter ${glyphKey} with live variable weight interpolation.`}
        >
          <path
            d={frame.d}
            fillRule="evenodd"
            fill={fillMode === 'solid' ? 'var(--ink)' : 'var(--accent-soft)'}
            fillOpacity={fillMode === 'solid' ? 0.94 : 0.4}
            stroke="var(--ink)"
            strokeWidth={strokeW}
            strokeLinejoin="miter"
          />

          {showNodes && (
            <g>
              {frame.handles.map((h, i) => (
                <g key={i}>
                  <line
                    x1={h.ax}
                    y1={h.ay}
                    x2={h.hx}
                    y2={h.hy}
                    stroke="#7e7b73"
                    strokeWidth={handleStroke}
                    opacity="0.88"
                  />
                  <circle
                    cx={h.hx}
                    cy={h.hy}
                    r={handleR}
                    fill="var(--surface)"
                    stroke="#57554f"
                    strokeWidth={handleStroke}
                  />
                </g>
              ))}

              {frame.nodes.map((node, i) => {
                const isHovered = hoveredNodeIdx === i
                if (node.kind === 'smooth') {
                  return (
                    <circle
                      key={i}
                      cx={node.x}
                      cy={node.y}
                      r={isHovered ? smoothR + 3 : smoothR}
                      fill={isHovered ? '#16a34a' : 'var(--surface)'}
                      stroke="#16a34a"
                      strokeWidth={4.2}
                      className="cursor-crosshair transition-colors duration-100"
                      onMouseEnter={() => setHoveredNodeIdx(i)}
                      onMouseLeave={() => setHoveredNodeIdx(null)}
                    />
                  )
                }
                const half = isHovered ? cornerHalf + 3 : cornerHalf
                return (
                  <rect
                    key={i}
                    x={node.x - half}
                    y={node.y - half}
                    width={half * 2}
                    height={half * 2}
                    fill={isHovered ? '#2563eb' : 'var(--surface)'}
                    stroke="#2563eb"
                    strokeWidth={4.2}
                    className="cursor-crosshair transition-colors duration-100"
                    onMouseEnter={() => setHoveredNodeIdx(i)}
                    onMouseLeave={() => setHoveredNodeIdx(null)}
                  />
                )
              })}
            </g>
          )}
        </svg>
      </div>

      {/* Bottom Telemetry Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 border-t border-[var(--rule)] bg-[var(--surface-subtle-opaque)] font-mono-tech text-xs text-[var(--ink-secondary)]">
        <span>
          {hoveredNode
            ? `${hoveredNode.kind.toUpperCase()} NODE · (${Math.round(hoveredNode.x)}, ${Math.round(-hoveredNode.y)}) UPM`
            : `${cornerCount} corner · ${smoothCount} extreme smooth · Hover or scroll to thin`}
        </span>
        <span className="text-[var(--ink-muted)]">
          {thinProgress > 0.03 ? `wght ${wghtValue}` : 'Subqi Studio'}
        </span>
      </div>
    </div>
  )
}
