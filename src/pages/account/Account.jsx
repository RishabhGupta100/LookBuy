import { useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { useDispatch } from 'react-redux'
import { Phone } from 'lucide-react'
import { api } from '../../api/endpoints'
import { errorText } from '../../api/client'
import { listingPath } from '../../components/ListingCard'
import MessageButton from '../../components/Message'
import PayButton from '../../components/Pay'
import { ReviewButton } from '../../components/Reviews'
import UniversityField from '../../components/UniversityField'
import { Button, CheckRow, Empty, Input, LoadError, Photo, Rows, Sheet, Status, Tabs } from '../../components/ui'
import { iconOf, PRODUCT_CATEGORIES, SPACE_CATEGORIES } from '../../lib/constants'
import { bookingWhen, money, plural, spacePrice } from '../../lib/format'
import { useMeta } from '../../lib/hooks'
import { SECTIONS, useSection, useSectionHome } from '../../lib/section'
import { useAct } from '../../lib/useAct'
import Wallet from './Wallet'
import { pickUniversity, signIn, signOut, toast, useMe } from '../../store'

function Listings({ kind }) {
  const { data, isError, error, refetch } = api.useMyListingsQuery()
  const [updateProduct] = api.useUpdateProductMutation()
  const [delProduct, a] = api.useDeleteProductMutation()
  const [delSpace, b] = api.useDeleteSpaceMutation()
  const [target, setTarget] = useState(null)
  const [show, setShow] = useState(false)
  const act = useAct()
  if (isError) return <LoadError error={error} retry={refetch} />
  if (!data) return <Rows />
  const all = data[kind]
  if (!all.length) return kind === 'spaces' ? <Empty title="You haven't listed a space" action={<Button to="/spaces/new">List a space</Button>}>A spare room, a rooftop, a studio. Listing takes about two minutes.</Empty>
    : <Empty title="You haven't listed anything" action={<Button to="/sell">Sell an item</Button>}>Old books, a cycle, a cooler. Listing takes about two minutes.</Empty>
  const row = (l) => {
    const space = l.kind === 'spaces'
    return (
      <li key={l.id} className="flex flex-wrap items-center gap-x-4 gap-y-3 py-5">
        <Photo src={l.photos[0]} width={160} icon={iconOf(space ? SPACE_CATEGORIES : PRODUCT_CATEGORIES, l.category)} className="size-18 rounded-control" />
        <div className="min-w-0 flex-1">
          <Link to={listingPath(l)} className="line-clamp-2 font-semibold hover:underline">{l.title}</Link>
          <p className="mt-0.5 text-sm text-ink-2 tabular-nums">{space ? `${spacePrice(l).amount} / ${spacePrice(l).unit}` : money(l.price)}</p>
          {l.status === 'rejected' && <p className="mt-1 text-sm text-bad">Reason: {l.reason}</p>}
        </div>
        <Status value={l.sold ? 'sold' : l.status} label={!l.sold && l.status === 'pending' ? 'Waiting for approval' : undefined} />
        <div className="flex gap-2 max-sm:w-full">
          {!space && l.status === 'approved' && <Button size="sm" look="outline" onClick={() => act(updateProduct({ id: l.id, sold: !l.sold }), l.sold ? 'Back on sale.' : 'Marked as sold.')}>{l.sold ? 'Sell again' : 'Mark sold'}</Button>}
          <Button size="sm" look="outline" to={space ? `/spaces/${l.id}/edit` : `/sell/${l.id}`}>Edit</Button>
          <Button size="sm" look="danger" onClick={() => { setTarget(l); setShow(true) }}>Delete</Button>
        </div>
      </li>
    )
  }
  return (
    <>
      <ul className="divide-y divide-line">{all.map(row)}</ul>
      <Sheet open={show} onClose={() => setShow(false)} title="Delete this listing?"
        footer={<><Button look="outline" className="flex-1" onClick={() => setShow(false)}>Keep it</Button><Button look="danger" className="flex-1" busy={a.isLoading || b.isLoading} onClick={async () => { if (await act((target.kind === 'spaces' ? delSpace : delProduct)(target.id), 'Listing deleted.')) setShow(false) }}>Delete</Button></>}>
        <p className="text-ink-2">"{target?.title}" and its photos will be removed for good.{target?.kind === 'spaces' && ' Open bookings will be cancelled.'}</p>
      </Sheet>
    </>
  )
}

function BookingRow({ b, host, children }) {
  return (
    <li className="flex flex-wrap items-center gap-x-4 gap-y-3 py-5">
      <Photo src={b.space.photos[0]} width={160} className="size-18 rounded-control" />
      <div className="min-w-0 flex-1 basis-52">
        <p className="font-semibold">{b.space.id ? <Link to={`/spaces/${b.space.id}`} className="hover:underline">{b.space.title}</Link> : b.space.title}</p>
        <p className="mt-0.5 text-sm">{bookingWhen(b)}</p>
        <p className="mt-0.5 text-sm text-ink-2 tabular-nums">{host && `${b.guestInfo?.name} · `}{plural(b.guests, 'person', 'people')} · {money(b.total)}</p>
        {host && b.note && <p className="mt-2 text-sm text-ink-2">"{b.note}"</p>}
        {!host && b.space.address && <p className="mt-1 text-sm">{b.space.address}</p>}
        {host && b.guestInfo?.phone && <a href={`tel:${b.guestInfo.phone.replace(/\s/g, '')}`} className="mt-1 inline-flex min-h-9 items-center gap-1.5 text-sm font-medium underline underline-offset-4"><Phone size={15} aria-hidden />{b.guestInfo.phone}</a>}
      </div>
      <Status value={b.paid && b.status === 'confirmed' ? 'paid' : b.status} label={b.status === 'pending' ? (host ? 'Needs your reply' : 'Waiting for owner') : undefined} />
      <div className="flex flex-wrap gap-2 max-sm:w-full">{children}</div>
    </li>
  )
}

function Bookings({ host }) {
  const mine = api.useMyBookingsQuery(undefined, { skip: host })
  const reqs = api.useBookingRequestsQuery(undefined, { skip: !host })
  const { data, isError, error, refetch } = host ? reqs : mine
  const [update, { isLoading, originalArgs }] = api.useUpdateBookingMutation()
  const act = useAct()
  if (isError) return <LoadError error={error} retry={refetch} />
  if (!data) return <Rows />
  if (!data.length) return host
    ? <Empty title="No booking requests" action={<Button look="outline" to="/spaces/new">List a space</Button>}>When someone asks for your space, it shows up here for you to confirm.</Empty>
    : <Empty title="No bookings yet" action={<Button to="/spaces">Find a space</Button>}>Your requests and confirmed bookings will be here.</Empty>
  const busy = (id) => isLoading && originalArgs?.id === id
  return (
    <ul className="divide-y divide-line">
      {data.map((b) => (
        <BookingRow key={b.id} b={b} host={host}>
          {b.space.id && <MessageButton size="sm" look="outline" kind="spaces" listing={b.space.id} title={b.space.title} guest={host ? b.guest : undefined} to={(host ? b.guestInfo : b.host)?.name?.split(' ')[0] ?? 'owner'}>Message</MessageButton>}
          {b.canPay && <PayButton size="sm" purpose="booking" id={b.id} title={`${b.space.title}, ${bookingWhen(b)}`} amount={b.total}>Pay {money(b.total)}</PayButton>}
          {b.canReview && <ReviewButton booking={b} />}
          {host && b.status === 'pending' ? <>
            <Button size="sm" look="outline" disabled={busy(b.id)} onClick={() => act(update({ id: b.id, status: 'declined' }), 'Request declined.')}>Decline</Button>
            <Button size="sm" busy={busy(b.id)} onClick={() => act(update({ id: b.id, status: 'confirmed' }), 'Booking confirmed.')}>Confirm</Button>
          </> : ['pending', 'confirmed'].includes(b.status) && !b.over && <Button size="sm" look="danger" busy={busy(b.id)} onClick={() => act(update({ id: b.id, status: 'cancelled' }), b.paid ? `Booking cancelled. ${host ? 'The guest' : 'You'} got ${money(b.total)} back in the wallet.` : 'Booking cancelled.')}>Cancel</Button>}
        </BookingRow>
      ))}
    </ul>
  )
}

function Password() {
  const [open, setOpen] = useState(false)
  const [f, setF] = useState({ current: '', password: '' })
  const [problem, setProblem] = useState('')
  const [change, { isLoading }] = api.useChangePasswordMutation()
  const dispatch = useDispatch()
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value })
  const submit = async (e) => {
    e?.preventDefault()
    setProblem('')
    if (f.password.length < 8) return setProblem('Use at least 8 characters for the new password.')
    try {
      const { token } = await change(f).unwrap()
      dispatch(signIn(token))
      dispatch(toast('Password changed. Other devices are signed out.'))
      setOpen(false)
    } catch (x) { setProblem(errorText(x)) }
  }
  return (
    <>
      <Button size="sm" look="outline" onClick={() => { setF({ current: '', password: '' }); setProblem(''); setOpen(true) }}>Change password</Button>
      <Sheet open={open} onClose={() => setOpen(false)} title="Change password" footer={<Button className="flex-1" busy={isLoading} disabled={!f.current || !f.password} onClick={submit}>Change password</Button>}>
        <form className="space-y-4 pt-1" onSubmit={submit}>
          <Input label="Current password" type="password" autoComplete="current-password" value={f.current} onChange={set('current')} />
          <Input label="New password" type="password" autoComplete="new-password" hint="At least 8 characters" value={f.password} onChange={set('password')} />
          {problem && <p role="alert" className="text-sm text-bad">{problem}</p>}
          <button type="submit" className="sr-only" tabIndex={-1}>Change password</button>
        </form>
      </Sheet>
    </>
  )
}

