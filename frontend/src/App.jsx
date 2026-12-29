import { useEffect, useRef, useState } from 'react'
import AccessBanner from './components/AccessBanner'
import ask from './components/ask'
import AuthForm from './components/AuthForm'
import ShopSetup from './components/ShopSetup'
import ShopBoard from './components/ShopBoard'
import Icon from './components/Icon'
import ColumnManager from './components/ColumnManager'
import Inventory from './components/Inventory'
import { ForgotPassword } from './components/PasswordForms'
import RedeemCode from './components/RedeemCode'
import Reports from './components/Reports'
import ShopProfile from './components/ShopProfile'
import Services from './components/Services'
import Team from './components/Team'
import { ROLES } from './components/roles'
import { createShop, getMe, joinShop, login, logout, register, selectShop, leaveShop, ticketApi } from './api'

// each page has its own address (#inventory), so reloading and the back button work
const PAGES = ['Workflow', 'Inventory', 'Services', 'Reports', 'Shops', 'Account settings']
const addressOf = (page) => page.toLowerCase().replace(' ', '-')
const LOOK_EVERY = 5 * 60 * 1000 // for a shop that ran out of time or was turned off
const currentPage = () => PAGES.find((page) => addressOf(page) === window.location.hash.slice(1)) ?? PAGES[0]

