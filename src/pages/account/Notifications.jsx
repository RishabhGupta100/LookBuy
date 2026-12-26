import { useEffect } from 'react'
import { Link } from 'react-router-dom'
import { useDispatch } from 'react-redux'
import { api } from '../../api/endpoints'
import { cx, Empty, LoadError, Rows, ShowMore } from '../../components/ui'
import { ago } from '../../lib/format'
import { useMeta, useMore } from '../../lib/hooks'
import { SECTIONS, useSection } from '../../lib/section'
import { setSection } from '../../store'

export default function Notifications() {
  const section = useSection() ?? 'campus'
  const { other } = SECTIONS[section]
  const [limit, more] = useMore(section, 30)
  const { data, isError, error, refetch, isFetching } = api.useNotificationsQuery({ section, limit })
  const { data: counts } = api.useCountsQuery()
  const [read] = api.useReadNotificationsMutation()
  const dispatch = useDispatch()
  useMeta('Notifications')
  // Clears the badge, but the list keeps its dots until the next visit so new ones stay easy to spot.
  useEffect(() => { if (data?.items.some((n) => !n.read)) read(section) }, [data, section, read])
  const waiting = counts?.[other].notifications
  return (
    <div className="mx-auto max-w-2xl px-4 pt-8 md:pt-14">
      <h1 className="text-2xl md:text-3xl">Notifications</h1>
      {waiting > 0 && <button type="button" onClick={() => dispatch(setSection(other))} className="mt-5 flex min-h-11 w-full items-center justify-between gap-3 rounded-control bg-sun-soft px-4 text-left text-sm font-medium">{waiting} new in {SECTIONS[other].name}<span className="underline underline-offset-4">Show</span></button>}
      <div className="mt-4">
        {isError ? <LoadError error={error} retry={refetch} /> : !data ? <Rows /> : !data.items.length ? <Empty title="Nothing new">{section === 'spaces' ? 'Booking requests, replies and reviews will show up here.' : 'Messages about your items will show up here.'}</Empty> : (
          <ul className="divide-y divide-line">
            {data.items.map((n) => (
              <li key={n.id}><Link to={n.link} className="group flex gap-3 py-4"><span aria-hidden className={cx('mt-2 size-2 shrink-0 rounded-full', n.read ? 'bg-transparent' : 'bg-sun-deep')} /><span className="min-w-0"><span className={cx('block break-words group-hover:underline', !n.read && 'font-semibold')}>{n.text}</span><span className="text-sm text-ink-2">{ago(n.at)}</span></span></Link></li>
            ))}
          </ul>
        )}
        <ShowMore data={data} busy={isFetching} onClick={more} />
      </div>
    </div>
  )
}
