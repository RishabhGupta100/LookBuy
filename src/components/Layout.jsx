import { useEffect, useRef, useState } from 'react'
import { Link, Outlet, ScrollRestoration, useLocation, useNavigate } from 'react-router-dom'
import { useDispatch, useSelector } from 'react-redux'
import { ArrowLeftRight, Bell, Building2, Check, GraduationCap, Heart, MessageCircle, Plus, Search, TriangleAlert, UserRound, X } from 'lucide-react'
import { IS_DEMO } from '../api/client'
import { api } from '../api/endpoints'
import { useCompactHeader } from '../lib/hooks'
import { initials } from '../lib/format'
import { sectionOfPath, SECTIONS, useSection, useSectionHome } from '../lib/section'
import { useLive, useSavedSync } from '../lib/useLive'
import { useSite } from '../lib/useSite'
import { dismissToast, setSection, useMe } from '../store'
import Logo from './Logo'
import { Button, Count, cx, IconButton, Tabs } from './ui'

export function Notice() {
  const { announcement } = useSite()
  if (!announcement) return null
  return <p role="status" className="bg-sun px-4 py-2.5 text-center text-sm font-medium">{announcement.text}</p>
}

const useCounts = (section) => {
  const { me } = useMe()
  const { data } = api.useCountsQuery(undefined, { skip: !me, pollingInterval: 60000, skipPollingIfUnfocused: true })
  return data?.[section] ?? {}
}

const SWITCH_ITEMS = [
  { id: 'campus', name: 'Campus', note: 'Buy & sell at your university', Icon: GraduationCap, badge: 'bg-sun text-ink' },
  { id: 'spaces', name: 'Spaces', note: 'Rent studios, rooms & pools', Icon: Building2, badge: 'bg-ink text-white' },
]

function SectionSwitcher({ section }) {
  const [open, setOpen] = useState(false)
  const wrapRef = useRef(null)
  const triggerRef = useRef(null)
  const navigate = useNavigate()
  const dispatch = useDispatch()
  const home = useSectionHome()
  const { pathname } = useLocation()

  useEffect(() => { setOpen(false) }, [pathname])

  useEffect(() => {
    if (!open) return
    const onDown = (e) => {
      if (!wrapRef.current?.contains(e.target)) setOpen(false)
    }
    const onKey = (e) => {
      if (e.key === 'Escape') {
        setOpen(false)
        triggerRef.current?.focus()
      }
    }
    document.addEventListener('pointerdown', onDown)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('pointerdown', onDown)
      document.removeEventListener('keydown', onKey)
    }
  }, [open])

  const pick = (id) => {
    setOpen(false)
    if (id === section) return
    dispatch(setSection(id))
    navigate(home(id))
  }

  return (
    <div ref={wrapRef} className="relative">
      <button
        ref={triggerRef}
        type="button"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label={`Current section: ${SECTIONS[section].name}. Switch section`}
        onClick={() => setOpen((v) => !v)}
        className={cx(
          'inline-flex h-9 items-center gap-1 rounded-control border px-2 text-sm font-medium transition-colors sm:h-10 sm:gap-1.5 sm:px-2.5 sm:text-base',
          open ? 'border-ink bg-soft text-ink' : 'border-transparent text-ink-2 hover:border-line hover:bg-soft hover:text-ink',
        )}
      >
        <span>{SECTIONS[section].name}</span>
        <ArrowLeftRight size={15} strokeWidth={2.1} className={cx('shrink-0 text-ink-3 transition-colors', open && 'text-ink')} aria-hidden />
      </button>

      {open && (
        <div
          role="menu"
          aria-label="Switch section"
          className="menu-pop fixed left-4 right-4 top-[calc(var(--header-h)+6px)] z-50 rounded-card border border-line bg-white p-1.5 shadow-lift sm:absolute sm:left-0 sm:right-auto sm:top-full sm:mt-2 sm:w-[276px]"
        >
          <div className="flex items-center gap-2 px-2.5 pb-1.5 pt-1 text-xs font-semibold text-ink-3">
            <ArrowLeftRight size={13} aria-hidden />
            <span>Switch section</span>
          </div>
          <div className="space-y-0.5">
            {SWITCH_ITEMS.map(({ id, name, note, Icon, badge }) => {
              const active = id === section
              return (
                <button
                  key={id}
                  type="button"
                  role="menuitemradio"
                  aria-checked={active}
                  onClick={() => pick(id)}
                  className={cx(
                    'group flex w-full items-center gap-3 rounded-control px-2.5 py-2.5 text-left transition-colors',
                    active ? 'bg-soft' : 'hover:bg-soft',
                  )}
                >
                  <span className={cx('grid size-9 shrink-0 place-items-center rounded-[10px]', badge)} aria-hidden>
                    <Icon size={18} strokeWidth={2.1} />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-sm font-semibold leading-tight text-ink">{name}</span>
                    <span className="block truncate text-xs text-ink-2">{note}</span>
                  </span>
                  {active ? (
                    <Check size={16} strokeWidth={2.6} className="shrink-0 text-ink" aria-hidden />
                  ) : (
                    <ArrowLeftRight size={15} className="shrink-0 text-ink-3 opacity-0 transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100" aria-hidden />
                  )}
                </button>
              )
            })}
          </div>
        </div>
      )}
    </div>
  )
}

