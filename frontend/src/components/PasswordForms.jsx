import { useState } from 'react'
import { forgotPassword, resetPassword } from '../api'
import { Field } from './fields'
import Icon from './Icon'
import { emailProblem, passwordProblem } from './validate'

// one field, one button, and a message once it worked
function OneField({ title, about, label, action, problem, send, done, back, backLabel, ...props }) {
  const [value, setValue] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [sent, setSent] = useState(false)

  async function submit(e) {
    e.preventDefault()
    const wrong = problem(value)
    setError(wrong)
    if (wrong) return
    setBusy(true)
    try {
      await send(value)
      setSent(true)
    } catch (e) {
      setError(e.message)
    }
    setBusy(false)
  }

  return (
    <main className="welcome">
      <h1><Icon name="tire" />TreadBay</h1>
      <form className="box auth" noValidate onSubmit={submit}>
        <h2>{title}</h2>
        {sent ? <p role="status">{done}</p> : <>
          <p>{about}</p>
          <Field label={label} autoFocus value={value} set={setValue} {...props} />
          {error && <p role="alert">{error}</p>}
          <button className="btn-primary" disabled={busy}>{busy ? 'Please wait…' : action}</button>
        </>}
        <button type="button" className="link" onClick={back}>{backLabel}</button>
      </form>
    </main>
  )
}

export const ForgotPassword = ({ onBack }) => (
  <OneField title="Forgot your password?" about="Enter your email and we’ll send you a link to choose a new one."
    label="Email" type="email" autoComplete="email" action="Send link" problem={emailProblem} send={(email) => forgotPassword(email.trim())}
    done="If that email has an account, a link is on its way. It works for one hour. Check your spam folder too."
    back={onBack} backLabel="Back to log in" />
)

export const ResetPassword = ({ token, onDone }) => (
  <OneField title="Choose a new password" about="Use 8 or more characters. You’ll be logged out everywhere else."
    label="New password" type="password" autoComplete="new-password" maxLength={72} action="Save password" problem={passwordProblem}
    send={(password) => resetPassword(token, password)} done="Your new password is saved. Log in with it to continue."
    back={onDone} backLabel="Go to log in" />
)
