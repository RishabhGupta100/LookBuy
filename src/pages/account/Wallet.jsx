import { useState } from 'react'
import { useDispatch } from 'react-redux'
import { api } from '../../api/endpoints'
import { errorText } from '../../api/client'
import { TestNote } from '../../components/Pay'
import { Button, Chip, Empty, Input, LoadError, Rows, Sheet, ShowMore, Status } from '../../components/ui'
import { dateTime, dayDate, money } from '../../lib/format'
import { useMore } from '../../lib/hooks'
import { useAct } from '../../lib/useAct'
import { usePay } from '../../lib/usePay'
import { toast } from '../../store'

const digits = (s) => s.replace(/\D/g, '').slice(0, 6)

function AddMoney({ onClose, test }) {
  const [amount, setAmount] = useState('')
  const { pay, busy, problem } = usePay()
  const dispatch = useDispatch()
  const submit = async (e) => {
    e.preventDefault()
    if (await pay({ purpose: 'topup', amount: +amount })) { dispatch(toast(`${money(+amount)} added.`)); onClose() }
  }
  return (
    <form className="space-y-4 pt-1" onSubmit={submit}>
      <Input label="Amount in ₹" inputMode="numeric" value={amount} onChange={(e) => setAmount(digits(e.target.value))} hint="₹10 to ₹10,000 at a time" />
      <div className="flex flex-wrap gap-2">{[200, 500, 1000, 2000].map((n) => <Chip key={n} on={+amount === n} onClick={() => setAmount(String(n))}>{money(n)}</Chip>)}</div>
      {test && <TestNote />}
      {problem && <p role="alert" className="text-sm text-bad">{problem}</p>}
      <Button type="submit" className="w-full" busy={busy} disabled={+amount < 10 || +amount > 10000}>Add {+amount > 0 && money(+amount)}</Button>
    </form>
  )
}

function Withdraw({ balance, onClose }) {
  const [f, setF] = useState({ amount: String(balance), upi: '', holder: '', account: '', ifsc: '', password: '' })
  const [bank, setBank] = useState(false)
  const [problem, setProblem] = useState('')
  const [send, { isLoading }] = api.useWithdrawMutation()
  const dispatch = useDispatch()
  const set = (k) => (e) => setF({ ...f, [k]: k === 'amount' ? digits(e.target.value) : e.target.value })
  const amount = +f.amount
  const to = bank ? { holder: f.holder, account: f.account.replace(/\s/g, ''), ifsc: f.ifsc } : { upi: f.upi }
  const submit = async (e) => {
    e.preventDefault()
    setProblem('')
    try {
      await send({ amount, password: f.password, ...to }).unwrap()
      dispatch(toast('Withdrawal requested.'))
      onClose()
    } catch (x) { setProblem(errorText(x)) }
  }
  return (
    <form className="space-y-4 pt-1" onSubmit={submit} noValidate>
      <Input label="Amount in ₹" inputMode="numeric" value={f.amount} onChange={set('amount')} hint={`${money(balance)} available, at least ₹100 at a time`} error={amount > balance ? `You have ${money(balance)}.` : ''} />
      <div className="flex gap-2" role="group" aria-label="Send to"><Chip on={!bank} onClick={() => setBank(false)}>UPI ID</Chip><Chip on={bank} onClick={() => setBank(true)}>Bank account</Chip></div>
      {bank ? <>
        <Input label="Account holder's name" value={f.holder} onChange={set('holder')} autoComplete="name" maxLength={80} />
        <Input label="Account number" inputMode="numeric" value={f.account} onChange={set('account')} autoComplete="off" />
        <Input label="IFSC code" value={f.ifsc} onChange={set('ifsc')} autoComplete="off" autoCapitalize="characters" maxLength={11} />
      </> : <Input label="UPI ID" inputMode="email" value={f.upi} onChange={set('upi')} placeholder=" " autoComplete="off" autoCapitalize="none" spellCheck={false} hint="Like name@bank" />}
      <Input label="Your LookBuy password" type="password" autoComplete="current-password" value={f.password} onChange={set('password')} hint="To confirm it's you" />
      <p className="text-sm text-ink-2">We send it by hand, usually within 2 working days. You get an email with the reference.</p>
      {problem && <p role="alert" className="text-sm text-bad">{problem}</p>}
      <Button type="submit" className="w-full" busy={isLoading} disabled={amount < 100 || amount > balance || !f.password || Object.values(to).some((x) => !x.trim())}>Withdraw {amount > 0 && money(amount)}</Button>
    </form>
  )
}

