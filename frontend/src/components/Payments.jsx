import { useEffect, useState } from 'react'
import ask from './ask'
import { money } from './money'
import { paymentProblem } from './validate'

const paidIn = (payments) => payments.reduce((sum, p) => sum + Number(p.amount), 0)

export default function Payments({ api, ticketId, total, latestPaid, beforePay, onLoad, onChange }) {
  const [payments, setPayments] = useState([])
  const [method, setMethod] = useState('CARD')
  const [typed, setTyped] = useState(null) // the amount typed, and the balance it was for
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const paid = paidIn(payments)
  const balance = Math.max(0, Math.round((total - paid) * 100) / 100)

  useEffect(() => {
    api.payments(ticketId).then((list) => { setPayments(list); onLoad(paidIn(list)) }).catch((e) => setError(e.message))
  }, [latestPaid]) // someone else may take a payment while this is open

  // starts at what is still owed; it can be lowered to take a deposit
  const amount = typed?.balance === balance ? typed.amount : balance ? balance.toFixed(2) : ''

  async function change(task) {
    setBusy(true)
    setError('')
    try {
      await task()
      const list = await api.payments(ticketId)
      setPayments(list)
      setTyped(null)
      onChange(paidIn(list))
    } catch (e) {
      setError(e.message)
    }
    setBusy(false)
  }

  const record = () => {
    const problem = paymentProblem(amount, balance)
    if (problem) return setError(problem)
    change(async () => {
      await beforePay() // the saved total must match what is on screen
      await api.addPayment(ticketId, { method, amount: Number(amount) })
    })
  }

  const status = total > 0 && balance === 0 ? 'Paid in full'
    : paid > 0 ? `Deposit paid: ${money(paid)}, ${money(balance)} due` : 'Unpaid'

  return (
    <section className="box payments">
      <div className="bar"><h3>Payment</h3><span className={total > 0 && balance === 0 ? 'badge good' : 'badge'}>{status}</span></div>
      {payments.map((p) => (
        <div key={p.id} className="list-row">
          <span>{p.date}, {p.method === 'CARD' ? 'Card' : 'Cash'}, {money(p.amount)}</span>
          <button className="btn-small btn-danger" type="button" disabled={busy} onClick={() => ask('Remove this payment record?', 'Remove',
            () => change(() => api.removePayment(ticketId, p.id)))}>Remove</button>
        </div>
      ))}
      {balance > 0 && (<>
        <div className="row">
          <label>Method
            <select value={method} onChange={(e) => setMethod(e.target.value)}>
              <option value="CARD">Card</option>
              <option value="CASH">Cash</option>
            </select>
          </label>
          <label>Amount ($)
            <input type="number" min="0.01" step="0.01" value={amount} onChange={(e) => setTyped({ balance, amount: e.target.value })} />
          </label>
        </div>
          <button className="btn-money" type="button" disabled={busy} onClick={record}>Record payment</button>
      </>)}
      {error && <p role="alert">{error}</p>}
    </section>
  )
}
