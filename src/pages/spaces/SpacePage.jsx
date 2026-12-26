import { useState } from 'react'
import { useParams } from 'react-router-dom'
import { Check, Clock, MapPin, MessageCircle, Users } from 'lucide-react'
import { api } from '../../api/endpoints'
import { Crumb, Gallery, NotLive, Person, Report, Share } from '../../components/Detail'
import MessageButton from '../../components/Message'
import Reviews, { Rating } from '../../components/Reviews'
import ListingCard, { GRID, SaveButton } from '../../components/ListingCard'
import { Accordion, Button, LoadError, Reveal, Sheet } from '../../components/ui'
import { DAYS, iconOf, SPACE_CATEGORIES } from '../../lib/constants'
import { hour, spacePrice } from '../../lib/format'
import { useMeta } from '../../lib/hooks'
import { useSite } from '../../lib/useSite'
import { useMe } from '../../store'
import Booking from './Booking'

const openText = (d) => (d.length === 7 ? 'Every day' : d.join() === '1,2,3,4,5' ? 'Monday to Friday' : d.join() === '1,2,3,4,5,6' ? 'Monday to Saturday' : d.map((x) => DAYS[x]).join(', '))

export default function SpacePage() {
  const { id } = useParams()
  const { data: s, isError, error, refetch } = api.useSpaceQuery(id)
  const { data: near } = api.useSpacesQuery({ category: s?.category, limit: 4 }, { skip: !s })
  const { me } = useMe()
  const { payments } = useSite()
  const [open, setOpen] = useState(false)
  useMeta(s && `${s.title} in ${s.area}, ${s.city}`, s?.description)

  if (isError) return <div className="wrap pt-6"><Crumb to="/spaces">All spaces</Crumb><LoadError error={error} retry={refetch} /></div>
  if (!s) return <div className="wrap grid gap-8 pt-17 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]"><div className="skeleton aspect-[4/3] !rounded-card" /><div className="skeleton h-96 !rounded-card" /></div>
  const mine = me?.id === s.owner
  const canBook = !mine && s.status === 'approved'
  const price = spacePrice(s)
  const similar = near?.items.filter((x) => x.id !== s.id).slice(0, 3) ?? []
  const facts = [[MapPin, `${s.area}, ${s.city}`], [Users, `Up to ${s.capacity} people`], [Clock, `${openText(s.openDays)}, ${hour(s.openHour)} to ${hour(s.closeHour)}`]]
  return (
    <div className="wrap pt-3 md:pt-6">
      <Crumb to="/spaces">All spaces</Crumb>
      <div className="mt-2 grid items-start gap-8 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)] lg:gap-14">
        <div className="min-w-0">
          <NotLive item={s} />
          <Gallery photos={s.photos} video={s.video} title={s.title} icon={iconOf(SPACE_CATEGORIES, s.category)} />
          <div className="mt-8 flex items-start justify-between gap-4">
            <h1 className="text-2xl md:text-3xl">{s.title}</h1>
            <div className="flex shrink-0 gap-2"><Share title={s.title} /><div className="grid size-12 place-items-center rounded-control border border-line"><SaveButton kind="spaces" id={s.id} title={s.title} className="[&>span]:shadow-none" /></div></div>
          </div>
          <Rating value={s.rating} count={s.reviewCount} className="mt-3" />
          <ul className="mt-4 space-y-2">{facts.map(([Icon, text]) => <li key={text} className="flex items-center gap-3"><Icon size={19} className="shrink-0 text-ink-2" aria-hidden />{text}</li>)}</ul>
          <p className="mt-6 max-w-[62ch] whitespace-pre-line">{s.description}</p>
          <h2 className="mb-4 mt-10 text-lg">What's there</h2>
          <ul className="grid gap-x-6 gap-y-2.5 sm:grid-cols-2">{s.amenities.map((a) => <li key={a} className="flex items-center gap-3"><Check size={18} className="text-ok" aria-hidden />{a}</li>)}</ul>
          <div className="mt-10">
            <Accordion items={[
              ...(s.rules.length ? [{ title: 'Rules', body: <ul className="list-disc space-y-1 pl-5">{s.rules.map((r) => <li key={r}>{r}</li>)}</ul> }] : []),
              { title: 'Getting there', body: `It is in ${s.area}, ${s.city}. You get the full address once the owner confirms your booking.` },
              { title: 'Cancelling', body: 'You can cancel from your account until the booking starts. ' + (payments.on ? 'Anything you paid here comes back to your wallet in full.' : 'Agree any refund with the owner before you pay.') },
            ]} />
          </div>
          <div className="mt-8 flex flex-wrap items-center justify-between gap-4"><Person who={s.seller} role="Hosting" />{!mine && <MessageButton look="outline" kind="spaces" listing={s.id} title={s.title} to={s.seller?.name.split(' ')[0]}><MessageCircle size={18} aria-hidden />Message owner</MessageButton>}</div>
          <Reviews space={s} />
          {!mine && <div className="mt-6"><Report item={s} /></div>}
        </div>
        <aside className="rounded-card border border-line p-6 transition-[top] duration-300 max-lg:hidden lg:sticky" style={{ top: 'calc(var(--header-h) + 24px)' }} aria-label="Booking">
          {canBook ? <Booking space={s} /> : <><p className="text-2xl font-bold tabular-nums">{price.amount}<span className="text-base font-normal text-ink-2"> / {price.unit}</span></p>{mine && <><p className="mt-2 text-ink-2">This is your space.</p><div className="mt-5 flex gap-2"><Button to={`/spaces/${s.id}/edit`} look="outline" className="flex-1">Edit</Button><Button to="/account/requests" className="flex-1">Requests</Button></div></>}</>}
        </aside>
      </div>
      {similar.length > 0 && (
        <section className="mt-20"><h2 className="mb-6 text-xl">Similar spaces</h2><div className={GRID.spaces}>{similar.map((x) => <Reveal key={x.id}><ListingCard item={x} /></Reveal>)}</div></section>
      )}
      <div className="sticky bottom-16 z-20 -mx-4 mt-8 flex items-center justify-between border-t border-line bg-white px-4 py-3 md:bottom-0 md:-mx-8 md:px-8 lg:hidden">
        <p className="text-lg font-bold tabular-nums">{price.amount}<span className="text-sm font-normal text-ink-2"> / {price.unit}</span></p>
        {canBook ? <Button onClick={() => setOpen(true)}>Check times</Button> : mine && <Button look="outline" to={`/spaces/${s.id}/edit`}>Edit</Button>}
      </div>
      {canBook && <Sheet open={open} onClose={() => setOpen(false)} title="Book this space">{open && <Booking space={s} onDone={() => setOpen(false)} />}</Sheet>}
    </div>
  )
}
