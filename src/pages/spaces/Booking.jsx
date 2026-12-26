import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useDispatch } from 'react-redux'
import { Minus, Plus } from 'lucide-react'
import { api } from '../../api/endpoints'
import { errorText } from '../../api/client'
import { useGate } from '../../components/Detail'
import { Button, cx, IconButton, Textarea } from '../../components/ui'
import { DAYS } from '../../lib/constants'
import { addDays, dayDate, fromIso, hour, isoDay, money, plural } from '../../lib/format'
import { useSite } from '../../lib/useSite'
import { toast } from '../../store'

const AHEAD = 21

function Stepper({ label, value, set, min = 1, max, unit }) {
  return (
    <div className="flex items-center justify-between">
      <span className="font-medium">{label}</span>
      <div className="flex items-center gap-1">
        <IconButton label={`Fewer ${unit}`} disabled={value <= min} onClick={() => set(value - 1)} className="border border-line disabled:opacity-40"><Minus size={17} /></IconButton>
        <output className="w-10 text-center font-semibold tabular-nums">{value}</output>
        <IconButton label={`More ${unit}`} disabled={value >= max} onClick={() => set(value + 1)} className="border border-line disabled:opacity-40"><Plus size={17} /></IconButton>
      </div>
    </div>
  )
}

export default function Booking({ space, onDone }) {
  const { data: taken = [] } = api.useAvailabilityQuery(space.id)
  const [book, { isLoading }] = api.useCreateBookingMutation()
  const dispatch = useDispatch()
  const nav = useNavigate()
  const gate = useGate()
  const { payments } = useSite()
  const [mode, setMode] = useState(space.hourlyPrice ? 'hourly' : 'daily')
  const [range, setRange] = useState(null)
  const [days, setDays] = useState(1)
  const [guests, setGuests] = useState(1)
  const [note, setNote] = useState('')
  const [problem, setProblem] = useState('')

  const slots = [...Array(space.closeHour - space.openHour)].map((_, i) => space.openHour + i)
  const free = useMemo(() => {
    const covers = (b, iso) => iso >= b.date && iso <= isoDay(addDays(fromIso(b.date), Math.max(1, b.days) - 1))
    const now = new Date()
    return {
      open: (iso) => space.openDays.includes(fromIso(iso).getDay()),
      hour: (iso, h) => !(iso === isoDay(now) && h <= now.getHours()) && !taken.some((b) => covers(b, iso) && (b.mode === 'daily' || (h >= b.startHour && h < b.endHour))),
      day: (iso) => iso !== isoDay(now) && !taken.some((b) => covers(b, iso)),
    }
  }, [taken, space])
  const usable = (iso) => free.open(iso) && (mode === 'daily' ? free.day(iso) : slots.some((h) => free.hour(iso, h)))
  const dates = [...Array(AHEAD)].map((_, i) => isoDay(addDays(new Date(), i)))
  const [picked, setDate] = useState(null)
  const date = picked && usable(picked) ? picked : dates.find(usable)

  const allFree = (a, b) => slots.filter((h) => h >= a && h < b).every((h) => free.hour(date, h))
  const tap = (h) => {
    setProblem('')
    if (!range) return setRange([h, h + 1])
    const [a, b] = range
    if (h >= a && h < b) return setRange(b - a === 1 ? null : [h, h + 1])
    const next = [Math.min(a, h), Math.max(b, h + 1)]
    setRange(allFree(...next) ? next : [h, h + 1])
  }
  let maxDays = 1
  while (date && maxDays < 14 && usable(isoDay(addDays(fromIso(date), maxDays)))) maxDays++
  const span = Math.min(days, maxDays)
  const total = mode === 'daily' ? span * space.dailyPrice : range ? (range[1] - range[0]) * space.hourlyPrice : 0

  const submit = async () => {
    try {
      await book({ space: space.id, mode, date, days: span, guests, note, startHour: range?.[0], endHour: range?.[1] }).unwrap()
      onDone?.()
      dispatch(toast('Request sent. The owner will confirm or decline it.'))
      nav('/account/bookings')
    } catch (e) { setProblem(errorText(e)); setRange(null) }
  }
  if (!date) return <p className="py-6 text-ink-2">Fully booked for the next {AHEAD} days. Save it and check again later.</p>
  return (
    <div className="space-y-6">
      {space.hourlyPrice && space.dailyPrice && (
        <div className="relative grid h-12 grid-cols-2 rounded-control bg-soft p-1" role="group" aria-label="Rent by">
          <span aria-hidden className="absolute inset-y-1 left-1 w-[calc(50%-4px)] rounded-lg bg-white shadow-[0_1px_3px_rgb(27_27_24/0.15)] transition-transform duration-300 ease-glide" style={{ transform: `translateX(${mode === 'daily' ? 100 : 0}%)` }} />
          {[['hourly', `${money(space.hourlyPrice)} / hour`], ['daily', `${money(space.dailyPrice)} / day`]].map(([m, label]) => (
            <button key={m} type="button" aria-pressed={mode === m} onClick={() => { setMode(m); setRange(null) }} className={cx('relative text-sm font-semibold transition-colors', mode === m ? 'text-ink' : 'text-ink-2')}>{label}</button>
          ))}
        </div>
      )}
      <div>
        <p className="mb-2.5 flex justify-between font-medium"><span>{mode === 'daily' ? 'Start day' : 'Day'}</span><span className="text-ink-2">{dayDate(fromIso(date))}</span></p>
        <div className="no-bar -mx-5 flex gap-2 overflow-x-auto px-5 py-0.5 sm:-mx-6 sm:px-6">
          {dates.map((iso) => {
            const d = fromIso(iso)
            return (
              <button key={iso} type="button" disabled={!usable(iso)} aria-pressed={iso === date} aria-label={dayDate(d)} onClick={() => { setDate(iso); setRange(null); setProblem('') }}
                className={cx('flex h-16 w-13 shrink-0 flex-col items-center justify-center rounded-control border transition-colors disabled:border-transparent disabled:bg-soft disabled:text-ink-3 disabled:line-through', iso === date ? 'border-ink bg-ink text-white' : 'border-line hover:border-ink')}>
                <span className="text-xs">{DAYS[d.getDay()]}</span><span className="text-lg font-semibold leading-tight tabular-nums">{d.getDate()}</span>
              </button>
            )
          })}
        </div>
      </div>
      {mode === 'hourly' ? (
        <div>
          <p className="mb-2.5 flex justify-between font-medium"><span>Time</span><span className="text-ink-2">{range ? `${hour(range[0])} to ${hour(range[1])}` : 'Tap a start and an end'}</span></p>
          <div className="grid grid-cols-4 gap-2">
            {slots.map((h) => {
              const on = range && h >= range[0] && h < range[1]
              return (
                <button key={h} type="button" disabled={!free.hour(date, h)} aria-pressed={!!on} aria-label={`${hour(h)} to ${hour(h + 1)}`} onClick={() => tap(h)}
                  className={cx('h-11 whitespace-nowrap rounded-control border text-sm font-medium tabular-nums transition-colors disabled:border-transparent disabled:bg-soft disabled:text-ink-3 disabled:line-through', on ? 'border-sun bg-sun' : 'border-line hover:border-ink')}>
                  {hour(h)}
                </button>
              )
            })}
          </div>
        </div>
      ) : <Stepper label="Days" unit="days" value={span} set={setDays} max={maxDays} />}
      <Stepper label={`People (up to ${space.capacity})`} unit="people" value={guests} set={setGuests} max={space.capacity} />
      <Textarea style={{ minHeight: 88 }} label="Message to the owner (optional)" value={note} onChange={(e) => setNote(e.target.value)} maxLength={300} />
      <div>
        {problem && <p role="alert" className="mb-3 text-sm text-bad">{problem}</p>}
        <div className="mb-3 flex items-baseline justify-between">
          <span className="text-ink-2">{mode === 'daily' ? plural(span, 'day') : range ? plural(range[1] - range[0], 'hour') : 'Total'}</span>
          <span className="text-xl font-bold tabular-nums">{money(total)}</span>
        </div>
        <Button className="w-full" busy={isLoading} disabled={!total} onClick={gate(submit)}>{total ? 'Request to book' : 'Pick a time first'}</Button>
        <p className="mt-2.5 text-center text-xs text-ink-2">{payments.on ? 'You pay after the owner confirms.' : 'You pay the owner directly after they confirm.'}</p>
      </div>
    </div>
  )
}
