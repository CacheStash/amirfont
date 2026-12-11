import type { OutlineHandle, OutlineNode } from '../data/kovanovOutlines'

export interface ReadonlyGlyphInput {
  readonly d: string
  readonly thinD?: string
  readonly nodes: readonly OutlineNode[]
  readonly handles: readonly OutlineHandle[]
}

interface Pt {
  x: number
  y: number
}

interface LineSeg {
  type: 'L'
  p0: Pt
  p1: Pt
}

interface CubicSeg {
  type: 'C'
  p0: Pt
  c1: Pt
  c2: Pt
  p1: Pt
}

type Segment = LineSeg | CubicSeg

interface Contour {
  segments: Segment[]
  /** One node kind per segment start vertex */
  nodeKinds: Array<'corner' | 'smooth'>
}

export interface VariableGlyphFrame {
  d: string
  nodes: readonly OutlineNode[]
  handles: readonly OutlineHandle[]
}

export interface VariableGlyphMasters {
  black: Contour[]
  thin: Contour[]
}

const EPS = 1e-6

function dist(a: Pt, b: Pt): number {
  return Math.hypot(b.x - a.x, b.y - a.y)
}

function normalize(x: number, y: number): Pt {
  const len = Math.hypot(x, y)
  if (len < EPS) return { x: 0, y: 0 }
  return { x: x / len, y: y / len }
}

/**
 * Parse an OpenType-PS SVG path string (`M`, `L`, `C`, `Z`) into closed contours,
 * matching node kinds against the original extracted `nodes` array.
 */
function parsePathContours(dStr: string): Contour[] {
  const tokens = dStr.match(/[MLCZ]|-?\d+(?:\.\d+)?/g) ?? []
  const contours: Contour[] = []

  let i = 0
  let cur: Pt = { x: 0, y: 0 }
  let start: Pt = { x: 0, y: 0 }
  let segments: Segment[] = []

  const readNum = () => Number(tokens[i++])

  while (i < tokens.length) {
    const cmd = tokens[i++]
    if (cmd === 'M') {
      if (segments.length > 0) {
        contours.push({ segments, nodeKinds: [] })
        segments = []
      }
      cur = { x: readNum(), y: readNum() }
      start = { ...cur }
    } else if (cmd === 'L') {
      const p1 = { x: readNum(), y: readNum() }
      if (dist(cur, p1) > 0.1) {
        segments.push({ type: 'L', p0: { ...cur }, p1 })
      }
      cur = p1
    } else if (cmd === 'C') {
      const c1 = { x: readNum(), y: readNum() }
      const c2 = { x: readNum(), y: readNum() }
      const p1 = { x: readNum(), y: readNum() }
      segments.push({ type: 'C', p0: { ...cur }, c1, c2, p1 })
      cur = p1
    } else if (cmd === 'Z') {
      if (dist(cur, start) > 0.5) {
        segments.push({ type: 'L', p0: { ...cur }, p1: { ...start } })
      }
      if (segments.length > 0) {
        contours.push({ segments, nodeKinds: [] })
        segments = []
      }
      cur = { ...start }
    }
  }
  if (segments.length > 0) {
    contours.push({ segments, nodeKinds: [] })
  }

  return contours
}

function parseGlyphContours(glyph: ReadonlyGlyphInput): Contour[] {
  const contours = parsePathContours(glyph.d)

  // Assign corner/smooth kinds to each contour vertex from the reference nodes
  for (const contour of contours) {
    contour.nodeKinds = contour.segments.map((seg) => {
      const match = glyph.nodes.find((n) => Math.hypot(n.x - seg.p0.x, n.y - seg.p0.y) < 1.5)
      if (match) return match.kind
      return 'smooth'
    })
  }

  return contours
}

function evalCubic(p0: Pt, c1: Pt, c2: Pt, p1: Pt, u: number): Pt {
  const m = 1 - u
  const m2 = m * m
  const u2 = u * u
  return {
    x: m2 * m * p0.x + 3 * m2 * u * c1.x + 3 * m * u2 * c2.x + u2 * u * p1.x,
    y: m2 * m * p0.y + 3 * m2 * u * c1.y + 3 * m * u2 * c2.y + u2 * u * p1.y,
  }
}

