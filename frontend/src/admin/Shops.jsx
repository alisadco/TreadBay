import { useEffect, useState } from 'react'
import { adminApi } from '../api'
import ask from '../components/ask'
import { shortDate } from '../components/dates'
import Window, { WindowHead } from '../components/Window'
import { ROLES } from '../components/roles'
import AccessFields from './AccessFields'
import CopyButton from './CopyButton'
import { accessProblem, accessRequest, newAccess, shopAccess } from './access'

function AccessBadge({ shop }) {
  const [words, color] = shopAccess(shop)
  return <span className={`badge ${color}`}>{words}</span>
}

/** One shop: its owners, its access, and the admin's own notes about it. */
function ShopWindow({ shop, onChanged, onClose }) {
  const [notes, setNotes] = useState(null)
  const [draft, setDraft] = useState('')
  const [access, setAccess] = useState(null) // null until they ask to change it
  const [reset, setReset] = useState(null) // a password link that was just made
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    adminApi.notes(shop.id).then(setNotes).catch((e) => setError(e.message))
  }, [shop.id])

  async function run(task) {
    setBusy(true)
    setError('')
    try {
      await task()
      setNotes(await adminApi.notes(shop.id))
      await onChanged()
    } catch (e) {
      setError(e.message)
    }
    setBusy(false)
  }

  function saveAccess(e) {
    e.preventDefault()
    const problem = accessProblem(access)
    if (problem) return setError(problem)
    run(async () => {
      await adminApi.setAccess(shop.id, accessRequest(access))
      setAccess(null)
    })
  }

  const turnOff = () => ask(`Turn off ${shop.name}? Nobody there can see or change anything until you turn it back on or they enter a new code. Nothing is deleted.`, 'Turn off',
    () => run(() => adminApi.turn(shop.id, true)))

  const makeLink = (person) => ask(`Make a password reset link for ${person.name}? Only send it to them: whoever opens it can take over the account.`,
    'Make link', () => run(async () => setReset({ person, link: (await adminApi.resetLink(shop.id, person.id)).link })))

  function addNote(e) {
    e.preventDefault()
    if (!draft.trim()) return
    run(async () => {
      await adminApi.addNote(shop.id, draft.trim())
      setDraft('')
    })
  }

  const deleteNote = (note) => ask('Delete this note?', 'Delete', () => run(() => adminApi.deleteNote(shop.id, note.id)))

  // an unsaved note isn't lost by accident
  const close = () => (draft.trim() ? ask('Close without saving your note?', 'Close', onClose) : onClose())

  return (
    <Window onClose={close}>
      <WindowHead onClose={close}><h2>{shop.name}</h2></WindowHead>
      <div className="window-body stack">
        {error && <p role="alert">{error}</p>}
        <section className="box">
          <h3>People ({shop.people.length})</h3>
          {shop.phone && <p>Shop phone: {shop.phone}</p>}
          {shop.people.length === 0 && <p>Everyone has left this shop.</p>}
          {reset && (
            <div className="made" role="status">
              <span>Send this to {reset.person.name}. It works once, for 24 hours.<br /><strong className="reset-link">{reset.link}</strong></span>
              <CopyButton key={reset.link} text={reset.link} />
            </div>
          )}
          {shop.people.map((p) => (
            <div className="person" key={p.id}>
              <div className="summary"><strong>{p.name}</strong><span>{ROLES[p.role]}, {p.email}</span></div>
              <button className="btn-small" type="button" aria-label={`Reset password of ${p.name}`} disabled={busy} onClick={() => makeLink(p)}>Reset password</button>
            </div>
          ))}
        </section>
        <section className="box">
          <div className="bar">
            <h3 className="grow">Access</h3>
            <AccessBadge shop={shop} />
          </div>
          {access ? (
            <form className="stack" noValidate onSubmit={saveAccess}>
              <AccessFields value={access} onChange={setAccess} />
              <small>This replaces the shop’s access. A trial starts today.</small>
              <div className="bar">
                <button className="btn-primary" disabled={busy}>Save access</button>
                <button type="button" onClick={() => { setAccess(null); setError('') }}>Cancel</button>
              </div>
            </form>
          ) : (
            <div className="bar">
              <button type="button" onClick={() => setAccess(newAccess())}>Change access</button>
              {shop.turnedOff
                ? <button type="button" disabled={busy} onClick={() => run(() => adminApi.turn(shop.id, false))}>Turn back on</button>
                : <button className="btn-danger" type="button" disabled={busy} onClick={turnOff}>Turn off</button>}
            </div>
          )}
        </section>
        <section className="box">
          <h3>Notes</h3>
          <form className="stack" onSubmit={addNote}>
            <textarea aria-label="Write a note" placeholder="Only you can see these" rows={3} maxLength={2000} value={draft}
              onChange={(e) => setDraft(e.target.value)} />
            <div className="bar"><button className="btn-primary" disabled={busy || !draft.trim()}>Add note</button></div>
          </form>
          {notes?.map((n) => (
            <div className={`shop-note ${n.automatic ? 'automatic' : ''}`} key={n.id}>
              <small>{new Date(n.at).toLocaleString('en-US', { dateStyle: 'medium', timeStyle: 'short' })}</small>
              <p>{n.body}</p>
              {!n.automatic && <button className="btn-danger btn-small" type="button" aria-label={`Delete note: ${n.body.slice(0, 40)}`}
                disabled={busy} onClick={() => deleteNote(n)}>Delete</button>}
            </div>
          ))}
        </section>
      </div>
    </Window>
  )
}

export default function Shops() {
  const [shops, setShops] = useState(null)
  const [open, setOpen] = useState(null) // the id of the shop in the window
  const [search, setSearch] = useState('')
  const [error, setError] = useState('')

  useEffect(() => {
    adminApi.shops().then(setShops).catch((e) => setError(e.message))
  }, [])

  const words = search.trim().toLowerCase()
  const shown = shops?.filter((s) => [s.name, s.latestNote, ...s.people.flatMap((o) => [o.name, o.email])]
    .some((text) => text?.toLowerCase().includes(words)))
  const current = shops?.find((s) => s.id === open)

  return (
    <section className="box">
      <h3>Shops{shops && ` (${shops.length})`}</h3>
      {error && <p role="alert">{error}</p>}
      <input type="search" aria-label="Search shops" placeholder="Search by shop, owner or note" value={search}
        onChange={(e) => setSearch(e.target.value)} />
      {shown?.length === 0 && <p className="empty">No shops found.</p>}
      {shown?.map((s) => (
        <div className="admin-row" key={s.id}>
          <div className="summary">
            <strong>{s.name}</strong><span>{s.people.filter((p) => p.role === 'OWNER').map((p) => p.name).join(', ') || 'No owner'}</span>
            {s.latestNote && <span className="latest">{s.latestNote}</span>}
          </div>
          <span>{s.people.length} {s.people.length === 1 ? 'person' : 'people'}<small>{s.lastUsed ? `last used ${shortDate(s.lastUsed)}` : 'no activity recorded'}</small></span>
          <div><AccessBadge shop={s} /></div>
          <div className="actions"><button type="button" aria-label={`Open ${s.name}`} onClick={() => setOpen(s.id)}>Open</button></div>
        </div>
      ))}
      <small>You see who a shop is, not its customers or tickets. A shop keeps working after its access ends, with a notice on the screen, until you turn it off.</small>
      {current && <ShopWindow shop={current} onClose={() => setOpen(null)} onChanged={async () => setShops(await adminApi.shops())} />}
    </section>
  )
}
