import { useState } from 'react'
import { useDispatch } from 'react-redux'
import { useNavigate } from 'react-router-dom'
import { api } from '../api/endpoints'
import { money } from '../lib/format'
import { usePay } from '../lib/usePay'
import { useSite } from '../lib/useSite'
import { toast } from '../store'
import { useGate } from './Detail'
import { Button, cx, Sheet } from './ui'

export const TestNote = () => <p className="rounded-control bg-sun-soft px-4 py-3 text-sm">Test mode. No real money moves.</p>

function Choice({ on, disabled, onPick, title, note }) {
  return (
    <button type="button" role="radio" aria-checked={on} disabled={disabled} onClick={onPick} className={cx('flex min-h-16 w-full items-center gap-4 rounded-control border px-4 py-3 text-left transition-colors disabled:opacity-55', on ? 'border-ink shadow-[inset_0_0_0_1px_var(--color-ink)]' : 'border-line enabled:hover:border-ink')}>
      <span aria-hidden className={cx('size-5 shrink-0 rounded-full border transition-[border-width]', on ? 'border-[6px] border-ink' : 'border-ink-3')} />
      <span><span className="block font-semibold">{title}</span><span className="block text-sm text-ink-2">{note}</span></span>
    </button>
  )
}

/** Pays for an item or a confirmed booking, then opens the conversation with the seller. */
export default function PayButton({ purpose, id, title, amount, children, ...button }) {
  const [open, setOpen] = useState(false)
  const [picked, setPicked] = useState(null)
  const { data: wallet } = api.useWalletQuery({ limit: 10 }, { skip: !open })
  const { payments } = useSite()
  const { pay, busy, problem, clear } = usePay()
  const gate = useGate()
  const nav = useNavigate()
  const dispatch = useDispatch()
  const enough = (wallet?.balance ?? 0) >= amount
  const method = picked === 'wallet' && enough ? 'wallet' : 'razorpay'
  const submit = async () => {
    const done = await pay({ purpose, id, method })
    if (!done) return
    setOpen(false)
    if (done.status === 'refunded') { dispatch(toast('Someone was faster. Your money is in your wallet.', 'bad')); return nav('/account/wallet') }
    dispatch(toast('Paid. The seller has been told.'))
    nav(done.chat ? `/messages/${done.chat}` : '/account/wallet')
  }
  return (
    <>
      <Button {...button} onClick={gate(() => { clear(); setPicked(null); setOpen(true) })}>{children}</Button>
      <Sheet open={open} onClose={() => !busy && setOpen(false)} title={`Pay ${money(amount)}`} footer={<Button className="flex-1" busy={busy} onClick={submit}>Pay {money(amount)}</Button>}>
        <div className="space-y-5">
          <p className="text-ink-2">{title}</p>
          <div role="radiogroup" aria-label="Pay with" className="space-y-2">
            <Choice on={method === 'razorpay'} onPick={() => setPicked('razorpay')} title="UPI, card or net banking" note="Opens Razorpay's payment window" />
            <Choice on={method === 'wallet'} disabled={!enough} onPick={() => setPicked('wallet')} title="LookBuy wallet" note={wallet ? `${money(wallet.balance)} available` : 'Checking your balance'} />
          </div>
          <p className="text-sm text-ink-2">{purpose === 'product'
            ? 'We hold the money until you say you received the item, or for 3 days. If something is wrong, report it in your wallet before then.'
            : 'We hold the money until a day after your booking ends. If something is wrong, report it in your wallet before then.'}</p>
          {payments.test && <TestNote />}
          {problem && <p role="alert" className="text-sm text-bad">{problem}</p>}
        </div>
      </Sheet>
    </>
  )
}
