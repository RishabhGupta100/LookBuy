import { useEffect, useLayoutEffect, useRef, useState } from 'react'

const reduced = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches

/** Per-page title, description and share tags. Mutates the tags already in index.html. */
export function useMeta(title, description) {
  useEffect(() => {
    if (!title) return
    const full = title.includes('LookBuy') ? title : `${title} | LookBuy`
    document.title = full
    const set = (sel, v) => v && document.head.querySelector(sel)?.setAttribute('content', v)
    set('meta[property="og:title"]', full)
    set('meta[name="description"]', description)
    set('meta[property="og:description"]', description)
    set('meta[property="og:url"]', window.location.href)
  }, [title, description])
}

/**
 * Filter reflow (FLIP). Children need data-flip="<id>". When `signal` changes, cards that
 * stayed glide from their old slot to the new one and new cards fade in.
 */
export function useFlip(signal) {
  const ref = useRef(null)
  const before = useRef(new Map())
  useLayoutEffect(() => {
    const root = ref.current
    if (!root) return
    const cards = [...root.children].filter((el) => el.dataset.flip)
    const now = new Map(cards.map((el) => [el.dataset.flip, { x: el.offsetLeft, y: el.offsetTop }]))
    if (before.current.size && !reduced()) {
      cards.forEach((el) => {
        const a = before.current.get(el.dataset.flip)
        const b = now.get(el.dataset.flip)
        if (!a) {
          el.animate([{ opacity: 0, transform: 'scale(0.96)' }, { opacity: 1, transform: 'none' }], { duration: 280, easing: 'ease-out' })
        } else if (a.x !== b.x || a.y !== b.y) {
          el.animate([{ transform: `translate(${a.x - b.x}px, ${a.y - b.y}px)` }, { transform: 'none' }], {
            duration: 420,
            easing: 'cubic-bezier(0.22, 1, 0.36, 1)',
          })
        }
      })
    }
    before.current = now
  }, [signal])
  return ref
}

/** Sets data-compact on <html> while scrolling down, clears it when scrolling up. */
export function useCompactHeader() {
  useEffect(() => {
    let last = window.scrollY
    let queued = false
    const update = () => {
      queued = false
      const y = window.scrollY
      if (Math.abs(y - last) < 6 && y > 8) return
      document.documentElement.toggleAttribute('data-compact', y > 48 && y > last)
      last = y
    }
    const onScroll = () => { if (!queued) { queued = true; requestAnimationFrame(update) } }
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [])
}

export function useDebounced(value, ms = 250) {
  const [v, setV] = useState(value)
  useEffect(() => {
    const t = setTimeout(() => setV(value), ms)
    return () => clearTimeout(t)
  }, [value, ms])
  return v
}

/** Page size for "Show more". Goes back to the first page whenever `key` (the filters) changes. */
export function useMore(key, step = 24) {
  const [state, setState] = useState({ key, limit: step })
  const limit = state.key === key ? state.limit : step
  return [limit, () => setState({ key, limit: limit + step })]
}

export function trackSpotlight(e) {
  const r = e.currentTarget.getBoundingClientRect()
  e.currentTarget.style.setProperty('--mx', `${e.clientX - r.left}px`)
  e.currentTarget.style.setProperty('--my', `${e.clientY - r.top}px`)
}
