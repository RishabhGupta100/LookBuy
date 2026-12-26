import { api } from '../../api/endpoints'
import Browse, { toggleIn, useFilters } from '../../components/Browse'
import { PriceRange, priceChip } from '../../components/PriceRange'
import { Button, Chip } from '../../components/ui'
import { useMeta, useMore } from '../../lib/hooks'
import { useCategories, useSite } from '../../lib/useSite'

const MODES = [{ value: '', label: 'Any' }, { value: 'hourly', label: 'By the hour' }, { value: 'daily', label: 'By the day' }]
const SIZES = [['', 'Any'], ['5', '5+'], ['10', '10+'], ['20', '20+'], ['50', '50+']]

export default function SpaceList() {
  const { shown } = useCategories('spaces')
  const { amenities } = useSite()
  const filters = useFilters()
  const { values, set } = filters
  const [limit, more] = useMore(JSON.stringify(values))
  const query = api.useSpacesQuery({ ...values, limit })
  const { data: cities = [] } = api.useSpaceCitiesQuery()
  useMeta('Rent a space by the hour or day', 'Podcast rooms, photo studios, rooftops, gardens, pools and meeting rooms you can book by the hour or day.')

  const chips = [
    ...(values.city ? [{ label: values.city, clear: () => set({ city: '' }) }] : []),
    ...(values.mode ? [{ label: MODES.find((m) => m.value === values.mode)?.label, clear: () => set({ mode: '' }) }] : []),
    ...(values.capacity ? [{ label: `${values.capacity}+ people`, clear: () => set({ capacity: '' }) }] : []),
    ...(values.amenities?.split(',') ?? []).map((a) => ({ label: a, clear: () => set({ amenities: toggleIn(values.amenities, a) }) })),
    ...priceChip(values, set),
  ]
  return (
    <Browse kind="spaces" noun="space" placeholder="Search spaces or areas" filters={filters} query={query} more={more} categories={shown} chips={chips} sheetKeys={['city', 'mode', 'capacity', 'amenities', 'min', 'max']}
      heading={<h1 className="text-2xl md:text-3xl">Spaces by the hour or day</h1>} emptyAction={<Button to="/spaces/new">List a space</Button>}
      renderFilters={({ values: v, set: s }) => {
        const group = (title, options, key) => (
          <div>
            <h3 className="mb-3">{title}</h3>
            <div className="flex flex-wrap gap-2">{options.map(([val, label]) => <Chip key={val} on={(v[key] ?? '') === val} onClick={() => s({ [key]: val })}>{label}</Chip>)}</div>
          </div>
        )
        return (
          <>
            {group('City', [['', 'All'], ...cities.map((c) => [c, c])], 'city')}
            {group('Rent', MODES.map((m) => [m.value, m.label]), 'mode')}
            <PriceRange values={v} set={s} title={v.mode === 'daily' ? 'Price per day' : v.mode === 'hourly' ? 'Price per hour' : 'Starting price'} />
            {group('People', SIZES, 'capacity')}
            <div>
              <h3 className="mb-3">Amenities</h3>
              <div className="flex flex-wrap gap-2">{amenities.map((a) => <Chip key={a} on={v.amenities?.split(',').includes(a)} onClick={() => s({ amenities: toggleIn(v.amenities, a) })}>{a}</Chip>)}</div>
            </div>
          </>
        )
      }} />
  )
}
