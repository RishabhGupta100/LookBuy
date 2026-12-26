import { useEffect, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { useDispatch, useSelector } from 'react-redux'
import { api } from '../../api/endpoints'
import { errorText } from '../../api/client'
import FormPage, { focusFirstError, Section } from '../../components/FormPage'
import UniversityField from '../../components/UniversityField'
import Uploader from '../../components/Uploader'
import { CheckRow, Chip, Input, LoadError, Rows, Select, Textarea } from '../../components/ui'
import { CONDITIONS } from '../../lib/constants'
import { useCategories, useSite } from '../../lib/useSite'
import { pickUniversity, toast, useMe } from '../../store'

const BLANK = { photos: [], video: null, title: '', category: '', condition: '', price: '', originalPrice: '', negotiable: true, description: '', pickup: '', university: '' }
const digits = (s) => s.replace(/\D/g, '').slice(0, 7)

export default function ProductForm() {
  const { id } = useParams()
  const nav = useNavigate()
  const dispatch = useDispatch()
  const { all, shown } = useCategories('products')
  const { approval } = useSite()
  const { me } = useMe()
  const picked = useSelector((s) => s.session.university)
  const { data: old, isError, error, refetch } = api.useProductQuery(id, { skip: !id })
  // Keeps a now-hidden category selectable while editing an item that already has it.
  const categories = all.filter((c) => shown.includes(c) || c.value === old?.category)
  const [create, a] = api.useCreateProductMutation()
  const [saveMe] = api.useUpdateMeMutation()
  const [update, b] = api.useUpdateProductMutation()
  const [f, setF] = useState({ ...BLANK, university: me.university ?? picked ?? '' })
  const [tried, setTried] = useState(false)
  const [problem, setProblem] = useState('')
  useEffect(() => { if (old) setF(Object.fromEntries(Object.keys(BLANK).map((k) => [k, old[k] ?? BLANK[k]]))) }, [old])

  const set = (k) => (e) => setF((s) => ({ ...s, [k]: e.target.value }))
  const setNum = (k) => (e) => setF((s) => ({ ...s, [k]: digits(e.target.value) }))
  const errs = {
    photos: !f.photos.length && 'Add at least one photo.',
    title: f.title.trim().length < 5 && 'Write a title of at least 5 characters.',
    category: !f.category && 'Pick a category.',
    condition: !f.condition && 'Pick a condition.',
    price: !(+f.price > 0) && 'Enter your price.',
    description: f.description.trim().length < 20 && 'Write at least 20 characters. Mention age, faults and what is included.',
    pickup: !f.pickup.trim() && 'Say where the buyer can collect it.',
    university: !f.university && 'Pick your university.',
  }
  // Listings go live at once unless admins chose to check them first, or took this one down.
  const checked = me.role === 'user' && (approval.products || (!!old && old.status !== 'approved'))
  const err = (k) => (tried && errs[k]) || ''
  const submit = async () => {
    setTried(true)
    setProblem('')
    if (Object.values(errs).some(Boolean)) return focusFirstError()
    const body = { ...f, title: f.title.trim(), price: +f.price, originalPrice: +f.originalPrice || null }
    try {
      await (id ? update({ id, ...body }) : create(body)).unwrap()
      // First time on Campus: remember the university with the account, so it isn't asked again.
      if (!me.university && me.role === 'user') saveMe({ university: f.university })
      dispatch(pickUniversity(f.university))
      dispatch(toast(checked ? 'Sent for approval. We check most listings within a day.' : id ? 'Changes saved.' : 'Your listing is live.'))
      nav(me.role !== 'user' && id ? '/admin/products' : '/account/items')
    } catch (e) { setProblem(errorText(e)) }
  }
  if (id && isError) return <LoadError error={error} retry={refetch} />
  if (id && !old) return <div className="mx-auto max-w-2xl px-4 pt-14"><Rows /></div>
  return (
    <FormPage title={id ? 'Edit your item' : 'Sell an item'} note={checked ? 'An admin checks it before it shows on your campus.' : id ? 'Changes show right away.' : 'It shows on your campus as soon as you publish it.'} submit={checked ? 'Submit for approval' : id ? 'Save changes' : 'Publish'} busy={a.isLoading || b.isLoading} problem={problem} onSubmit={submit}>
      <Section title="Photos"><Uploader folder="products" photos={f.photos} video={f.video} error={err('photos')} onChange={(m) => setF((s) => ({ ...s, ...m }))} /></Section>
      <Section title="About the item">
        <Input label="Title" value={f.title} onChange={set('title')} error={err('title')} maxLength={70} />
        <Select label="Category" empty="Choose one" options={categories} value={f.category} onChange={set('category')} error={err('category')} />
        <div>
          <p id="cond" className="mb-2 text-sm text-ink-2">Condition</p>
          <div role="group" aria-labelledby="cond" className="flex flex-wrap gap-2">{CONDITIONS.map((c) => <Chip key={c.value} on={f.condition === c.value} onClick={() => setF((s) => ({ ...s, condition: c.value }))}>{c.label}</Chip>)}</div>
          {err('condition') && <p role="alert" className="mt-2 text-xs text-bad">{err('condition')}</p>}
        </div>
        <Textarea label="Description" value={f.description} onChange={set('description')} error={err('description')} maxLength={1200} />
      </Section>
      <Section title="Price">
        <div className="grid gap-4 sm:grid-cols-2">
          <Input label="Your price ₹" inputMode="numeric" value={f.price} onChange={setNum('price')} error={err('price')} />
          <Input label="Price when new ₹ (optional)" inputMode="numeric" value={f.originalPrice ?? ''} onChange={setNum('originalPrice')} />
        </div>
        <CheckRow checked={f.negotiable} onChange={(v) => setF((s) => ({ ...s, negotiable: v }))}>I'm open to offers</CheckRow>
      </Section>
      <Section title="Pickup">
        <UniversityField value={f.university} onChange={(u) => setF((s) => ({ ...s, university: u.id }))} error={err('university')} hint="Only people browsing this university will see the item." />
        <Input label="Pickup point" hint={err('pickup') ? '' : 'For example, main gate or hostel block C'} value={f.pickup} onChange={set('pickup')} error={err('pickup')} maxLength={60} />
      </Section>
    </FormPage>
  )
}
