import { useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { api } from '../../api/endpoints'
import { errorText } from '../../api/client'
import { Button, Input } from '../../components/ui'
import { useMeta } from '../../lib/hooks'
import { AuthPage, emailOk, OtpStep, Problem, useEnter } from './parts'

export default function Forgot() {
  const { state } = useLocation()
  const enter = useEnter()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [tried, setTried] = useState(false)
  const [problem, setProblem] = useState('')
  const [otp, setOtp] = useState(null)
  const [forgot, { isLoading }] = api.useForgotMutation()
  const [reset] = api.useResetPasswordMutation()
  useMeta('Reset your password')
  const submit = async (e) => {
    e.preventDefault()
    setTried(true)
    setProblem('')
    if (!emailOk(email)) return
    try { setOtp(await forgot({ email }).unwrap()) } catch (x) { setProblem(errorText(x)) }
  }
  if (otp) return (
    <AuthPage title="Set a new password">
      <OtpStep sent={otp} purpose="reset" submitLabel="Save and log in" back={() => setOtp(null)}
        onSubmit={async (code) => {
          if (password.length < 8) throw { status: 422, data: { message: 'Use at least 8 characters for the new password.' } }
          enter(await reset({ email: otp.email, code, password }).unwrap(), 'Password changed.')
        }}>
        <Input label="New password" type="password" autoComplete="new-password" hint="At least 8 characters" value={password} onChange={(e) => setPassword(e.target.value)} />
      </OtpStep>
    </AuthPage>
  )
  return (
    <AuthPage title="Reset your password" note="We'll email you a code if this address has an account." foot={<Link to="/login" state={state} className="font-semibold text-ink underline underline-offset-4">Back to log in</Link>}>
      <form noValidate onSubmit={submit} className="space-y-4">
        <Input label="Email" type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} error={tried && !emailOk(email) ? 'Enter a valid email address.' : ''} />
        <Problem>{problem}</Problem>
        <Button type="submit" className="w-full" busy={isLoading}>Email me a code</Button>
      </form>
    </AuthPage>
  )
}
