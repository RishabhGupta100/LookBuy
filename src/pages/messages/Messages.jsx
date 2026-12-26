import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { useDispatch } from 'react-redux'
import { ArrowUp, Ban, ChevronLeft, Ellipsis, Flag, UserRound } from 'lucide-react'
import { api } from '../../api/endpoints'
import { errorText } from '../../api/client'
import { listingPath } from '../../components/ListingCard'
import { Button, Chip, Count, cx, Empty, IconButton, LoadError, Photo, Rows, Sheet, ShowMore } from '../../components/ui'
import { chatTime, clock, dayLabel } from '../../lib/format'
import { useMeta, useMore } from '../../lib/hooks'
import { SECTIONS, useSection, useSectionHome } from '../../lib/section'
import { useAct } from '../../lib/useAct'
import { setSection, toast, useMe } from '../../store'


function List({ section, current }) {
  const [limit, more] = useMore(section, 30)
  const home = useSectionHome()
  const { data, isError, error, refetch, isFetching } = api.useChatsQuery({ section, limit })
  if (isError) return <LoadError error={error} retry={refetch} />
  if (!data) return <div className="px-4"><Rows /></div>
  if (!data.items.length) return <div className="px-4"><Empty title="No messages yet" action={<Button look="outline" to={home(section)}>{section === 'spaces' ? 'Find a space' : 'Browse campus'}</Button>}>{section === 'spaces' ? 'Ask an owner a question from any space, and the conversation stays here.' : 'Message a seller from any item, and the conversation stays here.'}</Empty></div>
  return (
    <>
      <ul>
        {data.items.map((c) => (
          <li key={c.id}>
            <Link to={`/messages/${c.id}`} aria-current={c.id === current ? 'page' : undefined} className={cx('flex items-center gap-3 px-4 py-3 -outline-offset-2 transition-colors hover:bg-soft', c.id === current && 'bg-soft')}>
              <span className="relative shrink-0"><Photo src={c.photo} width={96} className="size-13 rounded-control" /></span>
              <span className="min-w-0 flex-1">
                <span className="flex items-baseline justify-between gap-3"><span className={cx('truncate', c.unread ? 'font-bold' : 'font-semibold')}>{c.other?.name}</span><span className="shrink-0 text-xs text-ink-2">{c.last && chatTime(c.last.at)}</span></span>
                <span className="block truncate text-sm text-ink-2">{c.title}</span>
                <span className="flex items-center justify-between gap-3"><span className={cx('truncate text-sm', c.unread ? 'font-medium' : 'text-ink-2')}>{c.last?.mine && 'You: '}{c.last?.text}</span><Count n={c.unread} className="shrink-0" /></span>
              </span>
            </Link>
          </li>
        ))}
      </ul>
      <div className="pb-6"><ShowMore data={data} busy={isFetching} onClick={more} /></div>
    </>
  )
}

const REASONS = ['Asking for money in advance', 'Rude or threatening', 'Spam', 'Not who they say they are']
function Menu({ chat }) {
  const [open, setOpen] = useState(false)
  const [reporting, setReporting] = useState(false)
  const [reason, setReason] = useState('')
  const [block, b] = api.useBlockChatMutation()
  const [report, r] = api.useReportChatMutation()
  const act = useAct()
  const row = 'flex min-h-13 w-full items-center gap-4 rounded-control px-3 text-left font-medium transition-colors hover:bg-soft disabled:opacity-50'
  const name = chat.other?.name.split(' ')[0]
  return (
    <>
      <IconButton label="More" onClick={() => { setReporting(false); setReason(''); setOpen(true) }}><Ellipsis size={21} /></IconButton>
      <Sheet open={open} onClose={() => setOpen(false)} title={reporting ? 'What happened?' : chat.other?.name}
        footer={reporting && <Button className="flex-1" disabled={!reason} busy={r.isLoading} onClick={async () => { if (await act(report({ id: chat.id, reason }), 'Reported. An admin will read this conversation.')) setOpen(false) }}>Send report</Button>}>
        {reporting ? <><div className="flex flex-wrap gap-2">{REASONS.map((x) => <Chip key={x} on={x === reason} onClick={() => setReason(x)}>{x}</Chip>)}</div><p className="mt-4 text-sm text-ink-2">Admins can read this conversation only after you report it.</p></> : (
          <div className="-mx-3">
            {!chat.gone && <Link to={`/people/${chat.other.id}`} className={row}><UserRound size={20} aria-hidden />View profile</Link>}
            <button type="button" className={row} disabled={b.isLoading} onClick={async () => { if (await act(block({ id: chat.id, blocked: !chat.blocked }), chat.blocked ? `${name} can write to you again.` : `${name} can't write to you any more.`)) setOpen(false) }}><Ban size={20} aria-hidden />{chat.blocked ? `Unblock ${name}` : `Block ${name}`}</button>
            <button type="button" className={cx(row, 'text-bad')} onClick={() => setReporting(true)}><Flag size={20} aria-hidden />Report conversation</button>
          </div>
        )}
      </Sheet>
    </>
  )
}

