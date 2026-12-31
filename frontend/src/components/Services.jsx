import { useEffect, useRef, useState } from 'react'
import ask from './ask'
import Icon from './Icon'
import { ticketApi } from '../api'
import Items from './Items'
import { money, sum } from './money'
import { cleanItems } from './lineMath'
import { MAX_CATALOG, firstError, serviceErrors } from './validate'

const newKey = () => Date.now() // tells rows apart on screen; never saved

export default function Services({ shopId }) {
  const [rows, setRows] = useState(null)
  const [stock, setStock] = useState([])
  const [query, setQuery] = useState('')
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')
  const api = ticketApi(shopId)
  const latest = useRef(null)
  const saving = useRef(Promise.resolve())

  useEffect(() => {
    Promise.all([api.services(), api.inventory()]).then(([services, parts]) => {
      setStock(parts)
      setRows(services.map((s, key) => ({ key, name: s.name, items: JSON.parse(s.items), open: false })))
    }).catch((e) => setError(e.message))
  }, [shopId])

  // every change saves itself; saves run one at a time and only the newest list is sent
  function change(next) {
    setRows(next)
    latest.current = next
    saving.current = saving.current.then(async () => {
      if (latest.current !== next) return
      const named = next.filter((r) => r.name.trim())
      const problem = named.map((r) => firstError(serviceErrors(r))).find(Boolean)
      if (problem) throw new Error(`Not saved yet. ${problem}`)
      await api.saveServices(named.map((r) => ({ name: r.name, items: JSON.stringify(cleanItems(r.items)) })))
      setError('')
      setMessage(named.length < next.length ? 'A service without a name is not saved yet.' : 'Saved.')
    }).catch((e) => { setMessage(''); setError(e.message) })
  }
  const edit = (key, changes) => change(rows.map((r) => (r.key === key ? { ...r, ...changes } : r)))
  const toggle = (key) => setRows(rows.map((r) => (r.key === key ? { ...r, open: !r.open } : r)))

  function remove(row) {
    const drop = () => change(rows.filter((r) => r.key !== row.key))
    if (!row.name.trim() && row.items.length === 0) return drop() // nothing to lose
    ask(`Delete ${row.name.trim() || 'this service'}?`, 'Delete', drop)
  }

  if (!rows) return error ? <p role="alert">{error}</p> : <p className="empty">Loading…</p>

  const shown = rows.filter((r) => r.name.toLowerCase().includes(query.toLowerCase().trim()))

  return (
    <div className="stack">
      <div className="bar">
        <div className="search grow">
          <Icon name="search" size={18} />
          <input type="search" aria-label="Search service" placeholder="Search services" maxLength={100} value={query}
            onChange={(e) => setQuery(e.target.value)} />
        </div>
        <button className="btn-primary" type="button" disabled={rows.length >= MAX_CATALOG} onClick={() => {
          setQuery('')
          change([{ key: newKey(), name: '', items: [], open: true }, ...rows])
        }}>New service</button>
      </div>
      {error && <p role="alert">{error}</p>}
      {message && <p role="status">{message}</p>}
      <div className="stack">
        {shown.map((r) => (
          <div key={r.key} className="service-card">
            <div className="bar">
              <input aria-label="Service name" placeholder="Service name" maxLength={200} value={r.name}
                onChange={(e) => edit(r.key, { name: e.target.value })} />
              <span className="amount">{money(sum(r.items))}</span>
              <button className="btn-icon" type="button" aria-label={r.open ? 'Collapse' : 'Expand'} aria-expanded={r.open}
                onClick={() => toggle(r.key)}><Icon name={r.open ? 'close' : 'open'} /></button>
            </div>
            {r.open && (
              <>
                <Items items={r.items} stock={stock} onChange={(items) => edit(r.key, { items })} />
                <div className="bar">
                <button type="button" disabled={rows.length >= MAX_CATALOG} onClick={() => {
                  // the copy goes right below, opened, ready to rename
                  const copy = { key: newKey(), open: true, name: `${r.name.slice(0, 193)} (copy)`,
                    items: r.items.map((item) => ({ ...item })) }
                  change(rows.flatMap((x) => (x.key === r.key ? [{ ...x, open: false }, copy] : [x])))
                }}>Duplicate service</button>
                <button className="btn-danger" type="button" onClick={() => remove(r)}>Delete service</button>
                </div>
              </>
            )}
          </div>
        ))}
        {rows.length === 0 && <p className="empty">No services yet. Add the jobs you do often, with their parts and labor.</p>}
        {rows.length > 0 && shown.length === 0 && <p className="empty">No services match.</p>}
      </div>
    </div>
  )
}
