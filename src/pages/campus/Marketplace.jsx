import { useEffect } from 'react'
import { Link, useParams } from 'react-router-dom'
import { useDispatch } from 'react-redux'
import { api } from '../../api/endpoints'
import Browse, { toggleIn, useFilters } from '../../components/Browse'
import { PriceRange, priceChip } from '../../components/PriceRange'
import { Button, Chip } from '../../components/ui'
import { CONDITIONS, labelOf } from '../../lib/constants'
import { useMeta, useMore } from '../../lib/hooks'
import { useCategories } from '../../lib/useSite'
import { pickUniversity } from '../../store'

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
