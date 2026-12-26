import { useState } from 'react'
import { useParams } from 'react-router-dom'
import { Mail, MapPin, MessageCircle, Phone } from 'lucide-react'
import { api } from '../../api/endpoints'
import { Crumb, Gallery, NotLive, Person, Report, Share, useGate } from '../../components/Detail'
import ListingCard, { GRID, SaveButton } from '../../components/ListingCard'
import MessageButton from '../../components/Message'
import PayButton from '../../components/Pay'
import { Button, LoadError, Reveal, Rows, Sheet, Status } from '../../components/ui'
import { ago, money } from '../../lib/format'
import { CONDITIONS, iconOf, labelOf, PRODUCT_CATEGORIES } from '../../lib/constants'
import { useMeta } from '../../lib/hooks'
import { useCategories, useSite } from '../../lib/useSite'
import { useMe } from '../../store'

const SAFE = "Meet somewhere public on campus and check the item before you pay. Don't send money in advance outside LookBuy."

function Contact({ item, open, onClose }) {
  const { data, isError, error, refetch } = api.useProductContactQuery(item.id, { skip: !open })
  const text = encodeURIComponent(`Hi, is "${item.title}" on LookBuy still available?`)
  const row = 'flex min-h-14 items-center gap-4 rounded-control border border-line px-4 font-medium transition-colors hover:border-ink'
  return (
    <Sheet open={open} onClose={onClose} title={`Contact ${item.seller?.name.split(' ')[0]}`}>
      {isError ? <LoadError error={error} retry={refetch} /> : !data ? <Rows n={2} /> : (
        <div className="space-y-3">
          <a className={row} href={`tel:${data.phone.replace(/\s/g, '')}`}><Phone size={20} aria-hidden />{data.phone}</a>
          <a className={row} href={`mailto:${data.email}?subject=${encodeURIComponent(item.title)}&body=${text}`}><Mail size={20} aria-hidden /><span className="min-w-0 truncate">{data.email}</span></a>
          <p className="pt-2 text-sm text-ink-2">{SAFE}</p>
        </div>
      )}
    </Sheet>
  )
}

export default function ProductPage() {
  const { uni, id } = useParams()
  const { data: p, isError, error, refetch } = api.useProductQuery(id)
  const { data: near } = api.useProductsQuery({ university: uni, category: p?.category, limit: 5 }, { skip: !p })
  const { all: categories } = useCategories('products')
  const { me } = useMe()
  const { payments } = useSite()
  const [open, setOpen] = useState(false)
  const gate = useGate()
  useMeta(p && `${p.title}, ${money(p.price)}`, p?.description)

  if (isError) return <div className="wrap pt-6"><Crumb to={`/campus/${uni}`}>Back to campus</Crumb><LoadError error={error} retry={refetch} /></div>
  if (!p) return <div className="wrap grid gap-8 pt-17 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]"><div className="skeleton aspect-[4/3] !rounded-card" /><div><div className="skeleton h-10 w-3/4" /><div className="skeleton mt-4 h-12 w-1/3" /></div></div>
  const mine = me?.id === p.owner
  const canPay = payments.on && !mine && !p.sold && p.status === 'approved'
  const similar = near?.items.filter((x) => x.id !== p.id).slice(0, 4) ?? []
  const facts = [['Condition', labelOf(CONDITIONS, p.condition)], ['Category', labelOf(categories, p.category)], ['Listed', ago(p.createdAt)]]
  return (
    <div className="wrap pt-3 md:pt-6">
      <Crumb to={`/campus/${uni}`}>{p.universityName}</Crumb>
      <div className="mt-2 grid items-start gap-8 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)] lg:gap-14">
        <div className="min-w-0"><NotLive item={p} /><Gallery photos={p.photos} video={p.video} title={p.title} icon={iconOf(PRODUCT_CATEGORIES, p.category)} /></div>
        <div className="transition-[top] duration-300 lg:sticky" style={{ top: 'calc(var(--header-h) + 24px)' }}>
          <h1 className="text-xl md:text-2xl">{p.title}</h1>
          <p className="mt-3 flex flex-wrap items-baseline gap-x-3">
            <span className="text-3xl font-bold tabular-nums">{money(p.price)}</span>
            {p.originalPrice > p.price && <span className="text-ink-2">New: {money(p.originalPrice)}</span>}
            {p.sold && <Status value="sold" />}
          </p>
          <p className="mt-1 text-sm text-ink-2">{p.negotiable ? 'Open to offers' : 'Fixed price'}</p>
          {canPay && <PayButton className="mt-6 w-full" purpose="product" id={p.id} title={p.title} amount={p.price}>Buy now</PayButton>}
          <div className={canPay ? 'mt-2 flex gap-2' : 'mt-6 flex gap-2'}>
            {mine ? <Button look="outline" className="flex-1" to={`/sell/${p.id}`}>Edit listing</Button> : <MessageButton look={canPay ? 'outline' : 'primary'} className="flex-1" kind="products" listing={p.id} title={p.title} to={p.seller?.name.split(' ')[0]}><MessageCircle size={18} aria-hidden />Message seller</MessageButton>}
            <Share title={p.title} />
            <div className="grid size-12 place-items-center rounded-control border border-line"><SaveButton kind="products" id={p.id} title={p.title} className="[&>span]:shadow-none" /></div>
          </div>
          {!mine && <button type="button" onClick={gate(() => setOpen(true))} className="mt-2 inline-flex min-h-11 items-center gap-2 text-sm font-medium underline underline-offset-4"><Phone size={16} aria-hidden />Show phone and email</button>}
          <dl className="mt-6 grid grid-cols-3 gap-4">{facts.map(([k, v]) => <div key={k}><dt className="text-sm text-ink-2">{k}</dt><dd className="font-medium leading-snug">{v}</dd></div>)}</dl>
          <p className="mt-8 whitespace-pre-line">{p.description}</p>
          <p className="mt-4 flex items-center gap-2"><MapPin size={18} className="shrink-0 text-ink-2" aria-hidden />Pick up: {p.pickup}</p>
          <div className="mt-8 flex flex-wrap items-center justify-between gap-4 border-t border-line pt-6"><Person who={p.seller} role="Selling" />{!mine && <Report item={p} />}</div>
        </div>
      </div>
      {similar.length > 0 && (
        <section className="mt-20">
          <h2 className="mb-6 text-xl">More in {labelOf(categories, p.category).toLowerCase()}</h2>
          <div className={GRID.products}>{similar.map((s) => <Reveal key={s.id}><ListingCard item={s} /></Reveal>)}</div>
        </section>
      )}
      {!mine && <Contact item={p} open={open} onClose={() => setOpen(false)} />}
    </div>
  )
}
