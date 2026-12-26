import { useEffect, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { api } from '../../api/endpoints'
import { Gallery } from '../../components/Detail'
import { Button, Chip, Empty, LoadError, Photo, Rows, Sheet, ShowMore, Status, Tabs, Textarea } from '../../components/ui'
import { CONDITIONS, iconOf, labelOf, PRODUCT_CATEGORIES, SPACE_CATEGORIES } from '../../lib/constants'
import { ago, hour, money, plural, spacePrice } from '../../lib/format'
import { useMore } from '../../lib/hooks'
import { useCategories } from '../../lib/useSite'
import { useAct } from '../../lib/useAct'
import { SearchBox } from './parts'

const STATUSES = [['pending', 'Waiting'], ['approved', 'Live'], ['rejected', 'Rejected'], ['reported', 'Reported']]
const REASONS = ['Photos are unclear', 'Price is missing or wrong', 'Not enough detail', 'This item is not allowed', 'Duplicate listing']

function Details({ l }) {
  const space = l.kind === 'spaces'
  const { all: categories } = useCategories(l.kind)
  const facts = space
    ? [['Category', labelOf(categories, l.category)], ['Address', l.address], ['Price', [l.hourlyPrice && `${money(l.hourlyPrice)} / hour`, l.dailyPrice && `${money(l.dailyPrice)} / day`].filter(Boolean).join(', ')], ['Capacity', l.capacity], ['Hours', `${hour(l.openHour)} to ${hour(l.closeHour)}`], ['Amenities', l.amenities.join(', ') || 'None'], ['Rules', l.rules.join('. ') || 'None']]
    : [['Category', labelOf(categories, l.category)], ['University', l.universityName], ['Price', `${money(l.price)}${l.originalPrice ? ` (new: ${money(l.originalPrice)})` : ''}`], ['Condition', labelOf(CONDITIONS, l.condition)], ['Pickup', l.pickup]]
  return (
    <div className="space-y-6">
      <Gallery photos={l.photos} video={l.video} title={l.title} icon={iconOf(space ? SPACE_CATEGORIES : PRODUCT_CATEGORIES, l.category)} />
      {l.reports.length > 0 && <div className="rounded-control bg-bad-soft px-4 py-3 text-sm text-bad"><strong>Reported:</strong> {l.reports.map((r) => r.reason).join(', ')}</div>}
      {l.reason && <p className="rounded-control bg-soft px-4 py-3 text-sm">Rejected: {l.reason}</p>}
      <p className="whitespace-pre-line">{l.description}</p>
      <dl className="grid grid-cols-[auto_1fr] gap-x-6 gap-y-2.5">{[...facts, ['Listed by', l.seller?.name]].map(([k, v]) => <div key={k} className="contents"><dt className="text-ink-2">{k}</dt><dd className="font-medium">{v}</dd></div>)}</dl>
    </div>
  )
}

export default function Review({ kind }) {
  const [params, setParams] = useSearchParams()
  const status = params.get('status') ?? 'pending'
  const [q, setQ] = useState('')
  const [limit, more] = useMore(status + q)
  const { data: page, isError, error, refetch, isFetching } = api.useAdminListingsQuery({ kind, status, q, limit })
  const data = page?.items
  const { data: stats } = api.useAdminStatsQuery()
  const [review, { isLoading }] = api.useReviewListingMutation()
  const [delProduct] = api.useDeleteProductMutation()
  const [delSpace] = api.useDeleteSpaceMutation()
  const [l, setL] = useState(null)
  const [open, setOpen] = useState(false)
  const [step, setStep] = useState('view')
  const [reason, setReason] = useState('')
  const act = useAct()
  const space = kind === 'spaces'
  useEffect(() => { setOpen(false) }, [kind, status])

  const show = (x) => { setL(x); setStep('view'); setReason(''); setOpen(true) }
  const run = async (body, done) => { if (await act(review({ kind, id: l.id, ...body }), done)) setOpen(false) }
  const footer = !l ? null : step === 'reject' ? <>
    <Button look="outline" onClick={() => setStep('view')}>Back</Button>
    <Button className="flex-1" disabled={!reason.trim()} busy={isLoading} onClick={() => run({ status: 'rejected', reason }, 'Rejected. The owner can see your reason.')}>Reject listing</Button>
  </> : step === 'delete' ? <>
    <Button look="outline" className="flex-1" onClick={() => setStep('view')}>Keep it</Button>
    <Button look="danger" className="flex-1" onClick={async () => { if (await act((space ? delSpace : delProduct)(l.id), 'Listing deleted.')) setOpen(false) }}>Delete for good</Button>
  </> : <>
    {l.status !== 'rejected' && <Button look="outline" className="flex-1" onClick={() => setStep('reject')}>{l.status === 'approved' ? 'Take down' : 'Reject'}</Button>}
    {l.status !== 'approved' ? <Button className="flex-1" busy={isLoading} onClick={() => run({ status: 'approved' }, 'Approved. It is live now.')}>Approve</Button>
      : l.reports.length > 0 && <Button className="flex-1" busy={isLoading} onClick={() => run({ clearReports: true }, 'Reports cleared.')}>Keep it live</Button>}
  </>
  return (
    <div className="pt-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <Tabs label="Status" value={status} onChange={(v) => setParams({ status: v }, { replace: true })} items={STATUSES.map(([value, label]) => ({ value, label, count: ['pending', 'reported'].includes(value) ? stats?.[kind][value] : 0 }))} className="max-w-full" />
        <SearchBox label={space ? 'Search spaces or owners' : 'Search items or sellers'} onSearch={setQ} />
      </div>
      {isError ? <LoadError error={error} retry={refetch} /> : !data ? <Rows /> : !data.length ? <Empty title={status === 'pending' && !q ? 'All caught up' : 'Nothing here'}>{status === 'pending' && !q ? `No ${space ? 'spaces' : 'items'} are waiting for approval.` : 'Try another status or search.'}</Empty> : (
        <ul className="mt-2 divide-y divide-line">
          {data.map((x) => (
            <li key={x.id} className="relative -mx-3 flex items-center gap-4 rounded-control px-3 py-4 transition-colors hover:bg-soft">
              <Photo src={x.photos[0]} width={160} icon={iconOf(space ? SPACE_CATEGORIES : PRODUCT_CATEGORIES, x.category)} className="size-16 shrink-0 rounded-control" />
              <div className="min-w-0 flex-1">
                <button type="button" onClick={() => show(x)} className="block w-full truncate text-left font-semibold after:absolute after:inset-0 after:rounded-control">{x.title}</button>
                <p className="truncate text-sm text-ink-2">{x.seller?.name} · {space ? `${x.area}, ${x.city}` : x.universityName} · {ago(x.createdAt)}</p>
              </div>
              <span className="font-semibold tabular-nums max-sm:hidden">{space ? `${spacePrice(x).amount} / ${spacePrice(x).unit}` : money(x.price)}</span>
              {status === 'reported' ? <Status value="rejected" label={plural(x.reports.length, 'report')} /> : <Status value={x.status} />}
            </li>
          ))}
        </ul>
      )}
      {!isError && <ShowMore data={page} busy={isFetching} onClick={more} />}
      <Sheet open={open} onClose={() => setOpen(false)} width={640} title={step === 'reject' ? 'Why reject it?' : step === 'delete' ? 'Delete this listing?' : l?.title ?? ''} footer={footer}>
        {l && (step === 'reject' ? (
          <div className="space-y-5">
            <p className="text-ink-2">The owner sees this reason and can fix the listing.</p>
            <div className="flex flex-wrap gap-2">{REASONS.map((r) => <Chip key={r} on={reason === r} onClick={() => setReason(r)}>{r}</Chip>)}</div>
            <Textarea label="Reason" value={reason} onChange={(e) => setReason(e.target.value)} maxLength={300} />
          </div>
        ) : step === 'delete' ? <p className="text-ink-2">"{l.title}" and its photos will be removed for good. To hide it and let the owner fix it, reject it instead.</p> : <>
          <Details l={l} />
          <div className="mt-6 flex gap-2"><Button size="sm" look="outline" to={space ? `/spaces/${l.id}/edit` : `/sell/${l.id}`}>Edit listing</Button><Button size="sm" look="danger" onClick={() => setStep('delete')}>Delete</Button></div>
        </>)}
      </Sheet>
    </div>
  )
}
