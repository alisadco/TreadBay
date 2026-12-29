import { useEffect, useState } from 'react'
import { adminApi } from '../api'
import ask from '../components/ask'
import { dayFromNow, endOfDay, lastDay, shortDate } from '../components/dates'
import { Field } from '../components/fields'
import AccessFields from './AccessFields'
import CopyButton from './CopyButton'
import { accessProblem, accessRequest, codeGives, newAccess } from './access'

const STATUS = { UNUSED: ['Unused', 'new'], USED: ['Used', 'good'], EXPIRED: ['Expired', 'off'], CANCELLED: ['Cancelled', 'off'] }

export default function Codes() {
  const [codes, setCodes] = useState(null)
  const [access, setAccess] = useState(newAccess)
  const [madeFor, setMadeFor] = useState('')
  const [useBy, setUseBy] = useState('')
  const [made, setMade] = useState(null)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    adminApi.codes().then(setCodes).catch((e) => setError(e.message))
  }, [])

  async function run(task) {
    setBusy(true)
    setError('')
    try {
      await task()
      setCodes(await adminApi.codes())
    } catch (e) {
      setError(e.message)
    }
    setBusy(false)
  }

  function create(e) {
    e.preventDefault()
    const problem = accessProblem(access) || (useBy && useBy < dayFromNow(0) ? 'Choose a use-by date that hasn’t passed.' : '')
    if (problem) return setError(problem)
    run(async () => {
      setMade(await adminApi.makeCode({ access: accessRequest(access), madeFor: madeFor.trim(), useBy: useBy ? endOfDay(useBy) : null }))
      setMadeFor('')
    })
  }

  const cancel = (code) => ask(`Cancel ${code.code}? It can’t be used after that.`, 'Cancel code', () => run(async () => {
    await adminApi.cancelCode(code.id)
    if (made?.id === code.id) setMade(null)
  }))

  return (
    <>
      <form className="box" noValidate onSubmit={create}>
        <h3>New code</h3>
        <AccessFields value={access} onChange={setAccess} />
        <div className="row">
          <Field label="Who it’s for" placeholder="Shop name, so you remember" maxLength={120} value={madeFor} set={setMadeFor} />
          <Field label="Use code by (optional)" type="date" min={dayFromNow(0)} value={useBy} set={setUseBy} />
          <button className="btn-primary" disabled={busy}>Create code</button>
        </div>
        <small>Each code works once, for one shop. Trial days are counted from when it’s used.</small>
        {error && <p role="alert">{error}</p>}
        {made && (
          <div className="made" role="status">
            <strong className="code">{made.code}</strong>
            <span>{codeGives(made)}{made.madeFor && `, for ${made.madeFor}`}</span>
            <CopyButton key={made.id} text={made.code} />
          </div>
        )}
      </form>
      <section className="box">
        <h3>Codes{codes && ` (${codes.length})`}</h3>
        {codes?.length === 0 && <p className="empty">No codes yet.</p>}
        {codes?.map((c) => (
          <div className="admin-row" key={c.id}>
            <div className="summary"><strong className="code">{c.code}</strong><span>{c.madeFor || 'No name'}</span></div>
            <span>{codeGives(c)}</span>
            <div>
              <span className={`badge ${STATUS[c.status][1]}`}>{STATUS[c.status][0]}</span>
              {c.usedBy && <small>by {c.usedBy}, {shortDate(c.usedAt)}</small>}
              {c.status === 'UNUSED' && c.useBy && <small>use by {lastDay(c.useBy)}</small>}
            </div>
            <div className="actions">
              {c.status === 'UNUSED' && <>
                <CopyButton text={c.code} label={`Copy ${c.code}`} />
                <button className="btn-danger" type="button" aria-label={`Cancel ${c.code}`} disabled={busy} onClick={() => cancel(c)}>Cancel</button>
              </>}
            </div>
          </div>
        ))}
      </section>
    </>
  )
}
