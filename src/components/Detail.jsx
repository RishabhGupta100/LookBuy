import { useRef, useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { useDispatch } from 'react-redux'
import { ChevronLeft, ChevronRight, Flag, Play, Share2 } from 'lucide-react'
import { api } from '../api/endpoints'
import { errorText } from '../api/client'
import { initials, shortDate } from '../lib/format'
import { toast, useMe } from '../store'
import { Button, Chip, cx, IconButton, Photo, Sheet, Status } from './ui'

/** Swipeable gallery: native scroll-snap, so it costs almost no JavaScript. */
export function Gallery({ photos, video, title, icon }) {
  const track = useRef(null)
  const [at, setAt] = useState(0)
  const media = [...photos.map((src) => ({ src })), ...(video ? [{ src: video, video: true }] : [])]
  const go = (i) => track.current.scrollTo({ left: i * track.current.clientWidth, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' })
  if (!media.length) return <Photo alt={title} icon={icon} className="aspect-[4/3] w-full rounded-card" />
  return (
    <div>
      <div className="group relative">
        <div ref={track} tabIndex={media.length > 1 ? 0 : -1} role="group" aria-label={`Photos of ${title}`} onScroll={(e) => setAt(Math.round(e.currentTarget.scrollLeft / e.currentTarget.clientWidth))}
          className="no-bar flex aspect-[4/3] snap-x snap-mandatory overflow-x-auto rounded-card bg-soft">
          {media.map((m, i) => (
            <div key={m.src} className="size-full shrink-0 snap-center">
              {m.video ? <video src={m.src} controls playsInline preload="metadata" className="size-full bg-ink object-contain" />
                : <Photo src={m.src} alt={`${title}, photo ${i + 1}`} eager={i === 0} width={800} sizes="(min-width: 1024px) 760px, 100vw" className="size-full" />}
            </div>
          ))}
        </div>
        {media.length > 1 && (
          <div className="pointer-events-none absolute inset-x-3 top-1/2 flex -translate-y-1/2 justify-between max-md:hidden">
            {[[-1, 'Previous photo', ChevronLeft], [1, 'Next photo', ChevronRight]].map(([d, label, Icon]) => (
              <IconButton key={label} label={label} disabled={d < 0 ? at === 0 : at === media.length - 1} onClick={() => go(at + d)} className="pointer-events-auto bg-white shadow-lift disabled:invisible"><Icon size={20} /></IconButton>
            ))}
          </div>
        )}
      </div>
      {media.length > 1 && (
        <div className="mt-3 flex gap-2">
          {media.map((m, i) => (
            <button key={m.src} type="button" aria-label={m.video ? 'Show video' : `Show photo ${i + 1}`} aria-current={i === at} onClick={() => go(i)}
              className={cx('size-16 overflow-hidden rounded-control border-2 transition-colors', i === at ? 'border-ink' : 'border-transparent opacity-75 hover:opacity-100')}>
              {m.video ? <span className="grid size-full place-items-center bg-ink text-white"><Play size={18} /></span> : <Photo src={m.src} width={96} className="size-full" />}
            </button>
          ))}
        </div>
      )}
    </div>
  )
}

export const Crumb = ({ to, children }) => (
  <Link to={to} className="-ml-1.5 inline-flex min-h-11 items-center gap-1 text-sm font-medium text-ink-2 transition-colors hover:text-ink"><ChevronLeft size={18} aria-hidden />{children}</Link>
)

export const Person = ({ who, role }) => (
  <div className="flex items-center gap-3">
    <span className="grid size-11 shrink-0 place-items-center rounded-full bg-soft font-semibold" aria-hidden>{initials(who?.name)}</span>
    <span>{who ? <Link to={`/people/${who.id}`} className="block font-semibold leading-snug underline-offset-4 hover:underline">{who.name}</Link> : null}<span className="block text-sm text-ink-2">{role} since {shortDate(who?.createdAt)}</span></span>
  </div>
)

/** The phone's own share menu, or a copied link where there isn't one. */
export function Share({ title }) {
  const dispatch = useDispatch()
  const share = async () => {
    const url = window.location.origin + window.location.pathname
    try {
      if (navigator.share && matchMedia('(pointer: coarse)').matches) return await navigator.share({ title, url })
      await navigator.clipboard.writeText(url)
      dispatch(toast('Link copied.'))
    } catch (e) { if (e.name !== 'AbortError') dispatch(toast("Couldn't copy the link. Copy it from the address bar.", 'bad')) }
  }
  return <button type="button" onClick={share} aria-label="Share" title="Share" className="grid size-12 shrink-0 place-items-center rounded-control border border-line transition-colors hover:border-ink"><Share2 size={18} aria-hidden /></button>
}

/** Runs `fn` if signed in, otherwise goes to login and comes back here. */
export function useGate() {
  const { me } = useMe()
  const nav = useNavigate()
  const at = useLocation()
  return (fn) => () => (me ? fn() : nav('/login', { state: { from: at.pathname } }))
}

/** Owner and admin notice shown on listings that are not public. */
export const NotLive = ({ item }) => item.status !== 'approved' && (
  <div className="mb-6 flex flex-wrap items-center gap-3 rounded-control bg-soft px-4 py-3 text-sm">
    <Status value={item.status} />
    <span>{item.status === 'pending' ? 'Only you and the admins can see this until it is approved.' : `Not public. Reason: ${item.reason}`}</span>
  </div>
)

const REASONS = ['Fake or misleading', 'Already sold or closed', 'Price looks wrong', 'Not allowed here', 'Offensive content']
export function Report({ item }) {
  const [open, setOpen] = useState(false)
  const [reason, setReason] = useState('')
  const [send, { isLoading }] = api.useReportListingMutation()
  const dispatch = useDispatch()
  const gate = useGate()
  const submit = async () => {
    try {
      await send({ kind: item.kind, id: item.id, reason }).unwrap()
      dispatch(toast('Reported. An admin will take a look.'))
      setOpen(false)
    } catch (e) { dispatch(toast(errorText(e), 'bad')) }
  }
  return (
    <>
      <button type="button" onClick={gate(() => setOpen(true))} className="inline-flex min-h-11 items-center gap-2 text-sm text-ink-2 hover:text-ink"><Flag size={16} aria-hidden />Report this listing</button>
      <Sheet open={open} onClose={() => setOpen(false)} title="What's wrong with it?" footer={<Button className="flex-1" disabled={!reason} busy={isLoading} onClick={submit}>Send report</Button>}>
        <div className="flex flex-wrap gap-2">{REASONS.map((r) => <Chip key={r} on={r === reason} onClick={() => setReason(r)}>{r}</Chip>)}</div>
      </Sheet>
    </>
  )
}
