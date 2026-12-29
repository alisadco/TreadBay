import { useState } from 'react'
import { ticketApi } from '../api'
import { Field } from './fields'
import { registrationProblem } from './validate'

/** Where a shop's owner enters another registration code. */
export default function RedeemCode({ shopId, onChanged }) {
  const [code, setCode] = useState(null) // null until they ask to enter one
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  async function use(e) {
    e.preventDefault()
    const problem = registrationProblem(code)
    setError(problem)
    if (problem) return
    setBusy(true)
    try {
      await ticketApi(shopId).redeemCode(code)
      setCode(null)
      await onChanged()
    } catch (e) {
      setError(e.message)
    }
    setBusy(false)
  }

  if (code === null) return <button type="button" onClick={() => setCode('')}>Enter a code</button>
  return (
    <form className="bar redeem" noValidate onSubmit={use}>
      <Field label="Registration code" autoFocus autoComplete="off" maxLength={40} value={code} set={setCode} error={error} />
      <button className="btn-primary" disabled={busy}>Use code</button>
      <button type="button" onClick={() => { setCode(null); setError('') }}>Cancel</button>
    </form>
  )
}
