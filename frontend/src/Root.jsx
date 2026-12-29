import { lazy, Suspense, useEffect, useState } from 'react'
import App from './App'
import { ResetPassword } from './components/PasswordForms'

// the site admin's page; the server only answers it on its own network
const Admin = lazy(() => import('./admin/Admin'))

const resetToken = () => window.location.hash.match(/^#reset=(.+)/)?.[1]

export default function Root() {
  const [token, setToken] = useState(resetToken)
  useEffect(() => {
    const follow = () => setToken(resetToken()) // the link was opened where the app already was
    window.addEventListener('hashchange', follow)
    return () => window.removeEventListener('hashchange', follow)
  }, [])

  function leaveReset() {
    window.history.replaceState(null, '', '/') // so going back doesn't open a used link
    setToken(undefined)
  }

  if (token) return <ResetPassword key={token} token={token} onDone={leaveReset} />
  const isAdmin = /^\/admin\/?$/.test(window.location.pathname)
  return isAdmin ? <Suspense><Admin /></Suspense> : <App />
}