const PROBLEMS = ['I did not receive it', 'It is not as described', 'It does not work', "I couldn't use the space", 'The owner is not replying']
function Open({ p }) {
  const [act1, a] = api.usePaymentActionMutation()
  const [sheet, setSheet] = useState(null)
  const [reason, setReason] = useState('')
  const act = useAct()
  const other = (p.buying ? p.seller : p.buyer)?.name ?? 'someone'
  const space = p.kind === 'spaces'
  const run = async (action, done, body) => { if (await act(act1({ id: p.id, action, ...body }), done)) setSheet(null) }
  const sheets = {
    received: { title: space ? 'Was everything fine?' : 'Did you get it?', text: `${other} gets ${money(p.amount)} right away. This can't be undone.`, button: <Button className="flex-1" busy={a.isLoading} onClick={() => run('received', 'Done. The seller has the money.')}>{space ? 'Yes, release the money' : 'Yes, I have it'}</Button> },
    problem: { title: "What's wrong?", text: `The money stays on hold and ${other} is told. An admin decides if you can't sort it out together.`, button: <Button className="flex-1" busy={a.isLoading} disabled={!reason} onClick={() => run('problem', 'Reported. The money stays on hold.', { reason })}>Report problem</Button> },
    refund: { title: `Refund ${money(p.amount)}?`, text: space ? `${other} gets the money back in their wallet and the booking is cancelled.` : `${other} gets the money back in their wallet and the item goes back on sale.`, button: <Button look="danger" className="flex-1" busy={a.isLoading} onClick={() => run('refund', 'Refunded.')}>Refund</Button> },
  }
  const [shown, setShown] = useState('received')
  const ask = (k) => { setShown(k); setReason(''); setSheet(k) }
  const s = sheets[shown]
  return (
    <li className="flex flex-wrap items-center gap-x-4 gap-y-3 py-5">
      <div className="min-w-0 flex-1 basis-64">
        <p className="font-semibold">{p.title}</p>
        <p className="mt-0.5 text-sm text-ink-2 tabular-nums">{p.buying ? `You paid ${other}` : `${other} paid you`} {money(p.amount)}</p>
        <p className="mt-0.5 text-sm text-ink-2">{p.status === 'problem' ? `Problem: ${p.problem}` : p.buying ? `Goes to the seller on ${dayDate(p.releaseAt)}` : `Yours on ${dayDate(p.releaseAt)}, or when the buyer confirms`}</p>
      </div>
      {p.status === 'problem' && <Status value="rejected" label="Being checked" />}
      <div className="flex flex-wrap gap-2 max-sm:w-full">
        {p.chat && <Button size="sm" look="outline" to={`/messages/${p.chat}`}>Message</Button>}
        {p.buying ? <>
          {p.status === 'held' && <Button size="sm" look="outline" onClick={() => ask('problem')}>Report a problem</Button>}
          <Button size="sm" onClick={() => ask('received')}>{space ? 'All good' : 'I received it'}</Button>
        </> : <Button size="sm" look="outline" onClick={() => ask('refund')}>Refund</Button>}
      </div>
      <Sheet open={!!sheet} onClose={() => setSheet(null)} title={s.title} footer={<><Button look="outline" onClick={() => setSheet(null)}>Back</Button>{s.button}</>}>
        <p className="text-ink-2">{s.text}</p>
        {shown === 'problem' && <div className="mt-5 flex flex-wrap gap-2">{PROBLEMS.filter((_, i) => (space ? i > 2 || i === 1 : i !== 3)).map((r) => <Chip key={r} on={r === reason} onClick={() => setReason(r)}>{r}</Chip>)}</div>}
      </Sheet>
    </li>
  )
}

