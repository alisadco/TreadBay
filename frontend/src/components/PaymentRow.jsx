import { useState } from 'react'
import { money } from './money'
import { leftOf } from './paymentMath'
import { paymentProblem } from './validate'

const METHODS = { CARD: 'Card', CASH: 'Cash' }
const when = (at) => new Date(at).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' })

/** One payment or refund with who recorded it. onRefund and onVoid return whether it worked. */
export default function PaymentRow({ payment, payments, busy, canManage, onRefund, onVoid }) {
  const [form, setForm] = useState(null) // { kind, method, amount, reason }
  const [error, setError] = useState('')
  const refund = Boolean(payment.refundOf)
  const left = leftOf(payment, payments)
  const voidable = refund || left === Number(payment.amount) // a payment with a refund has to stay
  const what = refund ? 'refund' : 'payment'

  const open = (kind) => { setError(''); setForm({ kind, method: payment.method, amount: left.toFixed(2), reason: '' }) }
  const set = (key) => (e) => setForm({ ...form, [key]: e.target.value })

  async function submit(e) {
    e.preventDefault()
    const reason = form.reason.trim()
    const problem = (form.kind === 'refund' && paymentProblem(form.amount, left)) || (!reason && 'Say why, for the payment history.')
    setError(problem || '')
    if (problem) return
    const worked = form.kind === 'refund'
      ? await onRefund({ method: form.method, amount: Number(form.amount), reason }) : await onVoid(reason)
    if (worked) setForm(null)
  }

  return (
    <div className="payment">
      <div className="list-row">
        <span className={payment.voided ? 'voided' : undefined}>{payment.date}, {refund && 'Refund, '}{METHODS[payment.method]}, {money(payment.amount)}</span>
        {canManage && !payment.voided && !form && (<>
          {!refund && left > 0 && <button className="btn-small" type="button" disabled={busy} onClick={() => open('refund')}>Refund</button>}
          {voidable && <button className="btn-small btn-danger" type="button" disabled={busy} onClick={() => open('void')}>Void</button>}
        </>)}
      </div>
      {payment.by && <small>{refund ? 'Refunded' : 'Taken'} by {payment.by}, {when(payment.at)}{payment.reason && `: ${payment.reason}`}</small>}
      {payment.voided && <small>Voided by {payment.voided.by}, {when(payment.voided.at)}: {payment.voided.reason}</small>}
      {form && (
        <form className="stack" noValidate onSubmit={submit}>
          <small>{form.kind === 'refund' ? 'This only records the refund. Give the money back yourself, in cash or on your card machine.'
            : `Void a ${what} that was entered by mistake. It stays in the history but no longer counts.`}</small>
          {form.kind === 'refund' && (
            <div className="row">
              <label>Refund by
                <select value={form.method} onChange={set('method')}>
                  <option value="CARD">Card</option>
                  <option value="CASH">Cash</option>
                </select>
              </label>
              <label>Refund ($)
                <input type="number" min="0.01" step="0.01" value={form.amount} onChange={set('amount')} />
              </label>
            </div>
          )}
          <label>Reason
            <input autoFocus maxLength={200} value={form.reason} onChange={set('reason')} />
          </label>
          {error && <p role="alert">{error}</p>}
          <div className="bar">
            <button className="btn-danger" type="submit" disabled={busy}>{form.kind === 'refund' ? 'Record refund' : `Void ${what}`}</button>
            <button type="button" onClick={() => setForm(null)}>Cancel</button>
          </div>
        </form>
      )}
    </div>
  )
}