function Composer({ chat }) {
  const [text, setText] = useState('')
  const [send] = api.useSendMessageMutation()
  const { me } = useMe()
  const dispatch = useDispatch()
  const box = useRef(null)
  useLayoutEffect(() => { const el = box.current; el.style.height = 'auto'; el.style.height = `${Math.min(el.scrollHeight + 2, 144)}px` }, [text])
  const go = async (e) => {
    e?.preventDefault()
    const body = text.trim()
    if (!body) return
    setText('')
    box.current.focus()
    try { await send({ id: chat.id, text: body, me: me.id }).unwrap() } catch (x) { setText((t) => t || body); dispatch(toast(errorText(x), 'bad')) }
  }
  const key = (e) => { if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing && matchMedia('(pointer: fine)').matches) go(e) }
  return (
    <form onSubmit={go} className="flex items-end gap-2 border-t border-line bg-white px-4 py-3" style={{ paddingBottom: 'max(12px, env(safe-area-inset-bottom))' }}>
      <textarea ref={box} rows={1} value={text} onChange={(e) => setText(e.target.value)} onKeyDown={key} maxLength={1000} placeholder="Write a message" aria-label="Write a message"
        className="min-h-12 flex-1 resize-none rounded-control bg-soft px-4 py-[11px] transition-shadow placeholder:text-ink-2 focus:bg-white focus:shadow-[0_0_0_2px_var(--color-ink)] focus:outline-none" />
      <button type="submit" aria-label="Send" disabled={!text.trim()} className="grid size-12 shrink-0 place-items-center rounded-full bg-sun transition-[background-color,opacity,transform] hover:bg-[#ffc700] active:scale-95 disabled:opacity-45"><ArrowUp size={21} strokeWidth={2.4} aria-hidden /></button>
    </form>
  )
}

