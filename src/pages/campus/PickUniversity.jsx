import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useDispatch, useSelector } from 'react-redux'
import { Check } from 'lucide-react'
import { api } from '../../api/endpoints'
import { NotListed, UniSearchBox, useUniSearch } from '../../components/UniversityField'
import { Button, cx, Empty, LoadError, ShowMore } from '../../components/ui'
import { plural } from '../../lib/format'
import { trackSpotlight, useFlip, useMeta, useMore } from '../../lib/hooks'
import { pickUniversity, useMe } from '../../store'

export default function PickUniversity() {
  const [q, setQ] = useState('')
  const [limit, more] = useMore(q)
  const { data, isError, error, refetch, isFetching } = useUniSearch(q, limit)
  const current = useSelector((s) => s.session.university)
  const { me } = useMe()
  const [saveMe] = api.useUpdateMeMutation()
  const dispatch = useDispatch()
  useMeta('Pick your university', 'Choose your university to see what students there are selling: cycles, books, coolers, furniture and more.')
  const grid = useFlip(data?.items.map((u) => u.id).join())
  const pick = (id) => {
    dispatch(pickUniversity(id))
    if (me && !me.university && me.role === 'user') saveMe({ university: id }) // asked once, then kept with the account
  }
  return (
    <div className="wrap pt-8 md:pt-14">
      <h1 className="text-2xl md:text-3xl">Which university are you at?</h1>
      <p className="mt-2 text-ink-2">Every campus has its own listings, so what you see is close enough to pick up.</p>
      <UniSearchBox value={q} onChange={setQ} className="mt-6 max-w-lg" />
      {data && <p role="status" className="mt-4 text-sm text-ink-2">{plural(data.total, 'university', 'universities')}{!q && ', busiest first'}</p>}
      {isError ? <LoadError error={error} retry={refetch} /> : (
        <ul ref={grid} className={cx('relative mt-4 grid gap-3 transition-opacity sm:grid-cols-2 lg:grid-cols-3', isFetching && data && 'opacity-70')} aria-busy={!data}>
          {!data && [...Array(9)].map((_, i) => <li key={i} className="skeleton h-22 !rounded-card" />)}
          {data?.items.map((u) => (
            <li key={u.id} data-flip={u.id}>
              <Link to={`/campus/${u.id}`} onClick={() => pick(u.id)} onPointerMove={trackSpotlight}
                className="spotlight flex h-full min-h-22 items-center justify-between gap-4 rounded-card border border-line px-5 py-4 transition-colors active:bg-soft">
                <span className="min-w-0">
                  <span className="block font-semibold leading-snug">{u.name}</span>
                  <span className="mt-0.5 block text-sm text-ink-2">{[u.city, u.state].filter(Boolean).join(', ')}{u.listings > 0 && ` · ${plural(u.listings, 'item')}`}</span>
                </span>
                {current === u.id && <Check size={20} aria-label="Your current campus" className="shrink-0" />}
              </Link>
            </li>
          ))}
        </ul>
      )}
      <ShowMore data={data} busy={isFetching} onClick={more} />
      {data && !data.items.length && <Empty title={`Nothing found for "${q}"`} action={<Button look="outline" onClick={() => setQ('')}>Clear search</Button>}><NotListed /></Empty>}
    </div>
  )
}
