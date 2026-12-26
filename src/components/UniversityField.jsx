import { useId, useRef, useState } from 'react'
import { ChevronDown, Search } from 'lucide-react'
import { api } from '../api/endpoints'
import { useDebounced } from '../lib/hooks'
import { useSite } from '../lib/useSite'
import { cx, LoadError, Rows, Sheet } from './ui'

/** Server-side search over every university in India. Empty text lists the busiest campuses first. */
export function useUniSearch(q, limit, skip) {
  const term = useDebounced(q.trim(), 180)
  return api.useUniversitiesQuery({ q: term, limit }, { skip })
}

export function UniSearchBox({ value, onChange, className, ...rest }) {
  return (
    <div className={cx('relative', className)}>
      <Search size={19} className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-ink-2" aria-hidden />
      <input type="search" value={value} onChange={(e) => onChange(e.target.value)} placeholder="Name, short name or city" aria-label="Search universities" autoComplete="off" {...rest}
        className="h-12 w-full rounded-control bg-soft pl-11 pr-4 transition-shadow placeholder:text-ink-2 focus:bg-white focus:shadow-[0_0_0_2px_var(--color-ink)] focus:outline-none" />
    </div>
  )
}

export function NotListed() {
  const { support } = useSite()
  return <>Try its short name or city, such as "NIT" or "Pune".{support.email && <> Still missing? Write to <a className="font-medium text-ink underline underline-offset-4" href={`mailto:${support.email}?subject=Add my university`}>{support.email}</a>.</>}</>
}

/** Looks like the other form fields and opens a searchable list. `none` is the label for "no university". */
export default function UniversityField({ label = 'University', value, onChange, error, hint, none, compact }) {
  const id = useId()
  const [open, setOpen] = useState(false)
  const [q, setQ] = useState('')
  const box = useRef(null)
  const { data: current } = api.useUniversityQuery(value, { skip: !value })
  const { data, isError, error: problem, refetch, isFetching } = useUniSearch(q, 30, !open)
  const pick = (u) => { onChange(u); setOpen(false) }
  const show = () => { setQ(''); setOpen(true); setTimeout(() => box.current?.querySelector('input')?.focus(), 60) }
  const text = value ? current?.name ?? '\u00a0' : none
  return (
    <div className={compact && 'max-sm:flex-1'}>
      {compact ? (
        <button type="button" onClick={show} className="inline-flex h-11 w-full max-w-64 items-center justify-between gap-2 rounded-control border border-line bg-white px-3 text-sm font-medium transition-colors hover:border-ink max-sm:max-w-none"><span className="truncate">{text}</span><ChevronDown size={16} className="shrink-0 text-ink-2" aria-hidden /></button>
      ) : (
        <button type="button" id={id} onClick={show} aria-haspopup="dialog" aria-invalid={!!error} aria-describedby={error || hint ? `${id}-note` : undefined}
          className={cx('relative h-14 w-full rounded-control border bg-white pl-4 pr-10 text-left transition-colors hover:border-ink-3', error ? 'border-bad' : 'border-line')}>
          <span className={cx('block text-ink-2', text ? 'text-xs' : 'truncate')}>{label}</span>
          {text && <span className="block truncate">{text}</span>}
          <ChevronDown size={18} className="absolute right-3.5 top-[19px] text-ink-2" aria-hidden />
        </button>
      )}
      {(error || hint) && <p id={`${id}-note`} role={error ? 'alert' : undefined} className={cx('mt-1.5 px-1 text-xs', error ? 'text-bad' : 'text-ink-2')}>{error || hint}</p>}
      <Sheet open={open} onClose={() => setOpen(false)} title={label} width={520}>
        <div ref={box} className="sticky top-0 z-10 bg-white pb-3 pt-0.5"><UniSearchBox value={q} onChange={setQ} /></div>
        <div className="h-[52svh]" aria-busy={isFetching}>
          {isError ? <LoadError error={problem} retry={refetch} /> : !data ? <Rows /> : (
            <ul className={cx('transition-opacity', isFetching && 'opacity-60')}>
              {none && !q && <li><Row on={!value} onClick={() => pick(null)} name={none} /></li>}
              {data.items.map((u) => <li key={u.id}><Row on={u.id === value} onClick={() => pick(u)} name={u.name} note={[u.city, u.state].filter(Boolean).join(', ')} /></li>)}
              {!data.items.length && <li className="px-3 py-6 text-ink-2"><NotListed /></li>}
              {data.total > data.items.length && <li className="px-3 py-4 text-sm text-ink-2">Keep typing to narrow down {data.total.toLocaleString('en-IN')} universities.</li>}
            </ul>
          )}
        </div>
      </Sheet>
    </div>
  )
}
const Row = ({ on, onClick, name, note }) => (
  <button type="button" onClick={onClick} aria-pressed={on} className={cx('flex min-h-14 w-full flex-col justify-center rounded-control px-3 py-2 text-left transition-colors hover:bg-soft', on && 'bg-sun-soft')}>
    <span className="font-medium leading-snug">{name}</span>{note && <span className="text-sm text-ink-2">{note}</span>}
  </button>
)
