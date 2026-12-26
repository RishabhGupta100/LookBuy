import { useState } from 'react'
import { Link } from 'react-router-dom'
import { api } from '../../api/endpoints'
import { listingPath } from '../../components/ListingCard'
import UniversityField from '../../components/UniversityField'
import { Button, Chip, Empty, LoadError, Rows, Select, Sheet, ShowMore, Status } from '../../components/ui'
import { dateTime, initials, plural, shortDate } from '../../lib/format'
import { useMe } from '../../store'
import { useMore } from '../../lib/hooks'
import { useAct } from '../../lib/useAct'
import { SearchBox } from './parts'

const ROLES = { user: 'User', admin: 'Admin', superadmin: 'Super admin' }

function UserSheet({ id, open, onClose }) {
  const { me } = useMe()
  const { data: u, isError, error, refetch } = api.useAdminUserQuery(id, { skip: !id })
  const [update, { isLoading }] = api.useUpdateUserMutation()
  const act = useAct()
  const boss = me.role === 'superadmin'
  const self = me.id === id
  const locked = self || (!boss && u?.role !== 'user')
  const set = (status, done) => act(update({ id, status }), done)
  const listings = u ? [...u.products, ...u.spaces] : []
  return (
    <Sheet open={open} onClose={onClose} title={u?.name ?? 'User'} width={560}
      footer={u && !locked && (u.status === 'active' ? <><Button look="outline" className="flex-1" disabled={isLoading} onClick={() => set('suspended', 'Account suspended.')}>Suspend</Button><Button look="danger" className="flex-1" disabled={isLoading} onClick={() => set('blocked', 'Account blocked.')}>Block</Button></>
        : <Button className="flex-1" busy={isLoading} onClick={() => set('active', 'Account is active again.')}>{u.status === 'blocked' ? 'Unblock' : 'Lift suspension'}</Button>)}>
      {isError ? <LoadError error={error} retry={refetch} /> : !u ? <Rows n={3} /> : (
        <div className="space-y-7">
          <Status value={u.status} />
          <dl className="grid grid-cols-[auto_1fr] gap-x-6 gap-y-2.5">
            {[['Email', u.email], ['Phone', u.phone], ['University', u.universityName ?? 'Not a student'], ['Joined', shortDate(u.createdAt)], ['Last login', dateTime(u.lastLogin)], ['Bookings made', u.bookings]].map(([k, v]) => <div key={k} className="contents"><dt className="text-ink-2">{k}</dt><dd className="min-w-0 break-words font-medium">{v}</dd></div>)}
          </dl>
          {boss && !self && <Select label="Role" value={u.role} options={Object.entries(ROLES).map(([value, label]) => ({ value, label }))} onChange={(e) => act(update({ id, role: e.target.value }), `Role changed to ${ROLES[e.target.value].toLowerCase()}.`)} />}
          <div>
            <h3 className="mb-1">{plural(listings.length, 'listing')}</h3>
            <ul className="divide-y divide-line">{listings.slice(0, 8).map((l) => <li key={l.id} className="flex items-center justify-between gap-4 py-2.5"><Link to={listingPath(l)} className="min-w-0 truncate hover:underline">{l.title}</Link><Status value={l.sold ? 'sold' : l.status} /></li>)}</ul>
            {listings.length > 8 && <p className="pt-2 text-sm text-ink-2">And {listings.length - 8} more.</p>}
          </div>
        </div>
      )}
    </Sheet>
  )
}

export default function Users() {
  const [q, setQ] = useState('')
  const [status, setStatus] = useState('')
  const [university, setUniversity] = useState('')
  const [limit, more] = useMore(q + status + university)
  const { data: page, isError, error, refetch, isFetching } = api.useAdminUsersQuery({ q, status, university, limit })
  const data = page?.items
  const [id, setId] = useState(null)
  const [open, setOpen] = useState(false)
  const cols = 'md:grid md:grid-cols-[minmax(0,2fr)_minmax(0,1.4fr)_7rem_8.5rem_6.5rem] md:items-center md:gap-4'
  return (
    <div className="pt-6">
      <div className="flex flex-wrap items-center gap-3">
        <SearchBox label="Name, email or phone" onSearch={setQ} />
        <UniversityField compact none="All universities" value={university} onChange={(u) => setUniversity(u?.id ?? '')} />
        <div className="flex flex-wrap gap-2 md:ml-auto">{[['', 'All'], ['active', 'Active'], ['suspended', 'Suspended'], ['blocked', 'Blocked']].map(([v, l]) => <Chip key={v} on={status === v} onClick={() => setStatus(v)}>{l}</Chip>)}</div>
      </div>
      {isError ? <LoadError error={error} retry={refetch} /> : !data ? <Rows /> : !data.length ? <Empty title="No users match">Try a different name or clear the filters.</Empty> : (
        <>
          <div className={`${cols} mt-6 border-b border-line pb-2 text-sm text-ink-2 max-md:hidden`} aria-hidden><span>User</span><span>University</span><span>Joined</span><span>Last login</span><span>Status</span></div>
          <ul className="divide-y divide-line max-md:mt-3">
            {data.map((u) => (
              <li key={u.id} className={`${cols} relative -mx-3 rounded-control px-3 py-3.5 transition-colors hover:bg-soft max-md:flex max-md:items-center max-md:gap-3`}>
                <div className="flex min-w-0 flex-1 items-center gap-3">
                  <span className="grid size-10 shrink-0 place-items-center rounded-full bg-soft text-sm font-semibold" aria-hidden>{initials(u.name)}</span>
                  <span className="min-w-0"><button type="button" onClick={() => { setId(u.id); setOpen(true) }} className="block max-w-full truncate text-left font-semibold after:absolute after:inset-0 after:rounded-control">{u.name}{u.role !== 'user' && <span className="font-normal text-ink-2"> ({ROLES[u.role].toLowerCase()})</span>}</button><span className="block truncate text-sm text-ink-2">{u.email}</span></span>
                </div>
                <span className="truncate text-sm max-md:hidden">{u.universityName ?? 'Not a student'}</span>
                <span className="text-sm max-md:hidden">{shortDate(u.createdAt)}</span>
                <span className="text-sm max-md:hidden">{dateTime(u.lastLogin)}</span>
                <span><Status value={u.status} /></span>
              </li>
            ))}
          </ul>
          <ShowMore data={page} busy={isFetching} onClick={more} />
        </>
      )}
      <UserSheet id={id} open={open} onClose={() => setOpen(false)} />
    </div>
  )
}
