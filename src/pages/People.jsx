import { useParams } from 'react-router-dom'
import { api } from '../api/endpoints'
import ListingCard, { GRID } from '../components/ListingCard'
import { Rating } from '../components/Reviews'
import { Button, Empty, LoadError, Reveal, Rows } from '../components/ui'
import { initials, shortDate } from '../lib/format'
import { useMeta } from '../lib/hooks'
import { SECTIONS, useSection, useSectionHome } from '../lib/section'

export default function People() {
  const { id } = useParams()
  const { data: p, isError, error, refetch } = api.usePersonQuery(id)
  const section = useSection() ?? 'campus'
  const home = useSectionHome()
  useMeta(p && `${p.name} on LookBuy`)
  if (isError) return error?.status === 404 ? <div className="wrap pt-10"><Empty title="Profile not found" action={<Button to={home(section)}>Keep browsing</Button>}>{error.data?.message}</Empty></div> : <LoadError error={error} retry={refetch} />
  if (!p) return <div className="wrap pt-14"><Rows /></div>
  const items = p[SECTIONS[section].kind]
  return (
    <div className="wrap pt-8 md:pt-14">
      <div className="flex items-center gap-4">
        <span aria-hidden className="grid size-16 shrink-0 place-items-center rounded-full bg-sun text-lg font-bold">{initials(p.name)}</span>
        <div className="min-w-0"><h1 className="text-2xl md:text-3xl">{p.name}</h1><p className="mt-1 flex flex-wrap gap-x-4 text-ink-2">{section === 'campus' && p.universityName && <span>{p.universityName}</span>}<span>Joined {shortDate(p.createdAt)}</span>{section === 'spaces' && <Rating value={p.rating ?? 0} count={p.reviewCount} />}</p></div>
      </div>
      {items.length ? <div className={`mt-10 ${GRID[SECTIONS[section].kind]}`}>{items.map((x) => <Reveal key={x.id}><ListingCard item={x} /></Reveal>)}</div>
        : <Empty title={section === 'spaces' ? 'No spaces listed right now' : 'Nothing for sale right now'}>Their earlier listings may be sold or taken down.</Empty>}
    </div>
  )
}
