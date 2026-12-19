import { useEffect, useRef } from 'react'

interface WorldNode {
  nx: number       // -0.14 .. 1.14 (bleeds organically past left/right edges)
  ny: number       // -0.02 .. 1.03 across full document height
  r: number
  parallax: number // 0.54 (deep sky) or 0.84 (near mesh)
  phase: number
  speedX: number
  speedY: number
  ampX: number
  ampY: number
  isPrimary: boolean
  glow: number     // 0..1 transient random scroll-triggered glow pulse
}

interface Edge {
  a: number
  b: number
}

function seededRandom(seed: number) {
  let s = seed
  return () => {
    s = (s * 16807) % 2147483647
    return (s - 1) / 2147483646
  }
}

const WORLD_ASPECT = 5.2

function buildWorldConstellation(count: number): { nodes: WorldNode[]; edges: Edge[] } {
  const rand = seededRandom(4096)
  const nodes: WorldNode[] = []

  const cols = 7
  const rows = Math.ceil(count / cols)
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      if (nodes.length >= count) break
      const nx = -0.14 + ((c + 0.1 + rand() * 0.8) / cols) * 1.28
      const ny = (r + 0.1 + rand() * 0.8) / rows
      const isNear = rand() > 0.42
      nodes.push({
        nx,
        ny,
        r: rand() > 0.78 ? 2.2 : 1.3,
        parallax: isNear ? 0.84 : 0.54,
        phase: rand() * Math.PI * 2,
        speedX: 0.45 + rand() * 0.65,
        speedY: 0.4 + rand() * 0.6,
        ampX: 10 + rand() * 14,
        ampY: 8 + rand() * 12,
        isPrimary: rand() > 0.76,
        glow: 0,
      })
    }
  }

  const edges: Edge[] = []
  const seen = new Set<string>()
  for (let i = 0; i < nodes.length; i++) {
    const dists: Array<{ j: number; d: number }> = []
    for (let j = 0; j < nodes.length; j++) {
      if (i === j) continue
      if (Math.abs(nodes[i].parallax - nodes[j].parallax) > 0.1) continue
      const dx = nodes[i].nx - nodes[j].nx
      const dy = (nodes[i].ny - nodes[j].ny) * WORLD_ASPECT
      const d = Math.hypot(dx, dy)
      if (d < 0.34) dists.push({ j, d })
    }
    dists.sort((a, b) => a.d - b.d)
    for (const n of dists.slice(0, 3)) {
      const a = Math.min(i, n.j)
      const b = Math.max(i, n.j)
      const key = `${a}-${b}`
      if (!seen.has(key)) {
        seen.add(key)
        edges.push({ a, b })
      }
    }
  }

  return { nodes, edges }
}

const WORLD_CONSTELLATION = buildWorldConstellation(210)

/**
 * Full-Page Living Constellation Mesh:
 * - Always 100% visible across the entire document at a calm, non-intrusive opacity
 * - Nodes & polygon edges drift continuously in gentle organic motion
 * - Scrolling triggers random subsets of visible stars to softly ignite with a glow halo
 */