export default function App() {
  const [user, setUser] = useState(undefined) // undefined means still checking
  const [mode, setMode] = useState('login')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [fontSize, setFontSize] = useState(() => localStorage.getItem('fontSize') || '14px')
  useEffect(() => {
    document.documentElement.style.fontSize = fontSize
    localStorage.setItem('fontSize', fontSize)
  }, [fontSize])
  const [boardVersion, setBoardVersion] = useState(0) // reloads the board after a change
  const [page, setPage] = useState(currentPage)
  const [addingShop, setAddingShop] = useState(false)

  useEffect(() => {
    getMe().then(setUser).catch((e) => { setError(e.message); setUser(null) })
  }, [])

  const signedIn = Boolean(user)
  useEffect(() => {
    if (!signedIn) return
    const look = () => {
      if (document.hidden) return
      getMe().then((latest) => latest && setUser((old) => {
        // someone may have switched shops on another screen; this one stays where it is
        const same = latest.shops.some((s) => s.id === old?.defaultShopId)
        return old && { ...latest, defaultShopId: same ? old.defaultShopId : latest.defaultShopId }
      })).catch(() => {}) // the next look may work
    }
    const timer = setInterval(look, LOOK_EVERY)
    return () => clearInterval(timer)
  }, [signedIn])

  const shown = useRef(page)

  function show(next) {
    shown.current = next
    setPage(next)
    setAddingShop(false)
    setError('')
  }

  useEffect(() => {
    // also fires, a little late, after go(); by then the page is already right
    const follow = () => currentPage() !== shown.current && show(currentPage())
    window.addEventListener('hashchange', follow)
    return () => window.removeEventListener('hashchange', follow)
  }, [])

  function go(next) {
    window.location.hash = addressOf(next)
    show(next)
  }

  async function run(task) {
    setError('')
    setBusy(true)
    try {
      await task()
    } catch (e) {
      setError(e.message)
    } finally {
      setBusy(false)
    }
  }

  const submit = (values) => run(async () => {
    if (mode === 'register') await register(values)
    await login(values)
    setUser(await getMe())
    setMode('login')
  })

  const addShop = (task) => run(async () => {
    await task()
    setUser(await getMe())
    go('Workflow')
  })

  if (user === undefined) return <p className="empty">Loading…</p>

  if (!user) {
    if (mode === 'forgot') return <ForgotPassword onBack={() => setMode('login')} />
    return (
      <AuthForm
        mode={mode}
        error={error}
        busy={busy}
        onSubmit={submit}
        onForgot={() => { setError(''); setMode('forgot') }}
        onSwitchMode={() => { setError(''); setMode(mode === 'login' ? 'register' : 'login') }}
      />
    )
  }

  const shop = user.shops.find((s) => s.id === user.defaultShopId)
  const manages = shop?.role !== 'TECH' // the server checks this too
  const pages = PAGES.filter((name) => manages || name !== 'Reports')
  const visible = pages.includes(page) ? page : PAGES[0]
  const logOut = () => run(async () => {
    await logout()
    go('Workflow')
    setUser(null)
  })

  const leave = () => {
    const message = `Remove ${shop.name} from your account? To rejoin you need this code: ${shop.joinCode}`
    ask(message, 'Leave shop', () => addShop(() => leaveShop(shop.id)))
  }

  const changeCode = () => ask('Change the join code? The old one stops working right away. Everyone already in the shop stays.', 'Change code',
    () => run(async () => {
      await ticketApi(shop.id).changeJoinCode()
      setUser(await getMe())
    }))

  const setup = (
    <ShopSetup
      error={error}
      busy={busy}
      needsCode={user.needsCode}
      onCreate={(values) => addShop(() => createShop(values))}
      onJoin={(code) => addShop(() => joinShop(code))}
    />
  )

  // the site admin turned it off, and the server refuses everything in it
  if (shop?.turnedOff) {
    return (
      <main className="welcome">
        <section className="box turned-off">
          <h2>{shop.name} is turned off</h2>
          <p>Nothing was deleted. {shop.role === 'OWNER' ? 'Contact TreadBay to turn it back on, or enter a new registration code.' : 'The shop’s owner can contact TreadBay to turn it back on.'}</p>
          {error && <p role="alert">{error}</p>}
          {shop.role === 'OWNER' && <RedeemCode shopId={shop.id} onChanged={async () => setUser(await getMe())} />}
          {user.shops.length > 1 && (
            <label>Current shop
              <select value={shop.id} disabled={busy} onChange={(e) => addShop(() => selectShop(e.target.value))}>
                {user.shops.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
              </select>
            </label>
          )}
          <button type="button" disabled={busy} onClick={() => run(async () => setUser(await getMe()))}>Check again</button>
        </section>
        <button className="link" onClick={logOut}>Log out</button>
      </main>
    )
  }

  if (!shop) {
    return (
      <main className="welcome">
        <h2>Welcome, {user.fullName}</h2>
        {setup}
        <button className="link" onClick={logOut}>Log out</button>
      </main>
    )
  }

  return (
    <div className="app">
      <aside className="sidebar">
        <div className="brand"><Icon name="tire" size={26} /><span>TreadBay</span></div>
        <nav>
          {pages.map((name) => (
            <button key={name} aria-current={visible === name ? 'page' : undefined} onClick={() => go(name)}>
              <Icon name={name} />{name}
            </button>
          ))}
        </nav>
        <div className="sidebar-foot"><strong>{shop.name}</strong>{user.fullName}</div>
      </aside>
      <main>
        <AccessBanner key={`access-${shop.id}`} shop={shop} onChanged={async () => setUser(await getMe())} />
        {visible === 'Workflow' ? (
          <ShopBoard key={`${shop.id}-${boardVersion}`} shopId={shop.id} shopName={shop.name} canDelete={manages} />
        ) : (
          <>
            <header className="topbar"><h2>{visible}</h2></header>
            {error && !addingShop && <p role="alert">{error}</p>}
            <div className="page">
              {visible === 'Inventory' && <Inventory key={shop.id} shopId={shop.id} />}
              {visible === 'Services' && <Services key={shop.id} shopId={shop.id} />}
              {visible === 'Reports' && <Reports key={shop.id} shopId={shop.id} />}
              {visible === 'Shops' && (
                <div className="stack narrow">
                  <section className="box">
                    <label>Current shop
                      <select value={shop.id} disabled={busy} onChange={(e) => addShop(() => selectShop(e.target.value))}>
                        {user.shops.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
                      </select>
                    </label>
                    <div className="bar">
                      <p className="join-code">Join code for coworkers: <strong>{shop.joinCode}</strong></p>
                      {shop.role === 'OWNER' && <button className="btn-small" type="button" disabled={busy} onClick={changeCode}>Change code</button>}
                    </div>
                    <p>Your role: <strong>{ROLES[shop.role]}</strong></p>
                    <div className="bar">
                      <button aria-expanded={addingShop} onClick={() => { setError(''); setAddingShop(!addingShop) }}>Create or join a shop</button>
                      <button className="btn-danger" disabled={busy} onClick={leave}>Leave shop</button>
                    </div>
                  </section>
                  {addingShop && setup}
                  {shop.role === 'OWNER' && <Team key={`team-${shop.id}`} shopId={shop.id} myId={user.id}
                    onChanged={async () => setUser(await getMe())} />}
                  <ShopProfile key={`profile-${shop.id}`} shopId={shop.id} />
                  <ColumnManager key={shop.id} shopId={shop.id} onChanged={() => setBoardVersion((v) => v + 1)} />
                </div>
              )}
              {visible === 'Account settings' && (
                <section className="box narrow">
                  <div className="summary"><strong>{user.fullName}</strong><span>{user.email}</span></div>
                  <label>Font size
                    <select value={fontSize} onChange={(e) => setFontSize(e.target.value)}>
                      <option value="12px">Small</option>
                      <option value="14px">Medium</option>
                      <option value="16px">Large</option>
                      <option value="18px">Extra large</option>
                    </select>
                  </label>
                  <div className="bar"><button disabled={busy} onClick={logOut}>Log out</button></div>
                </section>
              )}
            </div>
          </>
        )}
      </main>
    </div>
  )
}