function Header() {
  const { pathname } = useLocation()
  const { me } = useMe()
  const section = useSection()
  const home = useSectionHome()
  const saved = useSelector((s) => (section ? s.saved[SECTIONS[section].kind].length : 0))
  const counts = useCounts(section)
  useCompactHeader()
  const admin = me && me.role !== 'user'
  const s = SECTIONS[section]
  const items = [
    ...(section ? [{ value: section, label: section === 'spaces' ? 'Find a space' : 'Browse', to: home(section) }] : []),
    ...(me && section === 'campus' ? [{ value: 'mine', label: 'Your items', to: '/account/items' }] : []),
    ...(me && section === 'spaces' ? [{ value: 'mine', label: 'Bookings', to: '/account/bookings' }] : []),
    ...(admin ? [{ value: 'admin', label: 'Admin', to: '/admin' }] : []),
  ]
  const at = pathname.startsWith('/admin') ? 'admin' : ['/account/items', '/account/bookings'].includes(pathname) ? 'mine' : /^\/(campus|spaces)(\/|$)/.test(pathname) && pathname !== '/spaces/new' ? section : null
  const icon = (to, label, Icon, n, className) => (
    <Link to={to} aria-label={n ? `${label}, ${n}` : label} title={label} className={cx('relative size-11 place-items-center rounded-full transition-colors hover:bg-soft', className)}><Icon size={21} aria-hidden /><Count n={n} className="absolute right-0 top-0" /></Link>
  )
  return (
    <header className="pointer-events-none sticky top-0 z-30 h-18">
      <div className="pointer-events-auto border-b border-line bg-white transition-[height] duration-300 ease-glide" style={{ height: 'var(--header-h)' }}>
        <div className="wrap flex h-full items-center gap-2 sm:gap-4 md:gap-10">
          <div className="flex items-center gap-1 sm:gap-1.5">
            <Link to={section ? home(section) : '/'} aria-label={section ? `LookBuy ${s.name} home` : 'LookBuy home'} className="flex h-11 items-center rounded-md">
              <Logo alive look={section === 'spaces' ? 0.7 : section === 'campus' ? -0.7 : 0.35} className="text-[1.375rem] sm:text-[1.625rem]" />
            </Link>
            {section && <SectionSwitcher section={section} />}
          </div>
          <Tabs label="Main" items={items} value={at} className="h-full max-md:hidden" itemClass="!h-full" />
          <div className="ml-auto flex items-center gap-1">
            {admin && <Button look="quiet" size="sm" to="/admin" className="md:hidden">Admin</Button>}
            {section && icon('/saved', 'Saved', Heart, saved, 'hidden md:grid')}
            {section && me && icon('/messages', 'Messages', MessageCircle, counts.messages, 'hidden md:grid')}
            {section && me && icon('/notifications', 'Notifications', Bell, counts.notifications, 'grid')}
            {me ? (
              <Link to="/account" aria-label="Your account" title={me.name} className="grid size-11 place-items-center rounded-full max-md:hidden">
                <span className="grid size-9 place-items-center rounded-full bg-soft text-sm font-semibold transition-colors hover:bg-line">{initials(me.name)}</span>
              </Link>
            ) : (
              <Button look="quiet" size="sm" to="/login" state={{ from: ['/login', '/register', '/forgot'].includes(pathname) ? undefined : pathname }}>Log in</Button>
            )}
            {section && <Button size="sm" to={s.add} className="ml-2 max-md:hidden">{s.addLabel}</Button>}
          </div>
        </div>
      </div>
    </header>
  )
}

function MobileNav() {
  const { pathname } = useLocation()
  const section = useSection()
  const home = useSectionHome()
  const saved = useSelector((s) => (section ? s.saved[SECTIONS[section].kind].length : 0))
  const counts = useCounts(section)
  if (!section) return null
  const s = SECTIONS[section]
  const item = (to, label, Icon, on, badge) => (
    <Link to={to} aria-current={on ? 'page' : undefined} className={cx('relative flex flex-col items-center justify-center gap-0.5 text-xs font-medium', on ? 'text-ink' : 'text-ink-2')}>
      <Icon size={22} strokeWidth={on ? 2.4 : 1.9} aria-hidden />{label}
      {badge > 0 && <Count n={badge} className="absolute left-1/2 top-1 ml-1.5" />}
    </Link>
  )
  return (
    <nav aria-label="Quick links" className="fixed inset-x-0 bottom-0 z-30 border-t border-line bg-white pb-[env(safe-area-inset-bottom)] md:hidden">
      <div className="grid h-16 grid-cols-5">
        {item(home(section), 'Browse', Search, new RegExp(`^/${section}(/|$)`).test(pathname) && pathname !== s.add)}
        {item('/saved', 'Saved', Heart, pathname === '/saved', saved)}
        <Link to={s.add} className="flex flex-col items-center justify-center gap-0.5 text-xs font-medium">
          <span className="grid h-7 w-11 place-items-center rounded-full bg-sun"><Plus size={20} strokeWidth={2.5} aria-hidden /></span>{s.addShort}
        </Link>
        {item('/messages', 'Messages', MessageCircle, pathname.startsWith('/messages'), counts.messages)}
        {item('/account', 'Account', UserRound, pathname.startsWith('/account'), counts.requests)}
      </div>
    </nav>
  )
}