export function ScrollConstellation({ dark }: { dark: boolean }) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null)
  const darkRef = useRef(dark)
  darkRef.current = dark

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return

    const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    let vw = window.innerWidth
    let vh = window.innerHeight
    let scaleX = Math.max(vw, 720)
    let tileH = scaleX * WORLD_ASPECT
    let targetScrollY = window.scrollY
    let smoothScrollY = window.scrollY
    let lastScrollY = window.scrollY
    let pointerX = -999
    let pointerY = -999
    let rafId = 0
    let lastDrawAt = 0
    let lastBoundsAt = 0
    let cachedWhiteRect: DOMRect | null = null
    let cachedBlueRect: DOMRect | null = null

    const getWrappedY = (n: WorldNode, scrollY: number) => {
      const rawY = n.ny * tileH - scrollY * n.parallax
      return ((((rawY + 180) % tileH) + tileH) % tileH) - 180
    }

    const resize = () => {
      vw = window.innerWidth
      vh = window.innerHeight
      // Keep aspect ratio isotropic regardless of document height or loading state
      scaleX = Math.max(vw, 720)
      tileH = scaleX * WORLD_ASPECT
      const dpr = vw < 768
        ? Math.min(window.devicePixelRatio || 1, 1.25)
        : Math.min(window.devicePixelRatio || 1, 1.75)
      canvas.width = vw * dpr
      canvas.height = vh * dpr
      canvas.style.width = `${vw}px`
      canvas.style.height = `${vh}px`
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    }

    const triggerRandomScrollSparks = (scrollDelta: number) => {
      const intensity = Math.min(1, Math.abs(scrollDelta) / 45)
      if (intensity < 0.08) return

      // Pick a few random visible nodes on screen to softly glow
      const visibleIndices: number[] = []
      for (let i = 0; i < WORLD_CONSTELLATION.nodes.length; i++) {
        const n = WORLD_CONSTELLATION.nodes[i]
        const sy = getWrappedY(n, smoothScrollY)
        if (sy > -20 && sy < vh + 20 && n.glow < 0.35) {
          visibleIndices.push(i)
        }
      }

      if (visibleIndices.length === 0) return
      const sparkCount = Math.min(3, Math.max(1, Math.round(intensity * 3)))
      for (let k = 0; k < sparkCount; k++) {
        const pick = visibleIndices[Math.floor(Math.random() * visibleIndices.length)]
        WORLD_CONSTELLATION.nodes[pick].glow = 0.75 + Math.random() * 0.25
      }
    }

    const draw = (now: number) => {
      // Pause while tab is hidden and throttle mobile to ~30fps to prevent GPU/battery jank
      if (document.hidden) {
        rafId = requestAnimationFrame(draw)
        return
      }
      if (vw < 768 && now - lastDrawAt < 32) {
        rafId = requestAnimationFrame(draw)
        return
      }
      lastDrawAt = now

      smoothScrollY += (targetScrollY - smoothScrollY) * (prefersReduced ? 1 : 0.14)
      ctx.clearRect(0, 0, vw, vh)

      const t = prefersReduced ? 0 : now * 0.00055
      const isDark = darkRef.current

      const lineBase = isDark ? 'rgba(185, 204, 255,' : 'rgba(17, 17, 16,'
      const accentRgb = isDark ? 'rgba(92, 150, 255,' : 'rgba(0, 68, 255,'
      const sparkRgb = isDark ? 'rgba(220, 236, 255,' : 'rgba(0, 68, 255,'

      // Refresh section bounds at ~120ms intervals instead of every animation frame (avoids layout thrashing)
      if (now - lastBoundsAt > 120) {
        lastBoundsAt = now
        cachedWhiteRect = document.getElementById('layered')?.getBoundingClientRect() || null
        cachedBlueRect = document.getElementById('variable')?.getBoundingClientRect() || null
      }
      const whiteRect = cachedWhiteRect
      const blueRect = cachedBlueRect
      const onWhiteSection = (y: number) =>
        Boolean(whiteRect && y >= whiteRect.top && y <= whiteRect.bottom)
      const inBlue = (y: number) =>
        Boolean(blueRect && y >= blueRect.top && y <= blueRect.bottom)

      // Compute gently drifting world-space positions & decay random scroll glows
      const yaw = prefersReduced ? 0 : smoothScrollY * .00045 + (pointerX<0?0:(pointerX/vw-.5)*.28)
      const pitch = prefersReduced || pointerY<0 ? 0 : (pointerY/vh-.5)*.23
      const coords = WORLD_CONSTELLATION.nodes.map((n) => {
        if (n.glow > 0.005) {
          n.glow *= 0.968 // smooth ~1.2s fade-out
        } else {
          n.glow = 0
        }

        const baseY = getWrappedY(n, smoothScrollY)
        const driftX = prefersReduced ? 0 : Math.sin(t * n.speedX + n.phase) * n.ampX
        const driftY = prefersReduced ? 0 : Math.cos(t * n.speedY + n.phase) * n.ampY
        const depth = (n.parallax-.65)*Math.min(vw,850)*.24
        const perspective = 1 + depth*(Math.cos(yaw)-1)/3800
        return {
          x: vw/2 + (n.nx-.5)*scaleX*perspective + driftX + depth*Math.sin(yaw),
          y: baseY + driftY + Math.max(-vh,Math.min(vh,baseY-vh/2))*(perspective-1)+depth*Math.sin(pitch),
        }
      })

      // 1. Draw always-visible overlapping polygon edges
      ctx.lineWidth = 0.9
      for (const edge of WORLD_CONSTELLATION.edges) {
        const a = coords[edge.a]
        const b = coords[edge.b]
        // Skip edges split across the vertical wrap seam
        if (Math.abs(a.y - b.y) > tileH * 0.25) continue
        if ((a.y < -140 && b.y < -140) || (a.y > vh + 140 && b.y > vh + 140)) continue

        const na = WORLD_CONSTELLATION.nodes[edge.a]
        const nb = WORLD_CONSTELLATION.nodes[edge.b]
        const edgeGlow = Math.max(na.glow, nb.glow)

        const mx = (a.x + b.x) * 0.5
        const my = (a.y + b.y) * 0.5
        const pDist = Math.hypot(mx - pointerX, my - pointerY)
        const nearBoost = pDist < 160 ? (1 - pDist / 160) * 0.16 : 0

        const depthScale = na.parallax > 0.7 ? 1 : 0.65
        const onWhite = onWhiteSection(my)
        const onBlue = inBlue(my)

        if (onWhite) {
          const alpha = (0.09 + edgeGlow * 0.24 + nearBoost) * depthScale
          ctx.strokeStyle =
            edgeGlow > 0.15 || nearBoost > 0.04
              ? `rgba(0, 68, 255, ${Math.min(0.45, alpha).toFixed(3)})`
              : `rgba(17, 17, 16, ${alpha.toFixed(3)})`
        } else if (onBlue) {
          const alpha = (0.22 + edgeGlow * 0.32 + nearBoost) * depthScale
          ctx.strokeStyle = `rgba(225, 240, 255, ${Math.min(0.6, alpha).toFixed(3)})`
        } else {
          const alpha = ((isDark ? 0.12 : 0.08) + edgeGlow * 0.22 + nearBoost) * depthScale
          ctx.strokeStyle =
            edgeGlow > 0.15 || nearBoost > 0.04
              ? `${accentRgb}${Math.min(0.45, alpha).toFixed(3)})`
              : `${lineBase}${alpha.toFixed(3)})`
        }

        ctx.beginPath()
        ctx.moveTo(a.x, a.y)
        ctx.lineTo(b.x, b.y)
        ctx.stroke()
      }

      // 2. Draw always-visible star nodes + random scroll-triggered glow halos
      for (let i = 0; i < WORLD_CONSTELLATION.nodes.length; i++) {
        const n = WORLD_CONSTELLATION.nodes[i]
        const c = coords[i]
        if (c.y < -40 || c.y > vh + 40) continue

        const pDist = Math.hypot(c.x - pointerX, c.y - pointerY)
        const nearBoost = pDist < 150 ? (1 - pDist / 150) * 0.28 : 0
        const depthScale = n.parallax > 0.7 ? 1 : 0.7
        const onWhite = onWhiteSection(c.y)
        const onBlue = inBlue(c.y)

        // Soft outer halo when randomly ignited by scrolling
        if (n.glow > 0.04) {
          const haloR = (10 + n.glow * 14) * depthScale
          const grad = ctx.createRadialGradient(c.x, c.y, 0.5, c.x, c.y, haloR)
          if (onWhite) {
            grad.addColorStop(0, `rgba(0, 68, 255, ${(n.glow * 0.42).toFixed(3)})`)
            grad.addColorStop(0.45, `rgba(0, 68, 255, ${(n.glow * 0.18).toFixed(3)})`)
          } else if (onBlue) {
            grad.addColorStop(0, `rgba(240, 248, 255, ${(n.glow * 0.85).toFixed(3)})`)
            grad.addColorStop(0.45, `rgba(170, 220, 255, ${(n.glow * 0.38).toFixed(3)})`)
          } else {
            grad.addColorStop(0, `${sparkRgb}${(n.glow * (isDark ? 0.65 : 0.42)).toFixed(3)})`)
            grad.addColorStop(0.45, `${accentRgb}${(n.glow * 0.28).toFixed(3)})`)
          }
          grad.addColorStop(1, 'rgba(0, 0, 0, 0)')
          ctx.fillStyle = grad
          ctx.beginPath()
          ctx.arc(c.x, c.y, haloR, 0, Math.PI * 2)
          ctx.fill()
        }

        if (onWhite) {
          const baseAlpha = n.isPrimary ? 0.24 : 0.14
          const alpha = (baseAlpha + n.glow * 0.62 + nearBoost) * depthScale
          ctx.fillStyle =
            n.glow > 0.18 || n.isPrimary || nearBoost > 0.05
              ? `rgba(0, 68, 255, ${Math.min(0.65, alpha).toFixed(3)})`
              : `rgba(17, 17, 16, ${Math.min(0.48, alpha).toFixed(3)})`
        } else if (onBlue) {
          const alpha = ((n.isPrimary ? 0.52 : 0.34) + n.glow * 0.5 + nearBoost) * depthScale
          ctx.fillStyle = `rgba(232, 244, 255, ${Math.min(0.95, alpha).toFixed(3)})`
        } else {
          const baseAlpha = isDark ? (n.isPrimary ? 0.34 : 0.2) : n.isPrimary ? 0.24 : 0.14
          const alpha = (baseAlpha + n.glow * 0.62 + nearBoost) * depthScale
          ctx.fillStyle =
            n.glow > 0.18
              ? `${sparkRgb}${Math.min(0.95, alpha).toFixed(3)})`
              : n.isPrimary || nearBoost > 0.05
                ? `${accentRgb}${Math.min(0.65, alpha).toFixed(3)})`
                : `${lineBase}${Math.min(0.5, alpha).toFixed(3)})`
        }

        ctx.beginPath()
        ctx.arc(c.x, c.y, (n.r + n.glow * 1.9 + nearBoost * 1.1) * depthScale, 0, Math.PI * 2)
        ctx.fill()
      }

      if (!prefersReduced) {
        rafId = requestAnimationFrame(draw)
      }
    }

    const onScroll = () => {
      const nextY = window.scrollY
      const delta = nextY - lastScrollY
      lastScrollY = nextY
      targetScrollY = nextY
      if (!prefersReduced) triggerRandomScrollSparks(delta)
      else draw(performance.now())
    }

    const clearPointer=()=>{pointerX=pointerY=-999}
    const onMove = (e: PointerEvent) => {
      pointerX = e.clientX
      pointerY = e.clientY
    }

    resize()
    rafId = requestAnimationFrame(draw)

    window.addEventListener('scroll', onScroll, { passive: true })
    document.documentElement.addEventListener('pointerleave',clearPointer)
    window.addEventListener('pointermove', onMove, { passive: true })
    window.addEventListener('resize', resize, { passive: true })
    return () => {
      cancelAnimationFrame(rafId)
      window.removeEventListener('scroll', onScroll)
      document.documentElement.removeEventListener('pointerleave',clearPointer)
      window.removeEventListener('pointermove', onMove)
      window.removeEventListener('resize', resize)
    }
  }, [dark])

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="fixed inset-0 z-0 pointer-events-none select-none"
    />
  )
}