function buildSampledEdges(contours: Contour[]): Array<[Pt, Pt]> {
  const edges: Array<[Pt, Pt]> = []
  for (const contour of contours) {
    for (const seg of contour.segments) {
      if (seg.type === 'L') {
        edges.push([seg.p0, seg.p1])
      } else {
        const steps = 10
        let prev = seg.p0
        for (let s = 1; s <= steps; s++) {
          const next = evalCubic(seg.p0, seg.c1, seg.c2, seg.p1, s / steps)
          edges.push([prev, next])
          prev = next
        }
      }
    }
  }
  return edges
}

/**
 * Ray-segment intersection distance from origin `O` in unit direction `D`.
 * Returns smallest positive `t > minT` or `Infinity`.
 */
function raycastDistance(origin: Pt, dir: Pt, edges: Array<[Pt, Pt]>, minT = 4): number {
  let best = Infinity
  for (const [a, b] of edges) {
    const ex = b.x - a.x
    const ey = b.y - a.y
    const denom = dir.x * ey - dir.y * ex
    if (Math.abs(denom) < EPS) continue
    const qpx = a.x - origin.x
    const qpy = a.y - origin.y
    const t = (qpx * ey - qpy * ex) / denom
    const u = (qpx * dir.y - qpy * dir.x) / denom
    if (t > minT && u >= -1e-4 && u <= 1 + 1e-4 && t < best) {
      best = t
    }
  }
  return best
}

function segStartTangent(seg: Segment): Pt {
  if (seg.type === 'C') {
    if (dist(seg.p0, seg.c1) > 0.25) return normalize(seg.c1.x - seg.p0.x, seg.c1.y - seg.p0.y)
    if (dist(seg.p0, seg.c2) > 0.25) return normalize(seg.c2.x - seg.p0.x, seg.c2.y - seg.p0.y)
  }
  return normalize(seg.p1.x - seg.p0.x, seg.p1.y - seg.p0.y)
}

function segEndTangent(seg: Segment): Pt {
  if (seg.type === 'C') {
    if (dist(seg.c2, seg.p1) > 0.25) return normalize(seg.p1.x - seg.c2.x, seg.p1.y - seg.c2.y)
    if (dist(seg.c1, seg.p1) > 0.25) return normalize(seg.p1.x - seg.c1.x, seg.p1.y - seg.c1.y)
  }
  return normalize(seg.p1.x - seg.p0.x, seg.p1.y - seg.p0.y)
}

function contourSignedArea(contour: Contour): number {
  let area = 0
  for (const seg of contour.segments) {
    area += seg.p0.x * seg.p1.y - seg.p1.x * seg.p0.y
  }
  return area * 0.5
}

/**
 * Compute a clean, non-self-intersecting "Thin" master contour from a "Black" master
 * using anisotropic optical thinning (stems thin stronger than hairlines, like a real
 * high-contrast variable font), local stroke-width raycast clamping, mitered corners,
 * chord-inversion protection, and tangent-preserving Bezier handle scaling.
 */
