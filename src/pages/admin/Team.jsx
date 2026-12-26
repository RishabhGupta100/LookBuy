import { useState } from 'react'
import { api } from '../../api/endpoints'
import { Button, Input, LoadError, Rows, Select, Sheet } from '../../components/ui'
import { dateTime, initials } from '../../lib/format'
import { useAct } from '../../lib/useAct'
import { useMe } from '../../store'

const ROLES = [{ value: 'admin', label: 'Admin' }, { value: 'superadmin', label: 'Super admin' }]

export default function Team() {
  const { me } = useMe()
  const { data, isError, error, refetch } = api.useTeamQuery()
  const [add, adding] = api.useAddTeamMutation()
  const [update] = api.useUpdateUserMutation()
  const [f, setF] = useState({ email: '', role: 'admin' })
  const [target, setTarget] = useState(null)
  const [open, setOpen] = useState(false)
  const act = useAct()
  if (isError) return <LoadError error={error} retry={refetch} />
  if (!data) return <Rows />
  return (
    <div className="pt-8">
      <form className="max-w-3xl" onSubmit={async (e) => { e.preventDefault(); if (await act(add(f), 'Added to the team.')) setF({ email: '', role: 'admin' }) }}>
        <h2 className="text-lg">Add someone</h2>
        <p className="mt-1 text-ink-2">They need a verified LookBuy account first. Admins handle users, listings and bookings. Super admins also manage the team and settings.</p>
        <div className="mt-4 grid gap-3 sm:grid-cols-[1fr_11rem_auto]">
          <Input label="Their email" type="email" value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} />
          <Select label="Role" options={ROLES} value={f.role} onChange={(e) => setF({ ...f, role: e.target.value })} />
          <Button type="submit" className="!h-14" busy={adding.isLoading} disabled={!f.email.trim()}>Add</Button>
        </div>
      </form>
      <ul className="mt-8 divide-y divide-line border-t border-line">
        {data.map((u) => (
          <li key={u.id} className="flex flex-wrap items-center gap-x-4 gap-y-3 py-4">
            <span className="grid size-10 shrink-0 place-items-center rounded-full bg-soft text-sm font-semibold" aria-hidden>{initials(u.name)}</span>
            <div className="min-w-0 flex-1 basis-52"><p className="font-semibold">{u.name}{u.id === me.id && <span className="font-normal text-ink-2"> (you)</span>}</p><p className="truncate text-sm text-ink-2">{u.email}</p></div>
            <p className="text-sm text-ink-2">{ROLES.find((r) => r.value === u.role)?.label}, last login {dateTime(u.lastLogin)}</p>
            {u.id !== me.id && <Button size="sm" look="danger" onClick={() => { setTarget(u); setOpen(true) }}>Remove</Button>}
          </li>
        ))}
      </ul>
      <Sheet open={open} onClose={() => setOpen(false)} title={`Remove ${target?.name ?? ''} from the team?`}
        footer={<><Button look="outline" className="flex-1" onClick={() => setOpen(false)}>Keep</Button><Button look="danger" className="flex-1" onClick={async () => { if (await act(update({ id: target.id, role: 'user' }), 'Removed from the team.')) setOpen(false) }}>Remove</Button></>}>
        <p className="text-ink-2">They lose access to the admin panel right away. Their normal account and listings stay.</p>
      </Sheet>
    </div>
  )
}
