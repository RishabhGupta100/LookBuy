import { useState } from 'react'
import { useDispatch } from 'react-redux'
import { LocateFixed } from 'lucide-react'
import { api } from '../../api/endpoints'
import Browse, { toggleIn, useFilters } from '../../components/Browse'
import { PriceRange, priceChip } from '../../components/PriceRange'
import { Button, Chip, Input, Sheet } from '../../components/ui'
import { useMeta, useMore } from '../../lib/hooks'
import { useCategories, useSite } from '../../lib/useSite'
import { toast } from '../../store'

const MODES = [{ value: '', label: 'Any' }, { value: 'hourly', label: 'By the hour' }, { value: 'daily', label: 'By the day' }]
const SIZES = [['', 'Any'], ['5', '5+'], ['10', '10+'], ['20', '20+'], ['50', '50+']]

function pickPlace(address, knownCities) {
  const candidates = [address?.city, address?.town, address?.village, address?.suburb, address?.county, address?.state_district]
    .filter(Boolean)
    .map((s) => s.replace(/\s+(district|division)$/i, '').trim())
  const lowerKnown = knownCities.map((c) => [c, c.toLowerCase()])
  for (const cand of candidates) {
    const cl = cand.toLowerCase()
    const match = lowerKnown.find(([, kl]) => cl === kl || cl.includes(kl) || kl.includes(cl))
    if (match) return match[0]
  }
  return candidates[0] ?? ''
}

export default function SpaceList() {
  const { shown } = useCategories('spaces')
  const { amenities } = useSite()
  const filters = useFilters()
  const { values, set } = filters
  const [limit, more] = useMore(JSON.stringify(values))
  const query = api.useSpacesQuery({ ...values, limit })
  const { data: cities = [] } = api.useSpaceCitiesQuery()
  const dispatch = useDispatch()
  const [locating, setLocating] = useState(false)
  const [nearOpen, setNearOpen] = useState(false)
  const [manualNear, setManualNear] = useState('')
  useMeta('Rent a space by the hour or day', 'Podcast rooms, photo studios, rooftops, gardens, pools and meeting rooms you can book by the hour or day.')

  const findNearby = () => {
    if (values.near) {
      set({ near: '' })
      return
    }
    if (!navigator.geolocation) {
      setManualNear(values.near ?? '')
      setNearOpen(true)
      return
    }
    setLocating(true)
    navigator.geolocation.getCurrentPosition(
      async ({ coords }) => {
        try {
          const res = await fetch(`https://nominatim.openstreetmap.org/reverse?format=json&lat=${coords.latitude}&lon=${coords.longitude}&zoom=10`, {
            headers: { Accept: 'application/json' },
            signal: AbortSignal.timeout(8000),
          })
          const data = await res.json()
          const place = pickPlace(data?.address, cities)
          if (place) {
            set({ near: place, city: '' })
            dispatch(toast(`Showing spaces near ${place}.`))
          } else {
            setManualNear('')
            setNearOpen(true)
          }
        } catch {
          dispatch(toast("Couldn't detect your city. Pick one instead.", 'bad'))
          setManualNear('')
          setNearOpen(true)
        } finally {
          setLocating(false)
        }
      },
      () => {
        setLocating(false)
        dispatch(toast('Location access was blocked. Pick your city or area.', 'bad'))
        setManualNear('')
        setNearOpen(true)
      },
      { timeout: 8000, maximumAge: 5 * 60e3 },
    )
  }

  const applyManualNear = (e) => {
    e?.preventDefault()
    const clean = manualNear.trim()
    set({ near: clean, ...(clean && { city: '' }) })
    setNearOpen(false)
  }

  const chips = [
    ...(values.near ? [{ label: `Near ${values.near}`, clear: () => set({ near: '' }) }] : []),
    ...(values.city ? [{ label: values.city, clear: () => set({ city: '' }) }] : []),
    ...(values.mode ? [{ label: MODES.find((m) => m.value === values.mode)?.label, clear: () => set({ mode: '' }) }] : []),
    ...(values.capacity ? [{ label: `${values.capacity}+ people`, clear: () => set({ capacity: '' }) }] : []),
    ...(values.amenities?.split(',') ?? []).map((a) => ({ label: a, clear: () => set({ amenities: toggleIn(values.amenities, a) }) })),
    ...priceChip(values, set),
  ]

  return (
    <>
      <Browse kind="spaces" noun="space" placeholder="Search spaces or areas" filters={filters} query={query} more={more} categories={shown} chips={chips} sheetKeys={['near', 'city', 'mode', 'capacity', 'amenities', 'min', 'max']}
        heading={<h1 className="text-2xl md:text-3xl">Spaces by the hour or day</h1>} emptyAction={<Button to="/spaces/new">List a space</Button>}
        extraActions={
          <Button
            look={values.near ? 'primary' : 'outline'}
            busy={locating}
            onClick={findNearby}
            className="max-md:w-12 max-md:!px-0"
            aria-pressed={!!values.near}
            aria-label={values.near ? `Nearby: ${values.near}. Clear` : 'Find nearby spaces'}
            title={values.near ? `Near ${values.near} (click to clear)` : 'Nearby spaces'}
          >
            <LocateFixed size={18} aria-hidden />
            <span className="max-md:hidden">{values.near ? 'Nearby on' : 'Nearby'}</span>
          </Button>
        }
        renderFilters={({ values: v, set: s }) => {
          const group = (title, options, key) => (
            <div>
              <h3 className="mb-3">{title}</h3>
              <div className="flex flex-wrap gap-2">{options.map(([val, label]) => <Chip key={val} on={(v[key] ?? '') === val} onClick={() => s({ [key]: val })}>{label}</Chip>)}</div>
            </div>
          )
          return (
            <>
              <div>
                <h3 className="mb-3">Location</h3>
                <div className="flex flex-wrap gap-2">
                  <Chip on={!!v.near} onClick={findNearby}>
                    <LocateFixed size={16} aria-hidden />
                    {v.near ? `Near ${v.near}` : 'Use my location'}
                  </Chip>
                  <Chip on={false} onClick={() => { setManualNear(v.near ?? ''); setNearOpen(true) }}>
                    Pick city or area
                  </Chip>
                </div>
              </div>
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

      <Sheet
        open={nearOpen}
        onClose={() => setNearOpen(false)}
        title="Spaces near you"
        footer={
          <>
            <Button look="quiet" onClick={() => { set({ near: '' }); setNearOpen(false) }} disabled={!values.near}>Clear</Button>
            <Button className="flex-1" onClick={applyManualNear}>Show spaces</Button>
          </>
        }
      >
        <form onSubmit={applyManualNear} className="space-y-5">
          <Input label="City or area" value={manualNear} onChange={(e) => setManualNear(e.target.value)} placeholder=" " hint="For example: Delhi, Indiranagar, Gurgaon" />
          {cities.length > 0 && (
            <div>
              <h3 className="mb-3 text-sm font-semibold text-ink-2">Available cities</h3>
              <div className="flex flex-wrap gap-2">
                {cities.map((c) => (
                  <Chip key={c} on={manualNear.trim().toLowerCase() === c.toLowerCase()} onClick={() => { set({ near: c, city: '' }); setNearOpen(false) }}>
                    {c}
                  </Chip>
                ))}
              </div>
            </div>
          )}
        </form>
      </Sheet>
    </>
  )
}
