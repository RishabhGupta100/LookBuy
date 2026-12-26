import { useEffect, useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { useDispatch, useSelector } from 'react-redux'
import { api } from '../../api/endpoints'
import { errorText } from '../../api/client'
import OtpInput from '../../components/ui/OtpInput'
import { Button } from '../../components/ui'
import { useSectionHome } from '../../lib/section'
import { signIn, toast } from '../../store'

export function AuthPage({ title, note, children, foot }) {
  return (
    <div className="mx-auto max-w-md px-4 pt-10 md:pt-20">
      <h1 className="text-2xl md:text-3xl">{title}</h1>
      {note && <p className="mt-2 text-ink-2">{note}</p>}
      <div className="mt-8">{children}</div>
      {foot && <p className="mt-8 text-ink-2">{foot}</p>}
    </div>
  )
}
export const Problem = ({ children }) => children ? <p role="alert" className="rounded-control bg-bad-soft px-4 py-3 text-sm text-bad">{children}</p> : null
export const emailOk = (e) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e.trim())

/** Where to go after logging in: back to what they were doing, or the start of their section. */
export function useLanding() {
  const { state } = useLocation()
  const { section, university } = useSelector((s) => s.session)
  const home = useSectionHome()
  return (user) => state?.from ?? (user.role !== 'user' ? '/admin' : !section ? '/' : section === 'campus' && !university && user.university ? `/campus/${user.university}` : home(section))
}

/** Signs in, then returns to wherever the person was headed. */
export function useEnter() {
  const dispatch = useDispatch()
  const nav = useNavigate()
  const landing = useLanding()
  return ({ token, user }, text) => {
    dispatch(signIn(token))
    if (text) dispatch(toast(text))
    nav(landing(user), { replace: true })
  }
}

/** Code entry with a resend countdown. `sent` is the reply from the call that emailed the code. */
export function OtpStep({ sent, purpose, onSubmit, submitLabel, children, back }) {
  const [code, setCode] = useState('')
  const [problem, setProblem] = useState('')
  const [busy, setBusy] = useState(false)
  const [info, setInfo] = useState(sent)
  const [left, setLeft] = useState(sent.resendIn ?? 30)
  const [resend] = api.useResendOtpMutation()
  useEffect(() => {
    if (left <= 0) return
    const t = setTimeout(() => setLeft(left - 1), 1000)
    return () => clearTimeout(t)
  }, [left])

  const submit = async (value = code) => {
    if (value.length < 6 || busy) return
    setBusy(true)
    setProblem('')
    try { await onSubmit(value) } catch (e) { setProblem(errorText(e)); setCode('') }
    setBusy(false)
  }
  const again = async () => {
    try {
      const r = await resend({ email: sent.email, purpose }).unwrap()
      setInfo(r); setLeft(r.resendIn); setCode(''); setProblem('')
    } catch (e) { setProblem(errorText(e)) }
  }
  return (
    <form onSubmit={(e) => { e.preventDefault(); submit() }} className="space-y-5">
      {info.inLog
        ? <p className="text-ink-2">Email isn't set up yet, so your 6-digit code is in the server log. On Render, open the service and choose Logs. It works for 5 minutes.</p>
        : <p className="text-ink-2">We sent a 6-digit code to <strong className="font-semibold text-ink">{sent.email}</strong>. It works for 5 minutes.</p>}
      <OtpInput key={problem} value={code} onChange={setCode} onComplete={children ? undefined : submit} error={problem} disabled={busy} />
      {info.devCode && <p className="rounded-control bg-sun-soft px-4 py-3 text-sm">Demo mode doesn't send email. Your code is <strong className="tabular-nums">{info.devCode}</strong>.</p>}
      {children}
      <Problem>{problem}</Problem>
      <Button type="submit" className="w-full" busy={busy} disabled={code.length < 6}>{submitLabel}</Button>
      <div className="flex justify-between text-sm">
        <button type="button" onClick={back} className="min-h-11 font-medium underline underline-offset-4">Change email</button>
        <button type="button" onClick={again} disabled={left > 0} className="min-h-11 font-medium tabular-nums underline underline-offset-4 disabled:text-ink-2 disabled:no-underline">{left > 0 ? `Send again in ${left}s` : 'Send the code again'}</button>
      </div>
    </form>
  )
}
