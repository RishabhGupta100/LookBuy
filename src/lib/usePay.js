import { useState } from 'react'
import { api } from '../api/endpoints'
import { errorText } from '../api/client'
import { checkout } from './razorpay'

/** Runs one payment from start to finish. `pay` gives back the result, or null if it didn't happen. */
export function usePay() {
  const [start] = api.useStartPaymentMutation()
  const [verify] = api.useVerifyPaymentMutation()
  const [busy, setBusy] = useState(false)
  const [problem, setProblem] = useState('')
  const pay = async (body) => {
    setBusy(true)
    setProblem('')
    let paid = false
    try {
      const p = await start(body).unwrap()
      if (p.done) return p
      const got = await checkout(p)
      if (!got) return null
      paid = true
      return await verify({ id: p.id, ...got }).unwrap()
    } catch (e) {
      // Once the money has left, never say it failed: the server checks again by itself.
      setProblem(paid ? "Your payment is being confirmed. Don't pay again. It shows up in your wallet page within 10 minutes." : e.status || e.data ? errorText(e) : e.message ?? errorText(e))
      return null
    } finally { setBusy(false) }
  }
  return { pay, busy, problem, clear: () => setProblem('') }
}
