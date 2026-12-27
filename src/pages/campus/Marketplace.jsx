import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { useDispatch } from 'react-redux'
import { ArrowRight, Bell, Check } from 'lucide-react'
import { api } from '../../api/endpoints'
import { errorText } from '../../api/client'
import Browse, { toggleIn, useFilters } from '../../components/Browse'
import { PriceRange, priceChip } from '../../components/PriceRange'
import { Button, Chip, Input } from '../../components/ui'
import { CONDITIONS, labelOf } from '../../lib/constants'
import { plural } from '../../lib/format'
import { trackSpotlight, useMeta, useMore } from '../../lib/hooks'
import { useCategories } from '../../lib/useSite'
import { pickUniversity, toast, useMe } from '../../store'

const SCOPE_LABEL = { city: 'Same city', state: 'Same state', popular: 'Active campus' }

function EmptyCampus({ uni, campus }) {
  const { me } = useMe()
  const dispatch = useDispatch()
  const { data: nearby } = api.useNearbyUniversitiesQuery(uni, { skip: !campus })
  const [subscribe, { isLoading }] = api.useSubscribeCampusAlertMutation()
  const [email, setEmail] = useState('')
  const [error, setError] = useState('')
  const [done, setDone] = useState('')

  const submit = async (e) => {
    e?.preventDefault()
    setError('')
    const target = me?.email ?? email.trim()
    if (!me && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(target)) {
      setError('Enter a valid email address.')
      return
    }
    try {
      const r = await subscribe({ id: uni, email: me ? undefined : target }).unwrap()
      setDone(r.email)
      dispatch(toast("You'll be notified when items drop here."))
    } catch (err) {
      setError(errorText(err))
    }
  }

  const items = nearby?.items ?? []
  const hasLocal = items.some((x) => x.scope === 'city' || x.scope === 'state')

  return (
    <div className="py-10 md:py-14">
      <div className="mx-auto max-w-lg text-center">
        <h2 className="text-xl md:text-2xl">No items at {campus?.name ?? 'this campus'} yet</h2>
        <p className="mt-2 text-ink-2">Be the first to list something, or get notified when items drop here.</p>

        <div className="mt-6 flex flex-col items-center gap-3">
          {done ? (
            <p role="status" className="inline-flex min-h-12 items-center gap-2 rounded-control bg-ok-soft px-4 text-sm font-medium text-ok">
              <Check size={18} strokeWidth={2.5} aria-hidden />
              We&apos;ll notify {done} when items drop.
            </p>
          ) : me ? (
            <div className="flex flex-wrap justify-center gap-3">
              <Button to="/sell">Sell an item</Button>
              <Button look="outline" busy={isLoading} onClick={submit}>
                <Bell size={18} aria-hidden />
                Notify me when items drop
              </Button>
            </div>
          ) : (
            <>
              <form onSubmit={submit} className="flex w-full max-w-md flex-col gap-2 sm:flex-row sm:items-start">
                <Input type="email" label="Email for drop alerts" value={email} onChange={(e) => { setEmail(e.target.value); if (error) setError('') }} error={error} autoComplete="email" className="flex-1 text-left" />
                <Button type="submit" busy={isLoading} className="h-14 sm:shrink-0">
                  <Bell size={18} aria-hidden />
                  Notify me
                </Button>
              </form>
              <p className="text-sm text-ink-2">
                Have something to sell? <Link to="/sell" className="font-medium text-ink underline underline-offset-4">Sell an item</Link>
              </p>
            </>
          )}
          {done && <Button look="outline" size="sm" to="/sell">Sell an item</Button>}
        </div>
      </div>

      {items.length > 0 && (
        <section className="mt-14 border-t border-line pt-10">
          <div className="mb-5 flex flex-wrap items-baseline justify-between gap-2">
            <div>
              <h3 className="text-lg md:text-xl">{hasLocal ? 'Nearby colleges with items' : 'Active colleges with items'}</h3>
              <p className="mt-0.5 text-sm text-ink-2">Browse listings students are already selling nearby.</p>
            </div>
            <Link to="/campus" className="inline-flex min-h-9 items-center text-sm font-medium text-ink-2 underline underline-offset-4 hover:text-ink">All universities</Link>
          </div>
          <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {items.map((u) => (
              <li key={u.id}>
                <Link
                  to={`/campus/${u.id}`}
                  onClick={() => dispatch(pickUniversity(u.id))}
                  onPointerMove={trackSpotlight}
                  className="spotlight group flex h-full min-h-22 items-center justify-between gap-4 rounded-card border border-line px-5 py-4 transition-colors active:bg-soft"
                >
                  <span className="min-w-0">
                    <span className="block font-semibold leading-snug">{u.name}</span>
                    <span className="mt-0.5 block text-sm text-ink-2">
                      {[u.city, u.state].filter(Boolean).join(', ')} · {plural(u.listings, 'item')}
                    </span>
                    <span className="mt-1 inline-block text-xs font-medium text-ink-3">{SCOPE_LABEL[u.scope]}</span>
                  </span>
                  <ArrowRight size={18} className="shrink-0 text-ink-3 transition-transform duration-200 group-hover:translate-x-1 group-hover:text-ink" aria-hidden />
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  )
}

export default function Marketplace() {
  const { uni } = useParams()
  const dispatch = useDispatch()
  const { data: campus, isError: unknown } = api.useUniversityQuery(uni)
  const { shown } = useCategories('products')
  const filters = useFilters()
  const { values, set } = filters
  const [limit, more] = useMore(uni + JSON.stringify(values))
  const query = api.useProductsQuery({ ...values, university: uni, limit })
  useEffect(() => { if (campus) dispatch(pickUniversity(uni)) }, [campus, uni, dispatch])
  useMeta(campus && `Buy and sell at ${campus.name}`, campus && `Used cycles, books, coolers, furniture and electronics from students at ${campus.name}, ${campus.city}.`)

  const chips = [
    ...(values.condition?.split(',') ?? []).map((c) => ({ label: labelOf(CONDITIONS, c), clear: () => set({ condition: toggleIn(values.condition, c) }) })),
    ...priceChip(values, set),
  ]
  return (
    <Browse kind="products" noun="item" placeholder="Search this campus" filters={filters} query={query} more={more} categories={shown} chips={chips} sheetKeys={['condition', 'min', 'max']}
      emptyAction={<Button to="/sell">Sell an item</Button>}
      empty={campus ? <EmptyCampus key={uni} uni={uni} campus={campus} /> : undefined}
      heading={
        <div className="flex flex-wrap items-baseline gap-x-4 gap-y-1">
          <h1 className="text-2xl md:text-3xl">{campus?.name ?? (unknown ? 'Unknown campus' : '\u00a0')}</h1>
          <Link to="/campus" className="inline-flex min-h-9 items-center text-sm font-medium text-ink-2 underline underline-offset-4 hover:text-ink">Change university</Link>
        </div>
      }
      renderFilters={({ values: v, set: s }) => (
        <>
          <PriceRange values={v} set={s} />
          <div>
            <h3 className="mb-3">Condition</h3>
            <div className="flex flex-wrap gap-2">
              {CONDITIONS.map((c) => <Chip key={c.value} on={v.condition?.split(',').includes(c.value)} onClick={() => s({ condition: toggleIn(v.condition, c.value) })}>{c.label}</Chip>)}
            </div>
          </div>
        </>
      )} />
  )
}