function Thread({ id }) {
  const { data: c, isError, error, refetch } = api.useChatQuery(id, { pollingInterval: 30000, skipPollingIfUnfocused: true })
  const [loadOlder, older] = api.useLazyOlderMessagesQuery()
  const [markRead] = api.useReadChatMutation()
  const { me } = useMe()
  const dispatch = useDispatch()
  const nav = useNavigate()
  const act = useAct()
  const [kept, setKept] = useState([]) // everything loaded so far, so a refresh never drops earlier lines
  const [more, setMore] = useState(null)
  const scroller = useRef(null)
  const stick = useRef(true)
  const before = useRef(null)
  useMeta(c ? `${c.other?.name}, messages` : 'Messages')

  const seen = new Set()
  const all = [...kept, ...(c?.messages ?? [])].filter((m) => !seen.has(m.id) && seen.add(m.id)).sort((a, b) => !!a.sending - !!b.sending || a.at.localeCompare(b.at))
  useEffect(() => { if (c) setKept((k) => { const have = new Set(k.map((m) => m.id)); const add = c.messages.filter((m) => !have.has(m.id) && !m.sending); return add.length ? [...k, ...add] : k }) }, [c])
  useEffect(() => { if (c) dispatch(setSection(c.kind === 'spaces' ? 'spaces' : 'campus')) }, [c?.kind, dispatch]) // eslint-disable-line
  useEffect(() => {
    const read = () => { if (c?.unread && !document.hidden) markRead(id) }
    read()
    document.addEventListener('visibilitychange', read)
    return () => document.removeEventListener('visibilitychange', read)
  }, [c, id, markRead])
  useLayoutEffect(() => {
    const el = scroller.current
    if (!el) return
    if (before.current !== null) { el.scrollTop = el.scrollHeight - before.current; before.current = null } // stay on the same line after loading earlier ones
    else if (stick.current) el.scrollTop = el.scrollHeight
  }, [all.length])

  if (isError) return <div className="grid h-full place-items-center px-4"><Empty title="We can't open this conversation" action={<Button look="outline" onClick={error?.status === 404 ? () => nav('/messages') : refetch}>{error?.status === 404 ? 'All messages' : 'Try again'}</Button>}>{errorText(error)}</Empty></div>
  if (!c) return <div className="px-4 pt-4"><Rows /></div>
  const hasMore = more ?? c.more
  const earlier = async () => {
    const r = await loadOlder({ id, before: all[0].id })
    if (r.error) return dispatch(toast(errorText(r.error), 'bad'))
    before.current = scroller.current.scrollHeight - scroller.current.scrollTop
    setKept((k) => [...r.data.messages, ...k])
    setMore(r.data.more)
  }
  const lastMine = all.findLast((m) => m.by === me.id && !m.sending)
  const answered = lastMine && all.at(-1).id === lastMine.id
  const listing = c.kind === 'spaces' ? `/spaces/${c.listing}` : c.university ? listingPath({ kind: 'products', id: c.listing, university: c.university }) : null
  const Title = listing ? Link : 'span'
  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className="flex items-center gap-3 border-b border-line px-2 py-2.5 md:px-4">
        <Link to="/messages" aria-label="All messages" className="grid size-11 shrink-0 place-items-center rounded-full hover:bg-soft md:hidden"><ChevronLeft size={22} /></Link>
        <Photo src={c.photo} width={96} className="size-11 rounded-control" />
        <div className="min-w-0 flex-1"><h2 className="truncate text-base leading-snug">{c.other?.name}</h2><Title {...(listing && { to: listing })} className={cx('-mb-1 block truncate pb-2 text-sm text-ink-2', listing && 'hover:text-ink hover:underline')}>{c.title}</Title></div>
        <Menu chat={c} />
      </div>
      <div ref={scroller} onScroll={(e) => { const t = e.currentTarget; stick.current = t.scrollHeight - t.scrollTop - t.clientHeight < 80 }} className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 py-5" role="log" aria-label="Messages" tabIndex={0}>
        {hasMore && <div className="mb-5 flex justify-center"><Button size="sm" look="outline" busy={older.isFetching} onClick={earlier}>Earlier messages</Button></div>}
        <ol className="flex flex-col">
          {all.map((m, i) => {
            const mine = m.by === me.id
            const prev = all[i - 1]
            const next = all[i + 1]
            const day = !prev || dayLabel(prev.at) !== dayLabel(m.at)
            const last = !next || next.by !== m.by || new Date(next.at) - new Date(m.at) > 3e5 || dayLabel(next.at) !== dayLabel(m.at)
            if (m.system) return (
              <li key={m.id} className="mb-4 flex flex-col items-center text-center">
                {day && <span className="mb-4 mt-2 text-xs font-medium text-ink-2">{dayLabel(m.at)}</span>}
                <p className="max-w-full break-words rounded-control bg-ok-soft px-4 py-2 text-sm font-medium text-ok">{mine ? 'You' : c.other?.name}: {m.text}</p>
                <time dateTime={m.at} className="mt-1 text-xs text-ink-2 tabular-nums">{clock(m.at)}</time>
              </li>
            )
            return (
              <li key={m.id} className={cx('flex flex-col', mine ? 'items-end' : 'items-start', last ? 'mb-4' : 'mb-1')}>
                {day && <span className="mb-4 mt-2 self-center text-xs font-medium text-ink-2">{dayLabel(m.at)}</span>}
                <span className="sr-only">{mine ? 'You' : c.other?.name}:</span>
                <p className={cx('max-w-[min(78%,34rem)] whitespace-pre-wrap break-words rounded-[18px] px-4 py-2 transition-opacity', mine ? 'bg-ink text-white' : 'bg-soft', last && (mine ? 'rounded-br-md' : 'rounded-bl-md'), m.sending && 'opacity-60')}>{m.text}</p>
                {last && <time dateTime={m.at} className="mt-1 px-1 text-xs text-ink-2 tabular-nums">{m.sending ? 'Sending' : clock(m.at)}{answered && m.id === lastMine.id && c.seen && ', seen'}</time>}
              </li>
            )
          })}
        </ol>
      </div>
      {c.blocked || c.gone ? (
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line px-4 py-4 text-ink-2"><span>{c.gone ? "This person isn't on LookBuy any more." : 'You blocked this person.'}</span>{c.blocked && !c.gone && <UnblockButton chat={c} act={act} />}</div>
      ) : <Composer key={id} chat={c} />}
    </div>
  )
}
function UnblockButton({ chat, act }) {
  const [block, { isLoading }] = api.useBlockChatMutation()
  return <Button size="sm" look="outline" busy={isLoading} onClick={() => act(block({ id: chat.id, blocked: false }))}>Unblock</Button>
}

export default function Messages() {
  const { id } = useParams()
  const section = useSection() ?? 'campus'
  const { other } = SECTIONS[section]
  const { data: counts } = api.useCountsQuery()
  const dispatch = useDispatch()
  useMeta(id ? undefined : 'Messages')
  const waiting = counts?.[other].messages
  return (
    <div className="wrap md:pt-4">
      <div className={cx('md:grid md:h-[calc(100svh-104px)] md:grid-cols-[22rem_minmax(0,1fr)] md:overflow-hidden md:rounded-card md:border md:border-line', id && 'max-md:fixed max-md:inset-x-0 max-md:bottom-0 max-md:top-0 max-md:z-40 max-md:bg-white')}>
        <div className={cx('min-h-0 overflow-y-auto overscroll-contain max-md:-mx-4 md:border-r md:border-line', id && 'max-md:hidden')}>
          <h1 className="px-4 pb-3 pt-8 text-2xl md:pt-5 md:text-xl">Messages</h1>
          {waiting > 0 && <button type="button" onClick={() => dispatch(setSection(other))} className="mx-4 mb-2 flex min-h-11 w-[calc(100%-2rem)] items-center justify-between gap-3 rounded-control bg-sun-soft px-4 text-left text-sm font-medium">{waiting} unread in {SECTIONS[other].name}<span className="underline underline-offset-4">Show</span></button>}
          <List section={section} current={id} />
        </div>
        <div className={cx('min-h-0 min-w-0', id ? 'max-md:h-full' : 'max-md:hidden')}>
          {id ? <Thread key={id} id={id} /> : <div className="grid h-full place-items-center px-6 text-center text-ink-2">Pick a conversation to read it here.</div>}
        </div>
      </div>
    </div>
  )
}
