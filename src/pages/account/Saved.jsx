import { useSelector } from 'react-redux'
import { api } from '../../api/endpoints'
import ListingCard, { CardSkeletons, GRID } from '../../components/ListingCard'
import { Button, Empty, LoadError } from '../../components/ui'
import { useFlip, useMeta } from '../../lib/hooks'
import { SECTIONS, useSection, useSectionHome } from '../../lib/section'

export default function Saved() {
  useMeta('Saved')
  const saved = useSelector((s) => s.saved)
  const section = useSection() ?? 'campus'
  const home = useSectionHome()
  const { kind } = SECTIONS[section]
  const ids = saved[kind]
  const q = { ids: ids.join(','), limit: Math.min(480, Math.max(1, ids.length)) }
  const products = api.useProductsQuery(q, { skip: kind !== 'products' || !ids.length })
  const spaces = api.useSpacesQuery(q, { skip: kind !== 'spaces' || !ids.length })
  const { data, isError, error, refetch } = kind === 'products' ? products : spaces
  const items = data?.items.filter((x) => ids.includes(x.id)).sort((a, b) => ids.indexOf(a.id) - ids.indexOf(b.id))
  const grid = useFlip(items?.map((i) => i.id).join())
  const gone = items ? ids.length - items.length : 0
  return (
    <div className="wrap pt-8 md:pt-14">
      <h1 className="text-2xl md:text-3xl">Saved</h1>
      <div className="pt-8">
        {!ids.length ? <Empty title="Nothing saved yet" action={<Button look="outline" to={home(section)}>{kind === 'products' ? 'Browse campus' : 'Browse spaces'}</Button>}>Tap the heart on a listing to keep it here.</Empty>
          : isError ? <LoadError error={error} retry={refetch} />
            : <div ref={grid} className={`relative ${GRID[kind]}`}>{items ? items.map((x) => <div key={x.id} data-flip={x.id}><ListingCard item={x} /></div>) : <CardSkeletons space={kind === 'spaces'} n={Math.min(ids.length, 4)} />}</div>}
        {ids.length > 0 && gone > 0 && <p className="mt-8 text-sm text-ink-2">{gone} saved {gone === 1 ? 'listing is' : 'listings are'} no longer available.</p>}
      </div>
    </div>
  )
}
