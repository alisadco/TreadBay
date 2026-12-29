import { useEffect, useState } from 'react'
import { adminApi, getMe, login, logout } from '../api'
import AuthForm from '../components/AuthForm'
import { Field } from '../components/fields'
import Icon from '../components/Icon'
import Codes from './Codes'
import Shops from './Shops'

const PAGES = { Codes, Shops }

/** The code from the phone, and the first time also how to set that up. */
function PhoneCode({ setupKey, onDone, onLogOut }) {
  const [code, setCode] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  async function submit(e) {
    e.preventDefault()
    if (!/^\d{6}$/.test(code)) return setError('Enter the 6 digits from your authenticator app.')
    setBusy(true)
    setError('')
    try {
      await adminApi.enterCode(code)
      await onDone()
    } catch (e) {
      setError(e.message)
      setBusy(false)
    }
  }

  return (
    <main className="welcome">
      <h1><Icon name="tire" />TreadBay Admin</h1>
      <form className="box auth" noValidate onSubmit={submit}>
        <h2>{setupKey ? 'Set up your phone' : 'Code from your phone'}</h2>
        {setupKey && <>
          <p>Add an account in an authenticator app, such as Google Authenticator, choose to enter a setup key, and type this one (time-based):</p>
          <strong className="code">{setupKey.match(/.{4}/g).join(' ')}</strong>
          <small>It’s only shown until the first code works, so finish this now.</small>
        </>}
        <Field label="6-digit code" inputMode="numeric" autoComplete="one-time-code" maxLength={6} autoFocus value={code}
          set={(v) => setCode(v.replace(/\D/g, ''))} />
        {error && <p role="alert">{error}</p>}
        <button className="btn-primary" disabled={busy}>Continue</button>
        <button type="button" className="link" onClick={onLogOut}>Log out</button>
      </form>
    </main>
  )
}

export default function Admin() {
  const [user, setUser] = useState(undefined) // undefined means still checking
  const [status, setStatus] = useState(null)
  const [page, setPage] = useState('Codes')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  const load = () => getMe().then(async (me) => {
    setStatus(me && await adminApi.status())
    setUser(me)
  })

  useEffect(() => {
    document.title = 'TreadBay Admin'
    load().catch((e) => { setError(e.message); setUser(null) })
  }, [])

  async function run(task) {
    setBusy(true)
    setError('')
    try {
      await task()
      await load()
    } catch (e) {
      setError(e.message)
    }
    setBusy(false)
  }
  const logOut = () => run(logout)

  if (user === undefined) return <p className="empty">Loading…</p>
  if (!user) return <AuthForm title="TreadBay Admin" error={error} busy={busy} onSubmit={(values) => run(() => login(values))} />
  if (!status) {
    return (
      <main className="welcome">
        <h2>Not available</h2>
        <p>The admin page only opens for the site admin, on the server’s own network.</p>
        <button className="link" onClick={logOut}>Log out</button>
      </main>
    )
  }
  if (!status.ready) return <PhoneCode setupKey={status.setupKey} onDone={load} onLogOut={logOut} />

  const Page = PAGES[page]
  return (
    <div className="app">
      <aside className="sidebar">
        <div className="brand"><Icon name="tire" size={26} /><span>Admin</span></div>
        <nav>
          {Object.keys(PAGES).map((name) => (
            <button key={name} aria-current={page === name ? 'page' : undefined} onClick={() => setPage(name)}>
              <Icon name={name} />{name}
            </button>
          ))}
        </nav>
        <div className="sidebar-foot"><strong>Site admin</strong>{user.email}</div>
      </aside>
      <main>
        <header className="topbar"><h2>{page}</h2><button className="log-out" disabled={busy} onClick={logOut}>Log out</button></header>
        {error && <p role="alert">{error}</p>}
        <div className="page"><div className="stack"><Page /></div></div>
      </main>
    </div>
  )
}
