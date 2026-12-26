import { useState } from 'react'
import { useDispatch } from 'react-redux'
import { api } from '../../api/endpoints'
import { errorText } from '../../api/client'
import { Button, CheckRow, Input, LoadError, Rows, Sheet, Status } from '../../components/ui'
import { useAct } from '../../lib/useAct'
import { toast } from '../../store'

const saved = (end) => (end ? `Saved key ends in ${end}. Leave empty to keep it.` : undefined)
const FORMS = {
  email: {
    title: 'Email (Brevo)',
    intro: 'We send you a test email first and save only if Brevo accepts it.',
    start: (d) => ({ key: '', from: d.from ?? '', name: d.name ?? 'LookBuy' }),
    fields: (d) => [
      { name: 'key', label: 'API key', secret: true, hint: saved(d.keyEnd) ?? 'In Brevo: SMTP & API, then API keys', optional: !!d.keyEnd },
      { name: 'from', label: 'Sender email', type: 'email', hint: 'It must be a verified sender in Brevo' },
      { name: 'name', label: 'Sender name', maxLength: 60 },
    ],
    done: 'Saved. Check your inbox for the test email.',
    removed: 'Saved email keys removed.',
  },
  storage: {
    title: 'Photos and videos (R2)',
    intro: 'We upload a test file first and save only if it works.',
    start: (d) => ({ account: d.account, key: '', secret: '', bucket: d.bucket, publicUrl: d.publicUrl }),
    fields: (d) => [
      { name: 'account', label: 'Account ID', hint: 'On the R2 page in Cloudflare' },
      { name: 'key', label: 'Access key ID', secret: true, hint: saved(d.keyEnd), optional: !!d.keyEnd },
      { name: 'secret', label: 'Secret access key', secret: true, hint: saved(d.secretEnd), optional: !!d.secretEnd },
      { name: 'bucket', label: 'Bucket name' },
      { name: 'publicUrl', label: 'Public address', type: 'url', hint: 'Like https://photos.example.com. Photos already uploaded keep their old address.' },
    ],
    done: 'Saved. New uploads go to R2.',
    removed: 'Saved R2 keys removed.',
  },
  payments: {
    title: 'Payments (Razorpay)',
    intro: 'We ask Razorpay if the keys work and save only then. Keys that start with rzp_test_ let you try everything without real money.',
    start: (d) => ({ key: d.key, secret: '', webhook: '', topups: d.topups }),
    fields: (d) => [
      { name: 'key', label: 'Key ID', hint: 'In Razorpay: Account & Settings, then API keys' },
      { name: 'secret', label: 'Key secret', secret: true, hint: saved(d.secretEnd), optional: !!d.secretEnd },
      { name: 'webhook', label: 'Webhook secret (recommended)', secret: true, optional: true, hint: saved(d.webhookEnd) ?? 'Confirms payments even if the buyer closes the page' },
    ],
    extra: (f, set, d) => <>
      <p className="text-sm text-ink-2">In Razorpay, add a webhook for the event <strong className="font-semibold text-ink">order.paid</strong> with this address: <span className="select-all break-all text-ink">{d.webhookUrl}</span></p>
      <div>
        <CheckRow checked={f.topups} onChange={(topups) => set({ ...f, topups })}>Let people add money to their wallet</CheckRow>
        <p className="pl-9 text-sm text-ink-2">With test keys this is always on. With live keys, a wallet people can load and withdraw from needs approval from the RBI. Ask a lawyer first.</p>
      </div>
    </>,
    done: 'Saved. Pay buttons are on.',
    removed: 'Saved Razorpay keys removed. Pay buttons are hidden.',
  },
}

