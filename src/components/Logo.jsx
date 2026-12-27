import { useEffect, useRef } from 'react'

const MAX_TRAVEL = 4.2
const clamp = (v, min, max) => Math.min(max, Math.max(min, v))

function clampCircle(x, y, max = MAX_TRAVEL) {
  const d = Math.hypot(x, y)
  if (d <= max) return [x, y]
  return [(x / d) * max, (y / d) * max]
}

/** The two o's of "Look" are eyes. `look` moves the pupils: -1 left, 0 rest, 1 right.
 *  With `alive`, the pupils smoothly track the cursor, look down/up on scroll, keep a subtle
 *  continuous idle motion, and blink naturally (respecting reduced motion). */
export default function Logo({ look = 0.35, alive = false, className = 'text-[1.625rem]' }) {
  const svgRef = useRef(null)
  const pupilRefs = useRef([])
  const lidRefs = useRef([])
  const lookRef = useRef(look)
  lookRef.current = look

  useEffect(() => {
    if (!alive) {
      pupilRefs.current.forEach((el) => {
        if (el) el.style.transform = `translate(${look * 4}px, 0px)`
      })
      return
    }

    const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
    const setPupils = (x, y) => {
      const t = `translate(${x.toFixed(2)}px, ${y.toFixed(2)}px)`
      pupilRefs.current.forEach((el) => {
        if (el) el.style.transform = t
      })
    }
    const setBlink = (closed) => {
      const t = closed ? 'scaleY(0.1)' : 'scaleY(1)'
      lidRefs.current.forEach((el) => {
        if (el) el.style.transform = t
      })
    }

    if (reduced) {
      setPupils(lookRef.current * 4, 0)
      return
    }

    let dead = false
    let raf = 0
    let lastTime = performance.now()

    // Smooth current pupil offset (in SVG units).
    let cx = lookRef.current * 2.5
    let cy = 0

    // Latest pointer position in viewport coordinates.
    let pointerX = null
    let pointerY = null
    let lastMoveAt = -Infinity

    // Scroll tracking state.
    let lastScrollY = window.scrollY
    let scrollDir = 0 // 1 = down, -1 = up
    let lastScrollAt = -Infinity

    // Ambient phase so eyes never freeze.
    let phase = 0
    let blinkTimer = 0
    let openTimer = 0

    const onMove = (e) => {
      pointerX = e.clientX
      pointerY = e.clientY
      lastMoveAt = performance.now()
    }

    const onScroll = () => {
      const y = window.scrollY
      const dy = y - lastScrollY
      lastScrollY = y
      if (Math.abs(dy) < 1) return
      scrollDir = dy > 0 ? 1 : -1
      lastScrollAt = performance.now()
    }

    const tick = (now) => {
      if (dead) return
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000))
      lastTime = now
      phase += dt

      const scrolling = now - lastScrollAt < 900
      const hasPointer = pointerX !== null && now - lastMoveAt < 2600

      // Gentle continuous ambient drift around the current section bias.
      const baseX = lookRef.current * 2
      const driftX = Math.sin(phase * 1.15) * 1.7 + Math.sin(phase * 0.47) * 0.6
      const driftY = Math.cos(phase * 0.85) * 1.1 + Math.sin(phase * 0.37) * 0.5

      let tx = baseX + driftX
      let ty = driftY
      let stiffness = 5.5

      if (hasPointer) {
        const svg = svgRef.current
        if (svg) {
          const r = svg.getBoundingClientRect()
          const dx = pointerX - (r.left + r.width / 2)
          const dy = pointerY - (r.top + r.height / 2)
          const dist = Math.hypot(dx, dy) || 1
          const mag = clamp(dist / 200, 0, 1) * MAX_TRAVEL
          tx = (dx / dist) * mag
          ty = (dy / dist) * mag
          stiffness = 12
        }
      }

      if (scrolling) {
        // Look clearly down when scrolling down, up when scrolling up.
        ty = scrollDir * 3.9
        if (!hasPointer) tx = baseX + Math.sin(phase * 1.4) * 0.9
        else tx = clamp(tx * 0.55, -2.1, 2.1)
        stiffness = 15
      }

      ;[tx, ty] = clampCircle(tx, ty)

      // Frame-rate independent exponential smoothing (never stalls or fights CSS transitions).
      const alpha = 1 - Math.exp(-stiffness * dt)
      cx += (tx - cx) * alpha
      cy += (ty - cy) * alpha

      setPupils(cx, cy)
      raf = requestAnimationFrame(tick)
    }

    const scheduleBlink = (delay) => {
      blinkTimer = setTimeout(() => {
        if (dead) return
        setBlink(true)
        openTimer = setTimeout(() => {
          if (dead) return
          setBlink(false)
          const next = Math.random() < 0.2 ? 210 : 2800 + Math.random() * 3600
          scheduleBlink(next)
        }, 120)
      }, delay)
    }

    window.addEventListener('pointermove', onMove, { passive: true })
    window.addEventListener('scroll', onScroll, { passive: true })
    raf = requestAnimationFrame(tick)
    scheduleBlink(1600 + Math.random() * 1800)

    return () => {
      dead = true
      window.removeEventListener('pointermove', onMove)
      window.removeEventListener('scroll', onScroll)
      cancelAnimationFrame(raf)
      clearTimeout(blinkTimer)
      clearTimeout(openTimer)
      setBlink(false)
    }
  }, [alive])

  // Keep static (non-alive) logo synced whenever `look` changes (e.g. Home.jsx card hover).
  useEffect(() => {
    if (alive) return
    const t = `translate(${look * 4}px, 0px)`
    pupilRefs.current.forEach((el) => {
      if (el) el.style.transform = t
    })
  }, [alive, look])

  const eye = (cx, i) => (
    <g
      key={cx}
      ref={(el) => { lidRefs.current[i] = el }}
      style={{ transformOrigin: `${cx}px 12px`, transition: 'transform 0.11s var(--ease-glide)' }}
    >
      <circle cx={cx} cy="12" r="10.4" fill="var(--eye, var(--color-sun))" />
      <circle
        ref={(el) => { pupilRefs.current[i] = el }}
        cx={cx}
        cy="12"
        r="5"
        fill="currentColor"
        style={{
          transform: `translate(${look * 4}px, 0px)`,
          ...(alive ? null : { transition: 'transform 0.5s var(--ease-spring)' }),
        }}
      />
    </g>
  )

  return (
    <span className={`inline-flex items-baseline font-bold leading-none tracking-[-0.03em] ${className}`} role="img" aria-label="LookBuy">
      <span aria-hidden>L</span>
      <svg ref={svgRef} aria-hidden viewBox="0 0 45 24" className="mx-[0.05em] h-[0.6em] w-auto translate-y-[0.03em] overflow-visible">
        {[11, 34].map(eye)}
      </svg>
      <span aria-hidden>kBuy</span>
    </span>
  )
}
