import { useState } from 'react'
import { api } from '../../api/endpoints'
import { Button, Empty, Input, LoadError, Rows, Sheet, ShowMore, Status } from '../../components/ui'
import { plural } from '../../lib/format'
import { useMore } from '../../lib/hooks'
import { useAct } from '../../lib/useAct'
import { SearchBox } from './parts'

const BLANK = { name: '', city: '', state: '' }
export default function Universities() {
  const [q, setQ] = useState('')
  const [limit, more] = useMore(q)
  const { data, isError, error, refetch, isFetching } = api.useAdminUniversitiesQuery({ q, limit })
  const [save, { isLoading }] = api.useSaveUniversityMutation()
  const [remove, del] = api.useDeleteUniversityMutation()
  const [open, setOpen] = useState(false)
  const [f, setF] = useState(BLANK)
  const [tried, setTried] = useState(false)
  const act = useAct()
  const edit = (u) => { setF(u ?? BLANK); setTried(false); setOpen(true) }
  const submit = async () => {
    setTried(true)
    if (!f.name.trim() || !f.city.trim()) return
    if (await act(save({ id: f.id, name: f.name, city: f.city, state: f.state ?? '' }), f.id ? 'University updated.' : 'University added.')) setOpen(false)
  }
  if (isError) return <LoadError error={error} retry={refetch} />
  const empty = f.id && !f.users && !f.listings
  return (
    <div className="pt-6">
      <div className="flex flex-wrap items-center gap-3"><SearchBox label="Name, short name or city" onSearch={setQ} /><p className="text-sm text-ink-2">{data && plural(data.total, 'university', 'universities')}</p><Button size="sm" className="ml-auto" onClick={() => edit(null)}>Add university</Button></div>
      {!data ? <Rows /> : !data.items.length && <Empty title="No university matches">Check the spelling, or add it.</Empty>}
      <ul className="mt-3 divide-y divide-line">
        {data?.items.map((u) => (
          <li key={u.id} className="flex flex-wrap items-center gap-x-4 gap-y-3 py-4">
            <div className="min-w-0 flex-1 basis-56"><p className="font-semibold">{u.name}</p><p className="text-sm text-ink-2">{[u.city, u.state].filter(Boolean).join(', ')} · {plural(u.users, 'user')} · {plural(u.listings, 'live item')}</p></div>
            <Status value={u.active ? 'active' : 'inactive'} />
            <div className="flex gap-2"><Button size="sm" look="outline" onClick={() => act(save({ id: u.id, active: !u.active }), u.active ? `${u.name} is hidden from students.` : `${u.name} is open again.`)}>{u.active ? 'Deactivate' : 'Activate'}</Button><Button size="sm" look="outline" onClick={() => edit(u)}>Edit</Button></div>
          </li>
        ))}
      </ul>
      <ShowMore data={data} busy={isFetching} onClick={more} />
      <Sheet open={open} onClose={() => setOpen(false)} title={f.id ? 'Edit university' : 'Add a university'}
        footer={<>{empty && <Button look="danger" busy={del.isLoading} onClick={async () => { if (await act(remove(f.id), 'University removed.')) setOpen(false) }}>Remove</Button>}<Button className="flex-1" busy={isLoading} onClick={submit}>{f.id ? 'Save changes' : 'Add university'}</Button></>}>
        <form className="space-y-4 pt-1" onSubmit={(e) => { e.preventDefault(); submit() }}>
          <Input label="Name" value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} error={tried && !f.name.trim() ? 'Enter the name.' : ''} />
          <Input label="City" value={f.city} onChange={(e) => setF({ ...f, city: e.target.value })} error={tried && !f.city.trim() ? 'Enter the city.' : ''} />
          <Input label="State" value={f.state ?? ''} onChange={(e) => setF({ ...f, state: e.target.value })} />
          <button type="submit" className="sr-only" tabIndex={-1}>Save</button>
        </form>
      </Sheet>
    </div>
  )
}
