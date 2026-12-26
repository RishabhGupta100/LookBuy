import { useEffect, useId, useLayoutEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { Check, ChevronDown, ImageOff, Plus, X } from 'lucide-react'
import { sized } from '../../lib/format'

export const cx = (...c) => c.filter(Boolean).join(' ')

const LOOKS = {
  primary: 'bg-ink text-white hover:bg-[#35352f] active:bg-black',
  outline: 'border border-line bg-white hover:border-ink active:bg-soft',
  quiet: 'hover:bg-soft active:bg-line',
  sun: 'bg-sun text-ink hover:bg-[#ffc700] active:bg-sun-deep',
  danger: 'border border-line text-bad hover:border-bad active:bg-bad-soft',
}
export function Button({ look = 'primary', size = 'md', to, busy, className, children, ...rest }) {
  const cls = cx(
    'relative inline-flex shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded-control font-semibold transition-[background-color,border-color,opacity,transform] duration-150 active:scale-[0.98] disabled:opacity-45 disabled:active:scale-100',
    size === 'sm' ? 'h-10 px-3.5 text-sm' : 'h-12 px-5',
    LOOKS[look], className,
  )
  if (to) return <Link to={to} className={cls} {...rest}>{children}</Link>
  return (
    <button type="button" className={cls} aria-busy={busy || undefined} {...rest} disabled={rest.disabled || busy}>
      <span className={cx('inline-flex items-center gap-2 transition-opacity', busy && 'opacity-0')}>{children}</span>
      {busy && <span className="absolute size-5 animate-spin rounded-full border-2 border-current border-r-transparent" aria-hidden />}
    </button>
  )
}

export function IconButton({ label, className, children, ...rest }) {
  return (
    <button type="button" aria-label={label} title={label} className={cx('inline-grid size-11 shrink-0 place-items-center rounded-full transition-colors hover:bg-soft active:bg-line', className)} {...rest}>
      {children}
    </button>
  )
}

function Shell({ id, label, error, hint, className, children }) {
  return (
    <div className={className}>
      <div className="field">
        {children}
        <label htmlFor={id}>{label}</label>
      </div>
      {(error || hint) && (
        <p id={`${id}-note`} role={error ? 'alert' : undefined} className={cx('mt-1.5 px-1 text-xs', error ? 'text-bad' : 'text-ink-2')}>{error || hint}</p>
      )}
    </div>
  )
}
const aria = (id, error, hint) => ({ id, 'aria-invalid': !!error, 'aria-describedby': error || hint ? `${id}-note` : undefined })

export function Input({ label, error, hint, className, ...rest }) {
  const id = useId()
  return <Shell {...{ id, label, error, hint, className }}><input placeholder=" " {...aria(id, error, hint)} {...rest} /></Shell>
}
export function Textarea({ label, error, hint, className, ...rest }) {
  const id = useId()
  return <Shell {...{ id, label, error, hint, className }}><textarea placeholder=" " {...aria(id, error, hint)} {...rest} /></Shell>
}
export function Select({ label, error, hint, className, options, empty, ...rest }) {
  const id = useId()
  return (
    <Shell {...{ id, label, error, hint, className }}>
      <select {...aria(id, error, hint)} {...rest}>
        {empty !== undefined && <option value="">{empty}</option>}
        {options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
      </select>
      <ChevronDown size={18} className="pointer-events-none absolute right-3.5 top-[19px] text-ink-2" aria-hidden />
    </Shell>
  )
}

export function Chip({ on, className, children, ...rest }) {
  return (
    <button type="button" aria-pressed={!!on} className={cx('inline-flex h-11 items-center gap-2 whitespace-nowrap rounded-full border px-4 text-sm font-medium transition-colors', on ? 'border-ink bg-ink text-white' : 'border-line bg-white hover:border-ink', className)} {...rest}>
      {children}
    </button>
  )
}

export function CheckRow({ checked, onChange, children }) {
  return (
    <label className="flex min-h-11 cursor-pointer items-center gap-3">
      <input type="checkbox" className="peer sr-only" checked={checked} onChange={(e) => onChange(e.target.checked)} />
      <span aria-hidden className={cx('grid size-6 shrink-0 place-items-center rounded-md border transition-colors peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-ink', checked ? 'border-ink bg-ink text-white' : 'border-ink-3')}>
        {checked && <Check size={16} strokeWidth={3} className="pop" />}
      </span>
      <span>{children}</span>
    </label>
  )
}

/** Tabs with one underline that sweeps between items. Items with `to` render as links. */
export function Tabs({ items, value, onChange, label, className, itemClass }) {
  const ref = useRef(null)
  const [bar, setBar] = useState(null)
  const placed = useRef(false)
  useLayoutEffect(() => {
    const root = ref.current
    const measure = () => {
      const el = root.querySelector('[data-on="true"]')
      setBar(el ? { x: el.offsetLeft, w: el.offsetWidth } : null)
      // Keep the current tab in view, also when a late badge pushes it out.
      if (el && (el.offsetLeft < root.scrollLeft || el.offsetLeft + el.offsetWidth > root.scrollLeft + root.clientWidth)) {
        root.scrollTo({ left: el.offsetLeft - root.clientWidth / 2 + el.offsetWidth / 2, behavior: placed.current ? 'smooth' : 'auto' })
      }
    }
    measure()
    const ro = new ResizeObserver(measure)
    ro.observe(root)
    ;[...root.children].forEach((el) => el.tagName !== 'SPAN' && ro.observe(el)) // a late badge widens its tab
    document.fonts?.ready.then(measure)
    const t = requestAnimationFrame(() => { placed.current = true })
    return () => { ro.disconnect(); cancelAnimationFrame(t) }
  }, [value, items.length])
  return (
    <nav aria-label={label} ref={ref} className={cx('no-bar relative flex gap-6 overflow-x-auto overflow-y-hidden', className)}>
      {items.map((t) => {
        const on = t.value === value
        const props = {
          'data-on': on,
          'aria-current': on ? (t.to ? 'page' : 'true') : undefined,
          className: cx('inline-flex h-12 shrink-0 items-center gap-2 whitespace-nowrap font-medium transition-colors -outline-offset-2', on ? 'text-ink' : 'text-ink-2 hover:text-ink', itemClass),
          children: <>{t.label}{t.count > 0 && <Count n={t.count} />}</>,
        }
        return t.to ? <Link key={t.value} to={t.to} {...props} /> : <button key={t.value} type="button" onClick={() => onChange(t.value)} {...props} />
      })}
      <span aria-hidden className="absolute bottom-0 left-0 h-[3px] w-[100px] origin-left rounded-full bg-sun-deep"
        style={{ transform: `translateX(${bar?.x ?? 0}px) scaleX(${(bar?.w ?? 0) / 100})`, opacity: bar ? 1 : 0, transition: placed.current ? 'transform 0.42s var(--ease-glide), opacity 0.2s' : 'none' }} />
    </nav>
  )
}

/** Counter that pops each time its number changes. */
export function Count({ n, className }) {
  if (!n) return null
  return <span key={n} className={cx('pop inline-grid h-5 min-w-5 place-items-center rounded-full bg-sun px-1.5 text-xs font-bold leading-none text-ink tabular-nums', className)}>{n}</span>
}

export function Sheet({ open, onClose, title, children, footer, width }) {
  const ref = useRef(null)
  const drag = useRef(null)
  const heading = useRef(null)
  const id = useId()
  useEffect(() => {
    const d = ref.current
    if (open && !d.open) { d.style.removeProperty('--drag'); d.showModal(); heading.current.focus() }
    if (!open && d.open) d.close()
  }, [open])
  useEffect(() => {
    if (!open) return
    const { overflow } = document.documentElement.style
    document.documentElement.style.overflow = 'hidden'
    return () => { document.documentElement.style.overflow = overflow }
  }, [open])

  const down = (e) => {
    if (window.innerWidth >= 640 || e.target.closest('button')) return
    drag.current = { y: e.clientY, t: e.timeStamp }
    e.currentTarget.setPointerCapture(e.pointerId)
    ref.current.dataset.dragging = ''
  }
  const move = (e) => {
    if (!drag.current) return
    const dy = e.clientY - drag.current.y
    ref.current.style.setProperty('--drag', `${dy > 0 ? dy : dy / 6}px`)
  }
  const up = (e) => {
    if (!drag.current) return
    const dy = e.clientY - drag.current.y
    const fast = dy / Math.max(1, e.timeStamp - drag.current.t) > 0.6
    drag.current = null
    delete ref.current.dataset.dragging
    if (dy > 120 || (fast && dy > 24)) onClose()
    else ref.current.style.setProperty('--drag', '0px')
  }

  return (
    <dialog ref={ref} className="sheet" aria-labelledby={id} style={width && { '--sheet-w': `${width}px` }}
      onCancel={(e) => { if (e.target === e.currentTarget) { e.preventDefault(); onClose() } }}
      onClick={(e) => { if (e.target === e.currentTarget) onClose() }}>
      <div className="relative shrink-0 touch-none px-5 pb-3 pt-6 sm:touch-auto sm:px-6 sm:pt-5" onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up}>
        <span className="absolute left-1/2 top-2.5 h-1 w-10 -translate-x-1/2 rounded-full bg-line sm:hidden" aria-hidden />
        <div className="flex items-center justify-between gap-4">
          <h2 id={id} ref={heading} tabIndex={-1} className="text-lg outline-none">{title}</h2>
          <IconButton label="Close" onClick={onClose} className="-mr-2"><X size={20} /></IconButton>
        </div>
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 pb-6 sm:px-6">{children}</div>
      {footer && <div className="flex shrink-0 gap-3 border-t border-line px-5 pt-4 sm:px-6" style={{ paddingBottom: 'max(16px, env(safe-area-inset-bottom))' }}>{footer}</div>}
    </dialog>
  )
}

export function Accordion({ items }) {
  const [open, setOpen] = useState(null)
  const base = useId()
  return (
    <div className="divide-y divide-line border-y border-line">
      {items.map((it, i) => (
        <div key={it.title}>
          <h3>
            <button type="button" aria-expanded={open === i} aria-controls={`${base}-${i}`} onClick={() => setOpen(open === i ? null : i)}
              className="flex min-h-16 w-full items-center justify-between gap-6 py-4 text-left font-semibold">
              {it.title}
              <Plus size={20} className={cx('shrink-0 text-ink-2 transition-transform duration-300 ease-glide', open === i && 'rotate-45')} aria-hidden />
            </button>
          </h3>
          <div id={`${base}-${i}`} className="glide" data-open={open === i}>
            <div><div className="max-w-[62ch] pb-5 text-ink-2">{it.body}</div></div>
          </div>
        </div>
      ))}
    </div>
  )
}

let observer
const watch = (el) => {
  observer ??= new IntersectionObserver((entries) => {
    entries.filter((e) => e.isIntersecting).forEach((e, i) => {
      e.target.style.setProperty('--delay', `${Math.min(i, 7) * 55}ms`)
      e.target.dataset.in = ''
      observer.unobserve(e.target)
    })
  }, { rootMargin: '0px 0px -6% 0px' })
  observer.observe(el)
  return () => observer.unobserve(el)
}
/** Fades up when scrolled into view. Items arriving together are staggered. */
export function Reveal({ as: As = 'div', now = false, className, ...rest }) {
  const ref = useRef(null)
  const [skip] = useState(now) // above the fold: show at once, no fade
  useEffect(() => (skip ? undefined : watch(ref.current)), [skip])
  return <As ref={ref} className={cx(!skip && 'reveal', className)} {...rest} />
}

export function Photo({ src, alt = '', width = 480, sizes, eager, icon: Icon = ImageOff, className }) {
  const [bad, setBad] = useState(false)
  if (!src || bad) {
    return <div role={alt ? 'img' : undefined} aria-label={alt ? `${alt} (no photo)` : undefined} className={cx('grid place-items-center bg-soft text-ink-3', className)}><Icon className="size-1/4 max-h-10 max-w-10" strokeWidth={1.5} aria-hidden /></div>
  }
  const multi = src.includes('images.unsplash.com')
  return (
    <img src={sized(src, width)} srcSet={multi ? `${sized(src, width)} ${width}w, ${sized(src, width * 2)} ${width * 2}w` : undefined} sizes={multi ? sizes ?? `${width}px` : undefined}
      alt={alt} loading={eager ? 'eager' : 'lazy'} fetchPriority={eager ? 'high' : undefined} decoding="async" onError={() => setBad(true)} className={cx('bg-soft object-cover', className)} />
  )
}

const STATUS = {
  approved: ['Live', 'ok'], confirmed: ['Confirmed', 'ok'], active: ['Active', 'ok'],
  pending: ['Waiting', 'wait'], sold: ['Sold', 'off'], paid: ['Paid', 'ok'], cancelled: ['Cancelled', 'off'], inactive: ['Inactive', 'off'],
  rejected: ['Rejected', 'bad'], declined: ['Declined', 'bad'], suspended: ['Suspended', 'wait'], blocked: ['Blocked', 'bad'],
}
const TONES = { ok: 'bg-ok-soft text-ok', wait: 'bg-sun-soft text-[#6b5200]', bad: 'bg-bad-soft text-bad', off: 'bg-soft text-ink-2' }
export function Status({ value, label }) {
  const [text, tone] = STATUS[value] ?? [value, 'off']
  return <span className={cx('inline-flex h-7 items-center whitespace-nowrap rounded-full px-2.5 text-xs font-semibold', TONES[tone])}>{label ?? text}</span>
}

export function Empty({ title, children, action }) {
  return (
    <div className="mx-auto max-w-md py-16 text-center">
      <h2 className="text-lg">{title}</h2>
      {children && <p className="mt-2 text-ink-2">{children}</p>}
      {action && <div className="mt-6 flex justify-center">{action}</div>}
    </div>
  )
}

export function ShowMore({ data, busy, onClick }) {
  if (!data || data.items.length >= data.total) return null
  return (
    <div className="mt-10 flex flex-col items-center gap-3">
      <p className="text-sm text-ink-2 tabular-nums">Showing {data.items.length} of {data.total.toLocaleString('en-IN')}</p>
      <Button look="outline" busy={busy} onClick={onClick}>Show more</Button>
    </div>
  )
}

export function LoadError({ error, retry }) {
  return (
    <Empty title="This didn't load" action={<Button look="outline" onClick={retry}>Try again</Button>}>
      {error?.data?.message ?? 'Check your connection and try again.'}
    </Empty>
  )
}

export function Rows({ n = 4 }) {
  return <div className="space-y-3 py-4" aria-busy="true" aria-label="Loading">{[...Array(n)].map((_, i) => <div key={i} className="skeleton h-20" />)}</div>
}
