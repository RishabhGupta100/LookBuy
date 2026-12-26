import { useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowRight } from 'lucide-react'
import { api } from '../../api/endpoints'
import { LoadError, Rows } from '../../components/ui'
import { ago, dayDate } from '../../lib/format'
import { trackSpotlight } from '../../lib/hooks'

function Signups({ data }) {
  const [at, setAt] = useState(null)
  const max = Math.max(2, ...data.map((d) => d.count))
  const top = max % 2 ? max + 1 : max
  const total = data.reduce((n, d) => n + d.count, 0)
  const shown = at == null ? null : data[at]
  return (
    <figure>
      <figcaption className="flex items-baseline justify-between gap-4">
        <h2 className="text-lg">New users, last 14 days</h2>
        <p className="whitespace-nowrap text-sm text-ink-2 tabular-nums" aria-live="polite">{shown ? `${dayDate(shown.date)}: ${shown.count}` : `${total} total`}</p>
      </figcaption>
      <div className="mt-6 flex gap-3" aria-hidden onPointerLeave={() => setAt(null)}>
        <div className="flex h-40 w-4 flex-col justify-between text-right text-xs leading-none text-ink-2 tabular-nums"><span>{top}</span><span>{top / 2}</span><span>0</span></div>
        <div className="relative flex h-40 flex-1 border-b border-ink-3">
          <span className="absolute inset-x-0 top-0 border-t border-line" /><span className="absolute inset-x-0 top-1/2 border-t border-line" />
          {data.map((d, i) => (
            <div key={d.date} onPointerEnter={() => setAt(i)} className="relative flex h-full flex-1 items-end justify-center px-px">
              <span className="w-full max-w-6 rounded-t transition-colors" style={{ height: `${(d.count / top) * 100}%`, background: at === i ? 'var(--color-sun-deep)' : 'var(--color-ink)' }} />
            </div>
          ))}
        </div>
      </div>
      <div className="mt-2 flex justify-between pl-7 text-xs text-ink-2" aria-hidden><span>{dayDate(data[0].date)}</span><span>Today</span></div>
      <table className="sr-only"><caption>New users per day</caption><tbody>{data.map((d) => <tr key={d.date}><th scope="row">{dayDate(d.date)}</th><td>{d.count}</td></tr>)}</tbody></table>
    </figure>
  )
}

export default function Overview() {
  const { data: s, isError, error, refetch } = api.useAdminStatsQuery()
  if (isError) return <LoadError error={error} retry={refetch} />
  if (!s) return <Rows />
  const queues = [
    ['Items to approve', s.products.pending, '/admin/products?status=pending'],
    ['Spaces to approve', s.spaces.pending, '/admin/spaces?status=pending'],
    ['Reported listings', s.products.reported + s.spaces.reported, s.products.reported ? '/admin/products?status=reported' : '/admin/spaces?status=reported'],
    ['Reported chats', s.chats.reported, '/admin/reports'],
  ]
  const n = (v) => v.toLocaleString('en-IN')
  const facts = [
    ['Users', n(s.users), `${n(s.activeUsers)} active`, '/admin/users'],
    ['Universities', n(s.universities), 'active', '/admin/universities'],
    ['Items', n(s.products.total), `${n(s.products.approved)} live, ${n(s.products.rejected)} rejected`, '/admin/products?status=approved'],
    ['Spaces', n(s.spaces.total), `${n(s.spaces.approved)} live, ${n(s.spaces.rejected)} rejected`, '/admin/spaces?status=approved'],
    ['Bookings', n(s.bookings.total), `${n(s.bookings.confirmed)} confirmed`, '/admin/bookings'],
  ]
  return (
    <div className="space-y-12 pt-8">
      <section aria-label="Needs attention" className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {queues.map(([label, count, to]) => (
          <Link key={label} to={to} onPointerMove={trackSpotlight} style={{ '--spot': 'var(--color-ink)' }} className={`spotlight group flex items-end justify-between rounded-card p-5 ${count ? 'bg-sun' : 'bg-soft'}`}>
            <span><span className="block text-3xl font-bold tabular-nums">{count}</span><span className="mt-1 block font-medium">{label}</span></span>
            <ArrowRight size={20} className="transition-transform duration-300 ease-glide group-hover:translate-x-1" aria-hidden />
          </Link>
        ))}
      </section>
      <section aria-label="Totals">
        <ul className="grid grid-cols-2 gap-x-6 gap-y-8 sm:grid-cols-3 lg:grid-cols-5">
          {facts.map(([label, value, note, to]) => (
            <li key={label}><Link to={to} className="group block"><span className="block text-sm text-ink-2 group-hover:underline">{label}</span><span className="block text-2xl font-bold tabular-nums">{value}</span><span className="block text-sm text-ink-2">{note}</span></Link></li>
          ))}
        </ul>
      </section>
      <div className="grid gap-12 lg:grid-cols-[1.4fr_1fr] lg:gap-16">
        <Signups data={s.signups} />
        <section>
          <h2 className="mb-3 text-lg">Latest activity</h2>
          <ul>{s.activity.map((a) => <li key={a.type + a.id} className="flex justify-between gap-6 py-2 text-sm"><span className="min-w-0 truncate">{a.text}</span><span className="shrink-0 text-ink-2">{ago(a.at)}</span></li>)}</ul>
        </section>
      </div>
    </div>
  )
}