function buildThinMaster(blackContours: Contour[]): Contour[] {
  const edges = buildSampledEdges(blackContours)

  // Determine outer contour winding sign so inward-into-ink normal is always consistent.
  // In SVG y-down coords, CCW outer contour has negative signed area -> inward normal is (ty, -tx).
  let maxAbsArea = -1
  let outerSign = -1
  for (const c of blackContours) {
    const a = contourSignedArea(c)
    if (Math.abs(a) > maxAbsArea) {
      maxAbsArea = Math.abs(a)
      outerSign = a < 0 ? 1 : -1
    }
  }
  const inwardNormal = (t: Pt): Pt => ({ x: t.y * outerSign, y: -t.x * outerSign })

  // Anisotropic target erosion per side (UPM): vertical stems thin more than horizontal bars
  const TARGET_X = 48
  const TARGET_Y = 17

  const anisoOffset = (n: Pt): Pt => ({
    x: n.x * TARGET_X,
    y: n.y * TARGET_Y,
  })

  return blackContours.map((contour) => {
    const segs = contour.segments
    const count = segs.length
    const verts = segs.map((s) => s.p0)

    // 1. Compute raw inward displacement per vertex (with miter at corners + local raycast clamp)
    const offsets: Pt[] = new Array(count)

    for (let i = 0; i < count; i++) {
      const prevSeg = segs[(i - 1 + count) % count]
      const nextSeg = segs[i]

      const tIn = segEndTangent(prevSeg)
      const tOut = segStartTangent(nextSeg)
      const nIn = inwardNormal(tIn)
      const nOut = inwardNormal(tOut)

      const dIn = anisoOffset(nIn)
      const dOut = anisoOffset(nOut)

      let dx: number
      let dy: number

      const dotN = nIn.x * nOut.x + nIn.y * nOut.y
      if (dotN > 0.96) {
        // Smooth junction: average normal offset
        dx = (dIn.x + dOut.x) * 0.5
        dy = (dIn.y + dOut.y) * 0.5
      } else {
        // Corner junction: exact intersection of shifted tangent lines
        const pA = { x: dIn.x, y: dIn.y }
        const pB = { x: dOut.x, y: dOut.y }
        const denom = tIn.x * tOut.y - tIn.y * tOut.x
        if (Math.abs(denom) > 0.08) {
          const s = ((pB.x - pA.x) * tOut.y - (pB.y - pA.y) * tOut.x) / denom
          dx = pA.x + s * tIn.x
          dy = pA.y + s * tIn.y
          // Clamp miter spike
          const maxMiter = Math.max(Math.hypot(dIn.x, dIn.y), Math.hypot(dOut.x, dOut.y)) * 1.55
          const mag = Math.hypot(dx, dy)
          if (mag > maxMiter) {
            dx = (dx / mag) * maxMiter
            dy = (dy / mag) * maxMiter
          }
        } else {
          dx = (dIn.x + dOut.x) * 0.5
          dy = (dIn.y + dOut.y) * 0.5
        }
      }

      // Local stroke thickness raycast clamp along displacement direction
      const mag = Math.hypot(dx, dy)
      if (mag > EPS) {
        const dir = { x: dx / mag, y: dy / mag }
        const localWidth = raycastDistance(verts[i], dir, edges, 4)
        const maxSafe = Number.isFinite(localWidth) ? localWidth * 0.36 : mag
        if (mag > maxSafe) {
          const scale = maxSafe / mag
          dx *= scale
          dy *= scale
        }
      }

      offsets[i] = { x: dx, y: dy }
    }

    // 2. Iterative chord-inversion guard: ensure no segment reverses or collapses (< 36% of original)
    for (let iter = 0; iter < 14; iter++) {
      let adjusted = false
      for (let i = 0; i < count; i++) {
        const j = (i + 1) % count
        const ex = verts[j].x - verts[i].x
        const ey = verts[j].y - verts[i].y
        const eLenSq = ex * ex + ey * ey
        if (eLenSq < 1) continue

        const nx = verts[j].x + offsets[j].x - (verts[i].x + offsets[i].x)
        const ny = verts[j].y + offsets[j].y - (verts[i].y + offsets[i].y)
        const proj = (nx * ex + ny * ey) / eLenSq

        if (proj < 0.36) {
          // Damp the vertex offset(s) that are shortening this chord
          const shrinkI = (offsets[i].x * ex + offsets[i].y * ey) / eLenSq // positive = moves toward j
          const shrinkJ = -(offsets[j].x * ex + offsets[j].y * ey) / eLenSq // positive = moves toward i
          if (shrinkI > 0.05) {
            offsets[i].x *= 0.78
            offsets[i].y *= 0.78
            adjusted = true
          }
          if (shrinkJ > 0.05) {
            offsets[j].x *= 0.78
            offsets[j].y *= 0.78
            adjusted = true
          }
        }
      }
      if (!adjusted) break
    }

    // 3. Reconstruct shifted segments with tangent-preserving proportional handle lengths
    const newVerts = verts.map((v, idx) => ({
      x: v.x + offsets[idx].x,
      y: v.y + offsets[idx].y,
    }))

    const thinSegs: Segment[] = segs.map((seg, idx) => {
      const p0 = newVerts[idx]
      const p1 = newVerts[(idx + 1) % count]

      if (seg.type === 'L') {
        return { type: 'L', p0, p1 }
      }

      const origChord = Math.max(dist(seg.p0, seg.p1), 1)
      const newChord = dist(p0, p1)
      const ratio = Math.max(0.35, Math.min(1.35, newChord / origChord))

      return {
        type: 'C',
        p0,
        c1: {
          x: p0.x + (seg.c1.x - seg.p0.x) * ratio,
          y: p0.y + (seg.c1.y - seg.p0.y) * ratio,
        },
        c2: {
          x: p1.x + (seg.c2.x - seg.p1.x) * ratio,
          y: p1.y + (seg.c2.y - seg.p1.y) * ratio,
        },
        p1,
      }
    })

    return {
      segments: thinSegs,
      nodeKinds: contour.nodeKinds,
    }
  })
}