function DeleteAccount() {
  const [open, setOpen] = useState(false)
  const [password, setPassword] = useState('')
  const [problem, setProblem] = useState('')
  const [remove, { isLoading }] = api.useDeleteAccountMutation()
  const dispatch = useDispatch()
  const nav = useNavigate()
  const submit = async (e) => {
    e?.preventDefault()
    setProblem('')
    try {
      await remove({ password }).unwrap()
      nav('/')
      dispatch(signOut())
      dispatch(toast('Your account is deleted.'))
    } catch (x) { setProblem(errorText(x)) }
  }
  return (
    <>
      <Button size="sm" look="danger" onClick={() => { setPassword(''); setProblem(''); setOpen(true) }}>Delete account</Button>
      <Sheet open={open} onClose={() => setOpen(false)} title="Delete your account?" footer={<><Button look="outline" className="flex-1" onClick={() => setOpen(false)}>Keep it</Button><Button look="danger" className="flex-1" busy={isLoading} disabled={!password} onClick={submit}>Delete for good</Button></>}>
        <form onSubmit={submit}>
          <p className="text-ink-2">Your details, listings and photos are removed and open bookings are cancelled. This can't be undone.</p>
          <Input className="mt-5" label="Your password" type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} error={problem} />
        </form>
      </Sheet>
    </>
  )
}

