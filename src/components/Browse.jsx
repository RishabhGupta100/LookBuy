import { useEffect, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { ArrowUpDown, Search, SlidersHorizontal, X } from 'lucide-react'
import { useDebounced, useFlip } from '../lib/hooks'
import { plural } from '../lib/format'
import ListingCard, { CardSkeletons, GRID } from './ListingCard'
import { Button, Count, cx, Empty, IconButton, LoadError, Reveal, Sheet, ShowMore, Tabs } from './ui'

const SORTS = [{ value: '', label: 'Newest first' }, { value: 'low', label: 'Price: low to high' }, { value: 'high', label: 'Price: high to low' }]

/** Filters live in the URL, so a filtered page can be shared, refreshed or reached with Back. */
export function useFilters() {
  const [params, setParams] = useSearchParams()
  const values = Object.fromEntries(params)
  const set = (changes) =>
    setParams((old) => {
      const p = new URLSearchParams(old)
      Object.entries(changes).forEach(([k, v]) => (v === '' || v == null ? p.delete(k) : p.set(k, v)))
      return p
    }, { replace: true, preventScrollReset: true })
  return { values, set, clear: () => setParams({}, { replace: true, preventScrollReset: true }) }
}

export const toggleIn = (csv, v) => {
  const s = new Set((csv || '').split(',').filter(Boolean))
  if (!s.delete(v)) s.add(v)
  return [...s].join(',')
}

export default function Browse({ kind, heading, categories, filters, query, more, noun, sheetKeys, chips = [], placeholder, renderFilters, emptyAction, empty, extraActions }) {
  const { values, set, clear } = filters
  const [text, setText] = useState(values.q ?? '')
  const [open, setOpen] = useState(false)
  const term = useDebounced(text.trim())
  useEffect(() => { if (term !== (values.q ?? '')) set({ q: term }) }, [term]) // eslint-disable-line
  useEffect(() => { if (!values.q) setText('') }, [values.q])

  const { data: page, isError, error, refetch, isFetching } = query
  const data = page?.items
  const grid = useFlip(data)
  const active = sheetKeys.filter((k) => values[k]).length
  const reset = () => { setText(''); clear() }

  return (
    <>
      <div className="wrap pt-6 md:pt-10">
        {heading}
        <div className="mt-6 flex gap-2 md:mt-8 md:gap-3">
          <div className="relative min-w-0 flex-1 md:max-w-lg">
            <Search size={19} className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-ink-2" aria-hidden />
            <input type="search" value={text} onChange={(e) => setText(e.target.value)} placeholder={placeholder} aria-label={placeholder} enterKeyHint="search"
              className="h-12 w-full rounded-control bg-soft pl-11 pr-11 transition-shadow placeholder:text-ink-2 focus:bg-white focus:shadow-[0_0_0_2px_var(--color-ink)] focus:outline-none [&::-webkit-search-cancel-button]:hidden" />
            {text && <IconButton label="Clear search" className="absolute right-0.5 top-0.5" onClick={() => setText('')}><X size={18} /></IconButton>}
          </div>
          {extraActions}
          <Button look="outline" className="max-md:w-12 max-md:!px-0" onClick={() => setOpen(true)} aria-label={`Filters${active ? `, ${active} on` : ''}`}>
            <SlidersHorizontal size={18} aria-hidden /><span className="max-md:hidden">Filters</span>
            <Count n={active} className="max-md:absolute max-md:-right-1.5 max-md:-top-1.5" />
          </Button>
          <div className="relative ml-auto max-md:hidden">
            <ArrowUpDown size={17} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2" aria-hidden />
            <select aria-label="Sort" value={values.sort ?? ''} onChange={(e) => set({ sort: e.target.value })} className="h-12 appearance-none rounded-control border border-line bg-white pl-10 pr-4 font-medium transition-colors hover:border-ink">
              {SORTS.map((s) => <option key={s.value} value={s.value}>{s.label}</option>)}
            </select>
          </div>
        </div>
      </div>

      <div className="sticky z-20 mt-4 border-b border-line bg-white transition-[top] duration-300 ease-glide" style={{ top: 'calc(var(--header-h) - 1px)' }}>
        <div className="wrap">
          <Tabs label="Categories" value={values.category ?? ''} onChange={(v) => set({ category: v })} items={[{ value: '', label: 'All' }, ...categories]} className="-mx-4 px-4 md:mx-0 md:px-0" />
        </div>
      </div>

      <div className="wrap pt-6">
        <div className="mb-5 flex min-h-11 flex-wrap items-center gap-2">
          <p className="mr-2 text-sm text-ink-2" role="status">{page ? plural(page.total, noun) : 'Loading'}</p>
          {chips.map((c) => (
            <button key={c.label} type="button" onClick={c.clear} aria-label={`Remove filter: ${c.label}`} className="pop inline-flex h-9 items-center gap-1.5 rounded-full bg-soft pl-3.5 pr-2.5 text-sm transition-colors hover:bg-line">
              {c.label}<X size={15} aria-hidden />
            </button>
          ))}
          {chips.length > 1 && <button type="button" onClick={reset} className="h-9 px-2 text-sm font-medium underline underline-offset-4">Clear all</button>}
        </div>
        {isError ? <LoadError error={error} retry={refetch} /> : data && !data.length ? (
          !Object.keys(values).length && empty ? empty : (
            <Empty title={Object.keys(values).length ? `No ${noun}s match` : `No ${noun}s here yet`} action={Object.keys(values).length ? <Button look="outline" onClick={reset}>Clear filters</Button> : emptyAction}>
              {Object.keys(values).length ? 'Try a wider price range or another category.' : 'Be the first to list one.'}
            </Empty>
          )
        ) : (
          <div ref={grid} className={cx('relative transition-opacity', GRID[kind], isFetching && data && 'opacity-80')} aria-busy={!data}>
            {data ? data.map((p, i) => <Reveal key={p.id} now={i < 4} data-flip={p.id}><ListingCard item={p} eager={i < 4} /></Reveal>) : <CardSkeletons space={kind === 'spaces'} />}
          </div>
        )}
        {!isError && <ShowMore data={page} busy={isFetching} onClick={more} />}
      </div>

      <Sheet open={open} onClose={() => setOpen(false)} title="Filters"
        footer={<><Button look="quiet" onClick={() => set(Object.fromEntries(sheetKeys.map((k) => [k, ''])))} disabled={!active}>Reset</Button><Button className="flex-1" onClick={() => setOpen(false)}>{page ? `Show ${plural(page.total, noun)}` : 'Show results'}</Button></>}>
        <div className="space-y-7">
          <div className="md:hidden">
            <h3 className="mb-3">Sort</h3>
            <div className="flex flex-wrap gap-2">
              {SORTS.map((s) => <button key={s.value} type="button" aria-pressed={(values.sort ?? '') === s.value} onClick={() => set({ sort: s.value })} className={cx('h-11 rounded-full border px-4 text-sm font-medium transition-colors', (values.sort ?? '') === s.value ? 'border-ink bg-ink text-white' : 'border-line')}>{s.label}</button>)}
            </div>
          </div>
          {renderFilters({ values, set })}
        </div>
      </Sheet>
    </>
  )
}
