import { useEffect, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { useDispatch } from 'react-redux'
import { api } from '../../api/endpoints'
import { errorText } from '../../api/client'
import FormPage, { focusFirstError, Section } from '../../components/FormPage'
import Uploader from '../../components/Uploader'
import { Chip, Input, LoadError, Rows, Select, Textarea } from '../../components/ui'
import { DAYS } from '../../lib/constants'
import { hour } from '../../lib/format'
import { useCategories, useSite } from '../../lib/useSite'
import { toast, useMe } from '../../store'

const BLANK = { photos: [], video: null, title: '', category: '', description: '', city: '', area: '', address: '', hourlyPrice: '', dailyPrice: '', capacity: '', amenities: [], rules: '', openDays: [0, 1, 2, 3, 4, 5, 6], openHour: 9, closeHour: 21 }
const HOURS = [...Array(25)].map((_, h) => ({ value: h, label: h === 24 ? 'Midnight' : hour(h) }))
const flip = (list, v) => (list.includes(v) ? list.filter((x) => x !== v) : [...list, v])

export default function SpaceForm() {
  const { id } = useParams()
  const nav = useNavigate()
  const dispatch = useDispatch()
  const { all, shown } = useCategories('spaces')
  const { amenities, approval } = useSite()
  const { me } = useMe()
  const { data: old, isError, error, refetch } = api.useSpaceQuery(id, { skip: !id })
  // Keeps a now-hidden category selectable while editing a space that already has it.
  const categories = all.filter((c) => shown.includes(c) || c.value === old?.category)
  const [create, a] = api.useCreateSpaceMutation()
  const [update, b] = api.useUpdateSpaceMutation()
  const [f, setF] = useState(BLANK)
  const [tried, setTried] = useState(false)
  const [problem, setProblem] = useState('')
  useEffect(() => { if (old) setF({ ...Object.fromEntries(Object.keys(BLANK).map((k) => [k, old[k] ?? BLANK[k]])), rules: old.rules.join('\n') }) }, [old])

  const put = (k, v) => setF((s) => ({ ...s, [k]: v }))
  const set = (k) => (e) => put(k, e.target.value)
  const num = (k) => (e) => put(k, e.target.value.replace(/\D/g, '').slice(0, 7))
  const errs = {
    photos: !f.photos.length && 'Add at least one photo.',
    title: f.title.trim().length < 5 && 'Write a name of at least 5 characters.',
    category: !f.category && 'Pick a category.',
    description: f.description.trim().length < 20 && 'Write at least 20 characters about the space.',
    city: !f.city.trim() && 'Enter the city.',
    area: !f.area.trim() && 'Enter the area.',
    address: !f.address.trim() && 'Enter the full address.',
    price: !(+f.hourlyPrice > 0 || +f.dailyPrice > 0) && 'Set an hourly price, a daily price or both.',
    capacity: !(+f.capacity > 0) && 'Enter how many people fit.',
    days: !f.openDays.length && 'Pick at least one day.',
    hours: +f.closeHour <= +f.openHour && 'Closing time must be after opening time.',
  }
  // Listings go live at once unless admins chose to check them first, or took this one down.
  const checked = me.role === 'user' && (approval.spaces || (!!old && old.status !== 'approved'))
  const err = (k) => (tried && errs[k]) || ''
  const submit = async () => {
    setTried(true)
    setProblem('')
    if (Object.values(errs).some(Boolean)) return focusFirstError()
    const body = {
      ...f, title: f.title.trim(), city: f.city.trim(), area: f.area.trim(), hourlyPrice: +f.hourlyPrice || null, dailyPrice: +f.dailyPrice || null, capacity: +f.capacity,
      openHour: +f.openHour, closeHour: +f.closeHour, openDays: [...f.openDays].sort(), rules: f.rules.split('\n').map((r) => r.trim()).filter(Boolean),
    }
    try {
      await (id ? update({ id, ...body }) : create(body)).unwrap()
      dispatch(toast(checked ? 'Sent for approval. We check most listings within a day.' : id ? 'Changes saved.' : 'Your listing is live.'))
      nav(me.role !== 'user' && id ? '/admin/spaces' : '/account/spaces')
    } catch (e) { setProblem(errorText(e)) }
  }
  if (id && isError) return <LoadError error={error} retry={refetch} />
  if (id && !old) return <div className="mx-auto max-w-2xl px-4 pt-14"><Rows /></div>
  return (
    <FormPage title={id ? 'Edit your space' : 'List your space'} note={checked ? 'An admin checks it before it goes live. You approve every booking yourself.' : 'Set your price and hours. You approve every booking yourself.'} submit={checked ? 'Submit for approval' : id ? 'Save changes' : 'Publish'} busy={a.isLoading || b.isLoading} problem={problem} onSubmit={submit}>
      <Section title="Photos"><Uploader folder="spaces" photos={f.photos} video={f.video} error={err('photos')} onChange={(m) => setF((s) => ({ ...s, ...m }))} /></Section>
      <Section title="About the space">
        <Input label="Name" value={f.title} onChange={set('title')} error={err('title')} maxLength={70} />
        <Select label="Category" empty="Choose one" options={categories} value={f.category} onChange={set('category')} error={err('category')} />
        <Textarea label="Description" value={f.description} onChange={set('description')} error={err('description')} maxLength={1500} />
        <Input label="How many people fit?" inputMode="numeric" value={f.capacity} onChange={num('capacity')} error={err('capacity')} />
      </Section>
      <Section title="Location">
        <div className="grid gap-4 sm:grid-cols-2">
          <Input label="City" value={f.city} onChange={set('city')} error={err('city')} autoComplete="address-level2" />
          <Input label="Area" value={f.area} onChange={set('area')} error={err('area')} />
        </div>
        <Input label="Full address" hint={err('address') ? '' : 'Shared only with guests you confirm'} value={f.address} onChange={set('address')} error={err('address')} autoComplete="street-address" />
      </Section>
      <Section title="Price">
        <div className="grid gap-4 sm:grid-cols-2">
          <Input label="Per hour ₹" inputMode="numeric" value={f.hourlyPrice ?? ''} onChange={num('hourlyPrice')} error={err('price')} />
          <Input label="Per day ₹" inputMode="numeric" value={f.dailyPrice ?? ''} onChange={num('dailyPrice')} />
        </div>
      </Section>
      <Section title="When it's available">
        <div role="group" aria-label="Open days" className="flex flex-wrap gap-2">{DAYS.map((d, i) => <Chip key={d} on={f.openDays.includes(i)} onClick={() => put('openDays', flip(f.openDays, i))}>{d}</Chip>)}</div>
        {err('days') && <p role="alert" className="text-xs text-bad">{err('days')}</p>}
        <div className="grid grid-cols-2 gap-4">
          <Select label="Opens" options={HOURS.slice(0, 24)} value={f.openHour} onChange={set('openHour')} />
          <Select label="Closes" options={HOURS.slice(1)} value={f.closeHour} onChange={set('closeHour')} error={err('hours')} />
        </div>
      </Section>
      <Section title="Amenities and rules">
        <div role="group" aria-label="Amenities" className="flex flex-wrap gap-2">{[...new Set([...amenities, ...f.amenities])].map((x) => <Chip key={x} on={f.amenities.includes(x)} onClick={() => put('amenities', flip(f.amenities, x))}>{x}</Chip>)}</div>
        <Textarea label="Rules, one per line (optional)" value={f.rules} onChange={set('rules')} maxLength={600} />
      </Section>
    </FormPage>
  )
}
