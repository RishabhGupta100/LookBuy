import { useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { useSelector } from 'react-redux'
import { api } from '../../api/endpoints'
import { errorText } from '../../api/client'
import UniversityField from '../../components/UniversityField'
import { Button, Input } from '../../components/ui'
import { useMeta } from '../../lib/hooks'
import { useSection } from '../../lib/section'
import { useSite } from '../../lib/useSite'
import { AuthPage, emailOk, OtpStep, Problem, useEnter } from './parts'

export default function Register() {
  const { state } = useLocation()
  const enter = useEnter()
  const { signupsOpen } = useSite()
  const picked = useSelector((s) => s.session.university)
  const campus = useSection() === 'campus' // Spaces never asks for a university
  const [f, setF] = useState({ name: '', email: '', phone: '', university: picked, password: '' })
  const [tried, setTried] = useState(false)
  const [problem, setProblem] = useState('')
  const [otp, setOtp] = useState(null)
  const [register, { isLoading }] = api.useRegisterMutation()
  const [verify] = api.useVerifyOtpMutation()
  useMeta('Create an account')

  const errs = {
    name: f.name.trim().length < 2 && 'Enter your name.',
    email: !emailOk(f.email) && 'Enter a valid email address.',
    phone: !/^(\+?91)?[6-9]\d{9}$/.test(f.phone.replace(/[\s-]/g, '')) && 'Enter a 10-digit mobile number.',
    password: f.password.length < 8 && 'Use at least 8 characters.',
  }
  const field = (k) => ({ value: f[k], onChange: (e) => setF({ ...f, [k]: e.target.value }), error: (tried && errs[k]) || '' })
  const submit = async (e) => {
    e.preventDefault()
    setTried(true)
    setProblem('')
    if (Object.values(errs).some(Boolean)) return
    try { setOtp(await register({ ...f, university: campus ? f.university : null }).unwrap()) } catch (x) { setProblem(errorText(x)) }
  }
  if (!signupsOpen && !otp) return <AuthPage title="Sign-ups are paused" note="We aren't taking new accounts right now. Please try again later." foot={<>Have an account? <Link to="/login" state={state} className="font-semibold text-ink underline underline-offset-4">Log in</Link></>} />
  if (otp) return <AuthPage title="Check your email"><OtpStep sent={otp} purpose="verify" submitLabel="Verify email" back={() => setOtp(null)} onSubmit={async (code) => enter(await verify({ email: otp.email, code }).unwrap(), 'Welcome to LookBuy.')} /></AuthPage>
  return (
    <AuthPage title="Create an account" note="One account for Campus and Spaces." foot={<>Have an account? <Link to="/login" state={state} className="font-semibold text-ink underline underline-offset-4">Log in</Link></>}>
      <form noValidate onSubmit={submit} className="space-y-4">
        <Input label="Full name" autoComplete="name" {...field('name')} />
        <Input label="Email" type="email" autoComplete="email" {...field('email')} />
        <Input label="Mobile number" type="tel" autoComplete="tel" {...field('phone')} />
        {campus && <UniversityField label="University (optional)" value={f.university} onChange={(u) => setF((s) => ({ ...s, university: u?.id ?? null }))} hint="You can also choose it later, when you sell something." />}
        <Input label="Password" type="password" autoComplete="new-password" hint={tried && errs.password ? '' : 'At least 8 characters'} {...field('password')} />
        <Problem>{problem}</Problem>
        <Button type="submit" className="w-full" busy={isLoading}>Email me a code</Button>
        <p className="text-sm text-ink-2">By creating an account you agree to the <Link to="/terms" className="underline underline-offset-4">terms</Link> and <Link to="/privacy" className="underline underline-offset-4">privacy</Link> pages.</p>
      </form>
    </AuthPage>
  )
}
