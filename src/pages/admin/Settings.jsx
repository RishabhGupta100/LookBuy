import { useState } from 'react'
import { Eye, EyeOff, Plus, X } from 'lucide-react'
import { api } from '../../api/endpoints'
import { Button, CheckRow, cx, IconButton, Input, LoadError, Rows, Status } from '../../components/ui'
import { useAct } from '../../lib/useAct'
import { Services } from './Services'

const same = (a, b) => JSON.stringify(a) === JSON.stringify(b)

function Block({ title, note, children, onSave, dirty, busy }) {
  const Tag = onSave ? 'form' : 'div'
  return (
    <section className="grid grid-cols-[minmax(0,1fr)] gap-x-12 gap-y-5 border-t border-line py-10 first:border-0 lg:grid-cols-[18rem_minmax(0,1fr)]">
      <div><h2 className="text-lg">{title}</h2><p className="mt-1 text-ink-2">{note}</p></div>
      <Tag className="max-w-2xl space-y-4" noValidate={onSave ? true : undefined} onSubmit={onSave && ((e) => { e.preventDefault(); if (dirty) onSave() })}>
        {children}
        {onSave && <Button type="submit" size="sm" disabled={!dirty} busy={busy}>Save</Button>}
      </Tag>
    </section>
  )
}

/** Holds unsaved edits for one part of the settings and saves only that part. */
function usePart(data, key) {
  const [draft, setDraft] = useState(null)
  const [save, { isLoading }] = api.useSaveSettingsMutation()
  const act = useAct()
  const value = draft ?? data[key]
  return { value, set: setDraft, dirty: draft !== null && !same(draft, data[key]), busy: isLoading, save: async () => { if (await act(save({ [key]: value }), 'Settings saved.')) setDraft(null) } }
}

function AddRow({ label, onAdd }) {
  const [v, setV] = useState('')
  const add = () => { if (v.trim()) { onAdd(v.trim()); setV('') } }
  return (
    <div className="flex gap-2">
      <Input className="flex-1" label={label} value={v} maxLength={40} onChange={(e) => setV(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); add() } }} />
      <Button look="outline" className="!h-14" onClick={add} disabled={!v.trim()}><Plus size={18} aria-hidden />Add</Button>
    </div>
  )
}

function Categories({ data, part, title, note }) {
  const p = usePart(data, part)
  const change = (i, c) => p.set(p.value.map((x, k) => (k === i ? { ...x, ...c } : x)))
  return (
    <Block title={title} note={note} onSave={p.save} dirty={p.dirty} busy={p.busy}>
      <ul className="space-y-1.5">
        {p.value.map((c, i) => (
          <li key={c.value ?? `new-${i}`} className="flex items-center gap-1">
            <input aria-label={`Name of category ${i + 1}`} value={c.label} maxLength={40} onChange={(e) => change(i, { label: e.target.value })}
              className={cx('h-11 min-w-0 flex-1 rounded-control border border-line px-3.5 transition-colors hover:border-ink-3 focus:border-ink focus:shadow-[0_0_0_1px_var(--color-ink)] focus:outline-none', !c.active && 'bg-soft text-ink-2')} />
            {!c.active && <span className="px-2 text-sm text-ink-2">Hidden</span>}
            <IconButton label={c.active ? `Hide ${c.label}` : `Show ${c.label}`} onClick={() => change(i, { active: !c.active })}>{c.active ? <Eye size={19} /> : <EyeOff size={19} />}</IconButton>
            <IconButton label={`Remove ${c.label}`} onClick={() => p.set(p.value.filter((_, k) => k !== i))}><X size={19} /></IconButton>
          </li>
        ))}
      </ul>
      <AddRow label="New category" onAdd={(label) => p.set([...p.value, { label, active: true }])} />
    </Block>
  )
}

function Form({ data }) {
  const notice = usePart(data, 'announcement')
  const support = usePart(data, 'support')
  const amenities = usePart(data, 'amenities')
  const [save] = api.useSaveSettingsMutation()
  const act = useAct()
  return (
    <div>
      <Block title="Services" note="Keys are encrypted when saved and never shown again. Only super admins see this."><Services /></Block>
      <Block title="Site notice" note="One line at the top of every page. Good for downtime or news." onSave={notice.save} dirty={notice.dirty} busy={notice.busy}>
        <Input label="Notice" value={notice.value.text} maxLength={160} onChange={(e) => notice.set({ ...notice.value, text: e.target.value })} />
        <CheckRow checked={notice.value.on} onChange={(on) => notice.set({ ...notice.value, on })}>Show it on the site</CheckRow>
      </Block>
      <Block title="Support contact" note="Shown at the bottom of every page. Leave empty to hide." onSave={support.save} dirty={support.dirty} busy={support.busy}>
        <div className="grid gap-4 sm:grid-cols-2">
          <Input label="Support email" type="email" value={support.value.email} onChange={(e) => support.set({ ...support.value, email: e.target.value })} />
          <Input label="Support phone" type="tel" maxLength={20} value={support.value.phone} onChange={(e) => support.set({ ...support.value, phone: e.target.value })} />
        </div>
      </Block>
      <Block title="Check listings first" note="Off: new listings go live at once. Three reports hide one until an admin has looked.">
        <div>{[['products', 'Items'], ['spaces', 'Spaces']].map(([k, label]) => <CheckRow key={k} checked={data.approval[k]} onChange={(on) => act(save({ approval: { ...data.approval, [k]: on } }), on ? `${label} now wait for an admin.` : `${label} now go live at once.`)}>{label} need approval before they go live</CheckRow>)}</div>
      </Block>
      <Block title="Sign-ups" note="Pausing stops new accounts. Existing users can still log in.">
        <div className="flex items-center gap-4">
          <Status value={data.signupsOpen ? 'active' : 'suspended'} label={data.signupsOpen ? 'Open' : 'Paused'} />
          <Button size="sm" look="outline" onClick={() => act(save({ signupsOpen: !data.signupsOpen }), data.signupsOpen ? 'Sign-ups paused.' : 'Sign-ups are open.')}>{data.signupsOpen ? 'Pause sign-ups' : 'Open sign-ups'}</Button>
        </div>
      </Block>
      <Categories data={data} part="productCategories" title="Item categories" note="Hide a category to stop new listings in it. One that still has listings can't be removed." />
      <Categories data={data} part="spaceCategories" title="Space categories" note="Works the same way, for Spaces." />
      <Block title="Amenities" note="What owners can tick when they list a space." onSave={amenities.save} dirty={amenities.dirty} busy={amenities.busy}>
        <div className="flex flex-wrap gap-2">
          {amenities.value.map((a) => (
            <button key={a} type="button" aria-label={`Remove ${a}`} onClick={() => amenities.set(amenities.value.filter((x) => x !== a))} className="inline-flex h-11 items-center gap-2 rounded-full bg-soft pl-4 pr-3 text-sm transition-colors hover:bg-line">{a}<X size={16} aria-hidden /></button>
          ))}
        </div>
        <AddRow label="New amenity" onAdd={(a) => amenities.set([...new Set([...amenities.value, a])])} />
      </Block>
    </div>
  )
}

export default function Settings() {
  const { data, isError, error, refetch } = api.useAdminSettingsQuery()
  if (isError) return <LoadError error={error} retry={refetch} />
  return data ? <Form data={data} /> : <Rows />
}