function Footer() {
  const { support } = useSite()
  const section = useSection()
  const home = useSectionHome()
  const link = 'inline-flex min-h-9 items-center text-ink-2 hover:text-ink'
  const other = section && SECTIONS[section].other
  return (
    <footer className="mt-24 border-t border-line pb-24 pt-10 md:pb-10">
      <div className="wrap flex flex-wrap items-start justify-between gap-8 text-sm">
        <div>
          <Logo className="text-xl" />
          {(support.email || support.phone) && <p className="mt-3 flex flex-wrap gap-x-4 text-ink-2">Need help?{support.email && <a href={`mailto:${support.email}`} className="underline underline-offset-4 hover:text-ink">{support.email}</a>}{support.phone && <a href={`tel:${support.phone.replace(/\s/g, '')}`} className="underline underline-offset-4 hover:text-ink">{support.phone}</a>}</p>}
          {other && <p className="mt-3"><Link to={home(other)} className="inline-flex min-h-9 items-center font-medium underline underline-offset-4">{other === 'spaces' ? 'Renting a place? Go to LookBuy Spaces' : 'Buying at your university? Go to LookBuy Campus'}</Link></p>}
          {IS_DEMO && <p className="mt-3 max-w-[40ch] text-ink-2">Demo version. Listings, people and bookings are made up and stay in this browser.</p>}
        </div>
        <nav aria-label="Footer" className="grid grid-cols-2 gap-x-12">
          {section === 'campus' && <Link className={link} to="/campus">All universities</Link>}
          <Link className={link} to="/help">Help</Link><Link className={link} to="/safety">Staying safe</Link>
          <Link className={link} to="/terms">Terms</Link><Link className={link} to="/privacy">Privacy</Link>
        </nav>
      </div>
    </footer>
  )
}

function Toast({ t }) {
  const dispatch = useDispatch()
  useEffect(() => {
    const id = setTimeout(() => dispatch(dismissToast(t.id)), t.tone === 'bad' ? 6500 : 3800)
    return () => clearTimeout(id)
  }, [t, dispatch])
  const Icon = t.tone === 'bad' ? TriangleAlert : Check
  return (
    <div className="pop pointer-events-auto flex items-center gap-3 rounded-control bg-ink py-1.5 pl-4 pr-1.5 text-sm text-white shadow-lift">
      <Icon size={18} className={cx('shrink-0', t.tone === 'bad' ? 'text-[#ff9b85]' : 'text-sun')} aria-hidden />
      <span className="py-1.5">{t.text}</span>
      <IconButton label="Dismiss" className="!size-9 hover:!bg-white/15" onClick={() => dispatch(dismissToast(t.id))}><X size={16} /></IconButton>
    </div>
  )
}
export function Toasts() {
  const list = useSelector((s) => s.toasts)
  return <div role="status" aria-live="polite" className="pointer-events-none fixed inset-x-4 bottom-20 z-50 flex flex-col items-center gap-2 md:bottom-6">{list.map((t) => <Toast key={t.id} t={t} />)}</div>
}

const Skip = () => <a href="#main" className="sr-only z-50 rounded-control bg-ink px-4 py-3 text-white focus:not-sr-only focus:fixed focus:left-4 focus:top-4">Skip to content</a>

export default function Layout() {
  const { pathname } = useLocation()
  const { me } = useMe()
  const dispatch = useDispatch()
  const chosen = useSelector((s) => s.session.section)
  // Stay in the section last opened. Someone who lands on a shared page first starts in Campus.
  const here = sectionOfPath(pathname) ?? (!chosen && /^\/(account|saved|messages|notifications|people)/.test(pathname) ? 'campus' : null)
  useEffect(() => { if (here) dispatch(setSection(here)) }, [here, dispatch])
  useLive(me?.id)
  useSavedSync(me?.id)
  return (
    <>
      <Skip />
      <Notice />
      <Header />
      <main id="main" tabIndex={-1} className="min-h-[70svh] outline-none"><Outlet /></main>
      {!pathname.startsWith('/messages') && <Footer />}
      <MobileNav />
      <Toasts />
      {/* A fresh page load always has the key "default", so tell those apart by address. */}
      <ScrollRestoration getKey={(l) => (l.key === 'default' ? l.pathname : l.key)} />
    </>
  )
}