function Profile({ me, section, counts }) {
  const [save, { isLoading }] = api.useUpdateMeMutation()
  const [f, setF] = useState({ name: me.name, phone: me.phone, university: me.university })
  const act = useAct()
  const dispatch = useDispatch()
  const nav = useNavigate()
  const home = useSectionHome()
  const { other } = SECTIONS[section]
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value })
  const same = f.name === me.name && f.phone === me.phone && f.university === me.university
  const submit = async (e) => {
    e.preventDefault()
    if (await act(save(f), 'Profile saved.') && f.university && f.university !== me.university) dispatch(pickUniversity(f.university))
  }
  return (
    <div className="max-w-md pt-8">
      <form className="space-y-4" onSubmit={submit}>
        <Input label="Full name" value={f.name} onChange={set('name')} autoComplete="name" error={f.name.trim() ? '' : 'Enter your name.'} />
        <Input label="Email" value={me.email} disabled hint="Your email is verified and can't be changed here." />
        <Input label="Mobile number" type="tel" value={f.phone} onChange={set('phone')} autoComplete="tel" />
        {section === 'campus' && <UniversityField none="Not chosen" value={f.university} onChange={(u) => setF((s) => ({ ...s, university: u?.id ?? null }))} />}
        <div className="flex justify-between gap-3 pt-2">
          <Button type="submit" disabled={same || !f.name.trim()} busy={isLoading}>Save changes</Button>
          <Button look="outline" onClick={() => { nav(home(section)); dispatch(signOut()) }}>Log out</Button>
        </div>
      </form>
      <div className="mt-10 border-t border-line pt-4"><CheckRow checked={me.emails !== false} onChange={(emails) => act(save({ emails }), emails ? 'Emails are on.' : 'Emails are off.')}>Email me about messages and bookings</CheckRow>{counts?.wallet && <p className="pl-9 text-sm text-ink-2">Emails about payments are always sent.</p>}</div>
      <div className="mt-4 flex flex-wrap gap-3"><Password /><DeleteAccount /></div>
      <p className="mt-10 border-t border-line pt-6 text-ink-2">The same account works in {SECTIONS[other].name}. <Link to={home(other)} className="font-medium text-ink underline underline-offset-4">Go to LookBuy {SECTIONS[other].name}</Link></p>
    </div>
  )
}

export default function Account() {
  const section = useSection() ?? 'campus'
  const { tab: asked } = useParams()
  const { me } = useMe()
  const { data: counts } = api.useCountsQuery()
  useMeta('Your account')
  const wallet = counts?.wallet || asked === 'wallet' ? [{ value: 'wallet', label: 'Wallet' }] : []
  const items = section === 'campus' ? [{ value: 'items', label: 'Your items' }, ...wallet, { value: 'profile', label: 'Profile' }]
    : [{ value: 'bookings', label: 'Bookings' }, { value: 'requests', label: 'Requests', count: counts?.spaces.requests }, { value: 'spaces', label: 'Your spaces' }, ...wallet, { value: 'profile', label: 'Profile' }]
  const tab = items.some((i) => i.value === asked) ? asked : items[0].value
  return (
    <div className="wrap max-w-5xl pt-8 md:pt-14">
      <h1 className="text-2xl md:text-3xl">{me.name}</h1>
      <Tabs label="Account" items={items.map((i) => ({ ...i, to: `/account/${i.value}` }))} value={tab} className="mt-5 border-b border-line" />
      {tab === 'bookings' ? <Bookings key="mine" /> : tab === 'requests' ? <Bookings key="host" host /> : tab === 'wallet' ? <Wallet /> : tab === 'profile' ? <Profile me={me} section={section} counts={counts} /> : <Listings key={section} kind={SECTIONS[section].kind} />}
    </div>
  )
}