const KINDS = { topup: 'Added', sale: 'Sale', purchase: 'Paid', refund: 'Refund', withdrawal: 'Withdrawal' }
export default function Wallet() {
  const [limit, more] = useMore('wallet', 20)
  const { data: w, isError, error, refetch, isFetching } = api.useWalletQuery({ limit }, { refetchOnMountOrArgChange: true })
  const [sheet, setSheet] = useState(null)
  const [shown, setShown] = useState('add')
  if (isError) return <LoadError error={error} retry={refetch} />
  if (!w) return <Rows />
  const show = (k) => { setShown(k); setSheet(k) }
  return (
    <div className="max-w-3xl space-y-12 pt-8">
      <section aria-label="Balance" className="flex flex-wrap items-end justify-between gap-x-8 gap-y-6">
        <div>
          <p className="flex items-center gap-3 text-ink-2">Available{w.test && w.on && <Status value="pending" label="Test mode" />}</p>
          <p className="mt-1 text-4xl font-bold tabular-nums">{money(w.balance)}</p>
          {w.held > 0 && <p className="mt-2 text-ink-2 tabular-nums">{money(w.held)} on hold until buyers confirm</p>}
        </div>
        <div className="flex gap-2">
          {w.canAdd && <Button onClick={() => show('add')}>Add money</Button>}
          <Button look="outline" disabled={w.balance < 100} onClick={() => show('withdraw')}>Withdraw</Button>
        </div>
      </section>
      {w.open.length > 0 && <section><h2 className="text-lg">Money on hold</h2><ul className="mt-1 divide-y divide-line">{w.open.map((p) => <Open key={p.id} p={p} />)}</ul></section>}
      {w.withdrawals.length > 0 && <section><h2 className="text-lg">Withdrawals on the way</h2><ul className="mt-1 divide-y divide-line">{w.withdrawals.map((x) => <li key={x.id} className="flex items-center justify-between gap-4 py-4"><span className="min-w-0"><span className="block break-words">To {x.to}</span><span className="text-sm text-ink-2">Asked {dateTime(x.at)}</span></span><span className="font-semibold tabular-nums">{money(x.amount)}</span></li>)}</ul></section>}
      <section>
        <h2 className="text-lg">History</h2>
        {!w.items.length ? <Empty title="Nothing here yet">What you sell, buy, add and withdraw shows up here.</Empty> : (
          <ul className="mt-1 divide-y divide-line">
            {w.items.map((e) => (
              <li key={e.id} className="flex items-center justify-between gap-4 py-4">
                <span className="min-w-0"><span className="block truncate">{e.text}</span><span className="text-sm text-ink-2">{KINDS[e.kind]}, {dateTime(e.at)}</span></span>
                <span className={`shrink-0 font-semibold tabular-nums ${e.amount > 0 ? 'text-ok' : ''}`}>{e.amount > 0 ? '+' : '−'}{money(Math.abs(e.amount))}</span>
              </li>
            ))}
          </ul>
        )}
        <ShowMore data={w} busy={isFetching} onClick={more} />
      </section>
      <Sheet open={!!sheet} onClose={() => setSheet(null)} title={shown === 'add' ? 'Add money' : 'Withdraw'}>
        {sheet === 'add' ? <AddMoney test={w.test} onClose={() => setSheet(null)} /> : sheet === 'withdraw' ? <Withdraw balance={w.balance} onClose={() => setSheet(null)} /> : null}
      </Sheet>
    </div>
  )
}
