import { useState } from 'react'
import { api } from '../../api/endpoints'
import { Button, Empty, Input, LoadError, Rows, Sheet, Status } from '../../components/ui'
import { dateTime, money } from '../../lib/format'
import { useAct } from '../../lib/useAct'

function Deal({ w, onClose }) {
  const [reject, setReject] = useState(false)
  const [text, setText] = useState('')
  const [send, { isLoading }] = api.useDealWithdrawalMutation()
  const act = useAct()
  const d = w.details
  const facts = !d ? [] : d.upi ? [['UPI ID', d.upi]] : [['Name', d.holder], ['Account', d.account], ['IFSC', d.ifsc]]
  const submit = async (e) => {
    e.preventDefault()
    if (await act(send({ id: w.id, ...(reject ? { status: 'rejected', reason: text } : { status: 'paid', reference: text }) }), reject ? 'Rejected. The money is back in their wallet.' : 'Marked as paid.')) onClose()
  }
  return (
    <form className="space-y-5" onSubmit={submit}>
      <dl className="grid grid-cols-[auto_1fr] gap-x-6 gap-y-2.5">{[['Amount', money(w.amount)], ['For', w.by], ...facts].map(([k, v]) => <div key={k} className="contents"><dt className="text-ink-2">{k}</dt><dd className="select-all break-all font-medium">{v}</dd></div>)}</dl>
      {!d && <p className="text-sm text-bad">These details can't be read any more, because JWT_SECRET has changed. Reject it and ask them to try again.</p>}
      <p className="text-ink-2">{reject ? 'The money goes back to their wallet and they see your reason.' : 'Send the money from your bank or UPI app first. Then enter the reference here.'}</p>
      <Input key={reject} label={reject ? 'Reason' : 'Transfer reference (UTR)'} value={text} onChange={(e) => setText(e.target.value)} maxLength={reject ? 200 : 60} autoComplete="off" />
      <div className="flex gap-2">
        <Button look="outline" onClick={() => { setReject(!reject); setText('') }}>{reject ? 'Back' : 'Reject'}</Button>
        <Button type="submit" look={reject ? 'danger' : 'primary'} className="flex-1" busy={isLoading} disabled={text.trim().length < 4 || (!reject && !d)}>{reject ? 'Reject withdrawal' : `I have sent ${money(w.amount)}`}</Button>
      </div>
    </form>
  )
}

const STATE = { held: ['pending', 'On hold'], done: ['approved', 'Finished'], refunded: ['sold', 'Refunded'] }
export default function Payments() {
  const { data, isError, error, refetch } = api.useAdminPaymentsQuery(undefined, { refetchOnMountOrArgChange: true })
  const [decide, { isLoading }] = api.useDecidePaymentMutation()
  const [sheet, setSheet] = useState(null)
  const [last, setLast] = useState(null)
  const act = useAct()
  if (isError) return <LoadError error={error} retry={refetch} />
  if (!data) return <Rows />
  const show = (s) => { setLast(s); setSheet(s) }
  const pay = sheet?.withdrawal
  const p = last?.payment
  const row = 'flex flex-wrap items-center gap-x-4 gap-y-3 py-4'
  const main = 'min-w-0 flex-1 basis-60'
  return (
    <div className="space-y-12 pt-8">
      <div>
        <p className="flex items-center gap-3 text-ink-2">Money that belongs to your users{data.test && <Status value="pending" label="Test mode" />}</p>
        <p className="mt-1 text-3xl font-bold tabular-nums">{money(data.balance + data.held + data.withdrawals.reduce((n, w) => n + w.amount, 0))}</p>
        <p className="mt-1 text-ink-2">Wallets and withdrawals together, {money(data.held)} of it on hold. Always keep at least this much in your bank account.</p>
      </div>
      <section>
        <h2 className="text-lg">Withdrawals to pay</h2>
        {!data.withdrawals.length ? <p className="mt-2 text-ink-2">Nobody is waiting for money.</p> : (
          <ul className="mt-1 divide-y divide-line">{data.withdrawals.map((w) => (
            <li key={w.id} className={row}>
              <div className={main}><p className="font-semibold">{w.by}</p><p className="break-words text-sm text-ink-2">{w.email} · {dateTime(w.at)}</p></div>
              <span className="font-semibold tabular-nums">{money(w.amount)}</span>
              <Button size="sm" onClick={() => show({ withdrawal: w })}>Pay</Button>
            </li>
          ))}</ul>
        )}
      </section>
      {data.problems.length > 0 && (
        <section>
          <h2 className="text-lg">Reported problems</h2>
          <ul className="mt-1 divide-y divide-line">{data.problems.map((x) => (
            <li key={x.id} className={row}>
              <div className={main}><p className="font-semibold">{x.title}</p><p className="text-sm text-ink-2">{x.buyer?.name} paid {x.seller?.name} · {x.problem}</p></div>
              <span className="font-semibold tabular-nums">{money(x.amount)}</span>
              <div className="flex gap-2"><Button size="sm" look="outline" onClick={() => show({ payment: x, action: 'refund' })}>Refund buyer</Button><Button size="sm" look="outline" onClick={() => show({ payment: x, action: 'release' })}>Pay seller</Button></div>
            </li>
          ))}</ul>
        </section>
      )}
      <section>
        <h2 className="text-lg">Latest payments</h2>
        {!data.recent.length ? <Empty title="No payments yet">Payments show up here as soon as someone buys or books.</Empty> : (
          <ul className="mt-1 divide-y divide-line">{data.recent.map((x) => (
            <li key={x.id} className={row}>
              <div className={main}><p className="font-semibold">{x.title}</p><p className="text-sm text-ink-2">{x.buyer?.name} paid {x.seller?.name} · {dateTime(x.at)}</p></div>
              <span className="font-semibold tabular-nums">{money(x.amount)}</span><Status value={STATE[x.status][0]} label={STATE[x.status][1]} />
            </li>
          ))}</ul>
        )}
      </section>
      <Sheet open={!!sheet} onClose={() => setSheet(null)} title={last?.withdrawal ? 'Pay a withdrawal' : last?.action === 'refund' ? 'Refund the buyer?' : 'Pay the seller?'}
        footer={p && <><Button look="outline" onClick={() => setSheet(null)}>Back</Button><Button className="flex-1" busy={isLoading} onClick={async () => { if (await act(decide({ id: p.id, action: last.action }), last.action === 'refund' ? 'Refunded.' : 'Released to the seller.')) setSheet(null) }}>{last.action === 'refund' ? `Refund ${money(p.amount)}` : `Release ${money(p.amount)}`}</Button></>}>
        {pay ? <Deal w={pay} onClose={() => setSheet(null)} /> : p && <p className="text-ink-2">{money(p.amount)} goes to {last.action === 'refund' ? `${p.buyer?.name}'s` : `${p.seller?.name}'s`} wallet. This can't be undone. Read their conversation or contact both before you decide.</p>}
      </Sheet>
    </div>
  )
}
