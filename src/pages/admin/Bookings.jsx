import { useState } from 'react'
import { api } from '../../api/endpoints'
import { Button, Chip, Empty, LoadError, Rows, ShowMore, Status } from '../../components/ui'
import { bookingWhen, money, plural } from '../../lib/format'
import { useMore } from '../../lib/hooks'
import { useAct } from '../../lib/useAct'

export default function Bookings() {
  const [status, setStatus] = useState('')
  const [limit, more] = useMore(status)
  const { data: page, isError, error, refetch, isFetching } = api.useAdminBookingsQuery({ status, limit })
  const [update] = api.useUpdateBookingMutation()
  const act = useAct()
  if (isError) return <LoadError error={error} retry={refetch} />
  if (!page) return <Rows />
  const list = page.items
  return (
    <div className="pt-6">
      <div className="flex flex-wrap gap-2">{[['', 'All'], ['pending', 'Waiting'], ['confirmed', 'Confirmed'], ['declined', 'Declined'], ['cancelled', 'Cancelled']].map(([v, l]) => <Chip key={v} on={status === v} onClick={() => setStatus(v)}>{l}</Chip>)}</div>
      {!list.length ? <Empty title="No bookings here">Bookings show up as soon as someone requests a space.</Empty> : (
        <ul className="mt-3 divide-y divide-line">
          {list.map((b) => (
            <li key={b.id} className="flex flex-wrap items-center gap-x-4 gap-y-3 py-4">
              <div className="min-w-0 flex-1 basis-60"><p className="font-semibold">{b.space.title}</p><p className="text-sm text-ink-2">{b.guestInfo?.name} · {bookingWhen(b)} · {plural(b.guests, 'person', 'people')}</p></div>
              <span className="font-semibold tabular-nums">{money(b.total)}</span>
              <Status value={b.paid && b.status === 'confirmed' ? 'paid' : b.status} />
              {['pending', 'confirmed'].includes(b.status) && <Button size="sm" look="danger" onClick={() => act(update({ id: b.id, status: 'cancelled' }), 'Booking cancelled.')}>Cancel</Button>}
            </li>
          ))}
        </ul>
      )}
      <ShowMore data={page} busy={isFetching} onClick={more} />
    </div>
  )
}