const masterCache = new WeakMap<ReadonlyGlyphInput, VariableGlyphMasters>()

export function getVariableGlyphMasters(glyph: ReadonlyGlyphInput): VariableGlyphMasters {
  let cached = masterCache.get(glyph)
  if (!cached) {
    const black = parseGlyphContours(glyph)
    let thin: Contour[] | null = null

    // Use real Kovanov-Thin.otf master contours when provided and topologically compatible
    if (glyph.thinD) {
      const parsedThin = parsePathContours(glyph.thinD)
      const compatible =
        parsedThin.length === black.length &&
        parsedThin.every(
          (tc, ci) =>
            tc.segments.length === black[ci].segments.length &&
            tc.segments.every((seg, si) => seg.type === black[ci].segments[si].type),
        )
      if (compatible) {
        thin = parsedThin.map((tc, ci) => ({
          segments: tc.segments,
          nodeKinds: black[ci].nodeKinds,
        }))
      }
    }

    cached = { black, thin: thin ?? buildThinMaster(black) }
    masterCache.set(glyph, cached)
  }
  return cached
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t
}

function fmt(n: number): string {
  return (Math.round(n * 10) / 10).toString()
}

/**
 * Linearly interpolate between Black (t = 0) and Thin (t = 1) variable masters,
 * returning synchronized SVG path `d`, on-curve `nodes`, and off-curve `handles`.
 */
export function interpolateVariableGlyph(
  glyph: ReadonlyGlyphInput,
  tRaw: number,
): VariableGlyphFrame {
  const t = Math.max(0, Math.min(1, tRaw))
  if (t <= 0.001) {
    return {
      d: glyph.d,
      nodes: glyph.nodes,
      handles: glyph.handles,
    }
  }

  const { black, thin } = getVariableGlyphMasters(glyph)
  const dParts: string[] = []
  const nodes: OutlineNode[] = []
  const handles: OutlineHandle[] = []

  for (let ci = 0; ci < black.length; ci++) {
    const bSegs = black[ci].segments
    const tSegs = thin[ci].segments
    const kinds = black[ci].nodeKinds

    for (let si = 0; si < bSegs.length; si++) {
      const bs = bSegs[si]
      const ts = tSegs[si]

      const p0x = lerp(bs.p0.x, ts.p0.x, t)
      const p0y = lerp(bs.p0.y, ts.p0.y, t)
      const p1x = lerp(bs.p1.x, ts.p1.x, t)
      const p1y = lerp(bs.p1.y, ts.p1.y, t)

      if (si === 0) {
        dParts.push(`M ${fmt(p0x)} ${fmt(p0y)}`)
      }

      nodes.push({ x: p0x, y: p0y, kind: kinds[si] })

      if (bs.type === 'L' || ts.type === 'L') {
        // Skip redundant final L if it returns to start before Z
        if (si < bSegs.length - 1) {
          dParts.push(`L ${fmt(p1x)} ${fmt(p1y)}`)
        }
      } else {
        const c1x = lerp(bs.c1.x, ts.c1.x, t)
        const c1y = lerp(bs.c1.y, ts.c1.y, t)
        const c2x = lerp(bs.c2.x, ts.c2.x, t)
        const c2y = lerp(bs.c2.y, ts.c2.y, t)

        dParts.push(`C ${fmt(c1x)} ${fmt(c1y)} ${fmt(c2x)} ${fmt(c2y)} ${fmt(p1x)} ${fmt(p1y)}`)

        if (Math.hypot(c1x - p0x, c1y - p0y) > 1) {
          handles.push({ ax: p0x, ay: p0y, hx: c1x, hy: c1y })
        }
        if (Math.hypot(c2x - p1x, c2y - p1y) > 1) {
          handles.push({ ax: p1x, ay: p1y, hx: c2x, hy: c2y })
        }
      }
    }

    dParts.push('Z')
  }

  return {
    d: dParts.join(' '),
    nodes,
    handles,
  }
}