function KeysForm({ id, data, onClose }) {
  const form = FORMS[id]
  const [f, setF] = useState(() => form.start(data))
  const [password, setPassword] = useState('')
  const [problem, setProblem] = useState('')
  const [save, s] = api.useSaveServiceMutation()
  const [remove, r] = api.useRemoveServiceMutation()
  const dispatch = useDispatch()
  const fields = form.fields(data)
  const ready = password && fields.every((x) => x.optional || f[x.name].trim())
  const run = async (call, message) => {
    setProblem('')
    try { await call.unwrap(); dispatch(toast(message)); onClose() } catch (e) { setProblem(errorText(e)) }
  }
  const submit = (e) => { e.preventDefault(); if (ready && !s.isLoading) run(save({ id, ...f, password }), form.done) }
  return (
    <form className="space-y-4 pt-1" onSubmit={submit} noValidate>
      <p className="text-ink-2">{form.intro}</p>
      {fields.map(({ name, secret, optional: _, ...x }) => (
        <Input key={name} {...x} type={secret ? 'password' : x.type} autoComplete={secret ? 'new-password' : 'off'} autoCapitalize="none" spellCheck={false} value={f[name]} onChange={(e) => setF({ ...f, [name]: e.target.value })} />
      ))}
      {form.extra?.(f, setF, data)}
      <Input label="Your LookBuy password" type="password" autoComplete="current-password" hint="To confirm it's you" value={password} onChange={(e) => setPassword(e.target.value)} />
      {problem && <p role="alert" className="text-sm text-bad">{problem}</p>}
      <Button type="submit" className="w-full" busy={s.isLoading} disabled={!ready || r.isLoading}>Test and save</Button>
      {['panel', 'unreadable'].includes(data.source) && (
        <button type="button" disabled={!password || r.isLoading || s.isLoading} onClick={() => run(remove({ id, password }), form.removed)}
          className="min-h-11 w-full text-sm font-medium text-bad underline underline-offset-4 disabled:text-ink-2 disabled:no-underline">Remove the saved keys</button>
      )}
    </form>
  )
}

export function Services() {
  const { data, isError, error, refetch } = api.useSystemQuery()
  const [email, e] = api.useTestEmailMutation()
  const [storage, s] = api.useTestStorageMutation()
  const [open, setOpen] = useState(null)
  const [shown, setShown] = useState('email') // keeps the form in place while the sheet slides away
  const act = useAct()
  if (isError) return <LoadError error={error} retry={refetch} />
  if (!data) return <Rows n={3} />
  const lost = 'The saved keys can no longer be read. Enter them again.'
  const edit = (id) => { setShown(id); setOpen(id) }
  const pay = data.payments
  const rows = [
    { name: 'Database', ok: data.database.ok, note: data.database.local ? 'Running on this computer. Set MONGODB_URI on the server to use Atlas.' : 'Connected to MongoDB.', label: data.database.local && 'Local' },
    { id: 'email', ok: data.email.ok, note: data.email.source === 'unreadable' ? lost : data.email.ok ? `Codes are sent from ${data.email.from}.` : 'Needed before people can sign up from other devices.', test: ['Send me a test', () => act(email(), 'Sent. Check your inbox.'), e.isLoading] },
    { id: 'storage', ok: data.storage.ok, note: data.storage.source === 'unreadable' ? lost : data.storage.ok ? `Uploads go to the bucket ${data.storage.bucket}.` : 'Needed before people can add photos on the live site.', test: ['Test storage', () => act(storage(), 'Storage works.'), s.isLoading] },
    { id: 'payments', ok: pay.ok, note: pay.source === 'unreadable' ? lost : !pay.ok ? 'Until then people see only prices, no pay buttons.' : pay.test ? 'Pay buttons are on, but no real money moves.' : `Pay buttons are on.${pay.webhookEnd ? '' : ' Add a webhook secret so no payment is missed.'}`, label: pay.ok && pay.test && 'Test mode' },
  ]
  return (
    <>
      <ul className="divide-y divide-line">
        {rows.map(({ id, name = FORMS[id].title, ok, note, test, label }) => (
          <li key={name} className="flex flex-wrap items-center gap-x-4 gap-y-3 py-4 first:pt-0">
            <div className="min-w-0 flex-1 basis-60">
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1"><p className="font-semibold">{name}</p><Status value={ok && !label ? 'active' : ok ? 'inactive' : 'pending'} label={label || (ok ? 'Working' : 'Not set up')} /></div>
              <p className="mt-1 break-words text-sm text-ink-2">{note}</p>
            </div>
            {id && (
              <div className="flex gap-2">
                {ok && test && <Button size="sm" look="outline" onClick={test[1]} busy={test[2]}>{test[0]}</Button>}
                <Button size="sm" look={ok ? 'outline' : 'primary'} aria-label={`${ok ? 'Change' : 'Set up'} ${name}`} onClick={() => edit(id)}>{ok ? 'Change' : 'Set up'}</Button>
              </div>
            )}
          </li>
        ))}
      </ul>
      <Sheet open={!!open} onClose={() => setOpen(null)} title={FORMS[shown].title}>
        {open && <KeysForm key={open} id={open} data={data[open]} onClose={() => setOpen(null)} />}
      </Sheet>
    </>
  )
}
