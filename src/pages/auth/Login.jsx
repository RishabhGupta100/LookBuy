import { useState } from 'react'
import { Link, Navigate, useLocation } from 'react-router-dom'
import { api } from '../../api/endpoints'
import { errorText, IS_DEMO } from '../../api/client'
import { Button, Input } from '../../components/ui'
import { useMeta } from '../../lib/hooks'
import { useMe } from '../../store'
import { AuthPage, emailOk, OtpStep, Problem, useEnter, useLanding } from './parts'

export default function Login() {
  const { state } = useLocation()
  const { me } = useMe()
  const enter = useEnter()
  const landing = useLanding()
  const [f, setF] = useState({ email: '', password: '' })
  const [tried, setTried] = useState(false)
  const [problem, setProblem] = useState('')
  const [otp, setOtp] = useState(null)
  const [login, { isLoading }] = api.useLoginMutation()
  const [demo] = api.useDemoLoginMutation()
  const [verify] = api.useVerifyOtpMutation()
  useMeta('Log in')
  if (me) return <Navigate to={landing(me)} replace />

  const set = (k) => (e) => setF({ ...f, [k]: e.target.value })
  const submit = async (e) => {
    e.preventDefault()
    setTried(true)
    setProblem('')
    if (!emailOk(f.email) || !f.password) return
    try {
      const r = await login(f).unwrap()
      if (r.needsOtp) setOtp(r)
      else enter(r)
    } catch (x) { setProblem(errorText(x)) }
  }
  if (otp) return <AuthPage title="Check your email"><OtpStep sent={otp} purpose="verify" submitLabel="Verify and log in" back={() => setOtp(null)} onSubmit={async (code) => enter(await verify({ email: otp.email, code }).unwrap())} /></AuthPage>
  return (
    <AuthPage title="Log in" note={state?.from ? 'Log in to continue. You will come straight back.' : 'One account for Campus and Spaces.'} foot={<>New here? <Link to="/register" state={state} className="font-semibold text-ink underline underline-offset-4">Create an account</Link></>}>
      <form noValidate onSubmit={submit} className="space-y-4">
        <Input label="Email" type="email" autoComplete="email" value={f.email} onChange={set('email')} error={tried && !emailOk(f.email) ? 'Enter a valid email address.' : ''} />
        <Input label="Password" type="password" autoComplete="current-password" value={f.password} onChange={set('password')} error={tried && !f.password ? 'Enter your password.' : ''} />
        <Problem>{problem}</Problem>
        <Button type="submit" className="w-full" busy={isLoading}>Log in</Button>
        <Link to="/forgot" state={state} className="inline-flex min-h-11 items-center text-sm font-medium underline underline-offset-4">Forgot your password?</Link>
      </form>
      {IS_DEMO && (
        <div className="mt-6 border-t border-line pt-6">
          <p className="mb-3 text-sm text-ink-2">Demo version: look around without signing up.</p>
          <div className="grid grid-cols-2 gap-3">
            <Button look="outline" onClick={async () => enter(await demo({ role: 'user' }).unwrap())}>As a student</Button>
            <Button look="outline" onClick={async () => enter(await demo({ role: 'admin' }).unwrap())}>As an admin</Button>
          </div>
        </div>
      )}
    </AuthPage>
  )
}
