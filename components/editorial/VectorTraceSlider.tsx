import { useEffect, useRef, useState } from 'react'
import { MoveHorizontal } from 'lucide-react'
import { KOVANOV_DATA } from '../../data/kovanovOutlines'
import { useElementScrollProgress } from '../../hooks/useScrollProgress'

/**
 * Interactive Vector Proof Comparator using real Kovanov Black contours ("KOVANOV"):
 * Auto-sweeps divider smoothly on scroll until the user manually drags it.
 */
export function VectorTraceSlider() {
  const wrapperRef = useRef<HTMLDivElement | null>(null)
  const containerRef = useRef<HTMLDivElement | null>(null)
  const scrollProgress = useElementScrollProgress(wrapperRef, 0.35)
  const [split, setSplit] = useState(45)
  const [manual, setManual] = useState(false)
  const [dragging, setDragging] = useState(false)

  useEffect(() => {
    if (manual) return
    // Smooth scroll-driven sweep from 22% to 72% across the word
    const next = 22 + scrollProgress * 50
    setSplit(Math.max(18, Math.min(78, next)))
  }, [scrollProgress, manual])

  const word = KOVANOV_DATA.traceWord
  const m = KOVANOV_DATA.metrics
  const totalNodes = word.glyphs.reduce((sum, g) => sum + g.nodes.length, 0)
  const totalHandles = word.glyphs.reduce((sum, g) => sum + g.handles.length, 0)

  // Symmetrical framing around KOVANOV (zero descenders -> 100% balanced, never clipped)
  const padX = 240
  const vbMinX = -padX
  const vbWidth = word.totalWidth + padX * 2
  const vbMinY = -m.capHeight - 140
  const vbHeight = m.capHeight + 280

  const updateFromClientX = (clientX: number) => {
    if (!containerRef.current) return
    const rect = containerRef.current.getBoundingClientRect()
    const pct = ((clientX - rect.left) / rect.width) * 100
    setSplit(Math.max(8, Math.min(92, pct)))
  }

  const onPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId)
    setManual(true)
    setDragging(true)
    updateFromClientX(e.clientX)
  }

  const onPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragging) return
    updateFromClientX(e.clientX)
  }

  const onPointerUp = () => setDragging(false)

  return (
    <div ref={wrapperRef} className="border border-[var(--rule)] bg-[var(--surface)] overflow-hidden">
      {/* Header Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-3.5 border-b border-[var(--rule)] bg-[var(--surface-subtle-opaque)]">
        <div className="flex items-center gap-2.5">
          <span className="inline-block w-2 h-2 bg-[var(--accent)]" aria-hidden="true" />
          <span className="font-mono-tech text-xs text-[var(--ink)]">
            VECTOR OUTLINE &amp; NODES AT EXTREMES · KOVANOV BLACK
          </span>
        </div>
        <span className="font-mono-tech text-xs text-[var(--ink-muted)]">
          Drag divider · {totalNodes} nodes · {totalHandles} Bezier handles
        </span>
      </div>

      {/* Interactive Split Stage */}
      <div
        ref={containerRef}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
        className="relative h-[260px] sm:h-[340px] lg:h-[400px] w-full select-none cursor-ew-resize touch-none overflow-hidden"
        role="slider"
        aria-label="Compare solid colored Kovanov Black display typography against its OpenType Bezier outline with nodes at extremes"
        aria-valuemin={8}
        aria-valuemax={92}
        aria-valuenow={Math.round(split)}
        tabIndex={0}
        onKeyDown={(e) => {
          if (e.key === 'ArrowLeft') setSplit((s) => Math.max(8, s - 4))
          if (e.key === 'ArrowRight') setSplit((s) => Math.min(92, s + 4))
        }}
      >
        {/* RIGHT / BASE LAYER: Clean Hero-Style OpenType Outline + Large Nodes at Extremes */}
        <div className="absolute inset-0 z-0 bg-[var(--surface)]">
          <svg
            viewBox={`${vbMinX} ${vbMinY} ${vbWidth} ${vbHeight}`}
            className="w-full h-full relative z-10"
            preserveAspectRatio="xMidYMid meet"
          >
            {word.glyphs.map((g, gi) => (
              <g key={`${g.char}-${gi}`} transform={`translate(${g.offsetX}, 0)`}>
                {/* Crisp OpenType Contour Outline (Hero Style) */}
                <path
                  d={g.d}
                  fillRule="evenodd"
                  fill="var(--accent-soft)"
                  fillOpacity="0.45"
                  stroke="var(--ink)"
                  strokeWidth="6.5"
                  strokeLinejoin="miter"
                />

                {/* Off-curve Bezier handles */}
                {g.handles.map((h, hi) => (
                  <g key={hi}>
                    <line
                      x1={h.ax}
                      y1={h.ay}
                      x2={h.hx}
                      y2={h.hy}
                      stroke="#7e7b73"
                      strokeWidth="4.2"
                      opacity="0.85"
                    />
                    <circle
                      cx={h.hx}
                      cy={h.hy}
                      r="11"
                      fill="var(--surface)"
                      stroke="#57554f"
                      strokeWidth="4"
                    />
                  </g>
                ))}

                {/* Prominent On-Curve Nodes: Blue Square (Corner) + Green Circle (Smooth Extreme) */}
                {g.nodes.map((n, ni) =>
                  n.kind === 'smooth' ? (
                    <circle
                      key={ni}
                      cx={n.x}
                      cy={n.y}
                      r="18"
                      fill="var(--surface)"
                      stroke="#16a34a"
                      strokeWidth="6.5"
                    />
                  ) : (
                    <rect
                      key={ni}
                      x={n.x - 16}
                      y={n.y - 16}
                      width="32"
                      height="32"
                      fill="var(--surface)"
                      stroke="#2563eb"
                      strokeWidth="6.5"
                    />
                  ),
                )}
              </g>
            ))}
          </svg>

          <span className="absolute bottom-4 right-4 z-20 font-mono-tech text-[11px] px-2.5 py-1 bg-[var(--ink)] text-[var(--canvas)]">
            NODES AT EXTREMES · {totalNodes} PTS
          </span>
        </div>

        {/* LEFT CLIPPED LAYER: Solid Colored Typography Block */}
        <div
          className="absolute inset-0 z-20 bg-[#0044ff]"
          style={{ clipPath: `inset(0 ${100 - split}% 0 0)` }}
        >
          <svg
            viewBox={`${vbMinX} ${vbMinY} ${vbWidth} ${vbHeight}`}
            className="w-full h-full relative z-10"
            preserveAspectRatio="xMidYMid meet"
          >
            {word.glyphs.map((g, gi) => (
              <g key={`${g.char}-${gi}`} transform={`translate(${g.offsetX}, 0)`}>
                <path d={g.d} fillRule="evenodd" fill="#faf9f5" />
              </g>
            ))}
          </svg>

          <span className="absolute bottom-4 left-4 z-20 font-mono-tech text-[11px] px-2.5 py-1 bg-white text-[#0044ff] font-medium">
            SOLID COLOR BLOCK · KOVANOV BLACK
          </span>
        </div>

        {/* Draggable Divider Handle */}
        <div
          className="absolute top-0 bottom-0 z-30 w-0.5 bg-[var(--ink)] pointer-events-none"
          style={{ left: `${split}%` }}
        >
          <div className="absolute top-1/2 -translate-y-1/2 -translate-x-1/2 w-11 h-11 bg-[var(--ink)] text-[var(--canvas)] flex items-center justify-center shadow-lg border-2 border-[var(--surface)]">
            <MoveHorizontal className="w-4 h-4" />
          </div>
        </div>
      </div>
    </div>
  )
}
