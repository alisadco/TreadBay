import { fireEvent, render, screen } from '@testing-library/react'
import { expect, it, vi } from 'vitest'
import App from './App'
import { printHtml } from './components/printHtml'
import { click, decide, server, type, until, startFakeServer } from './test/fakeServer'

startFakeServer()

const me = (changes) => ({ ...server.replies['GET /api/auth/me'], ...changes })
const signedIn = async () => { render(<App />); await screen.findByText('+ New ticket') }

it('registers, signs in and creates the first shop', async () => {
  const withShop = me()
  server.refuse('GET /api/auth/me', 401)
  render(<App />)
  fireEvent.click(await screen.findByText('Create a new account'))
  type('Full name', 'Sam')
  type('Email', 'sam@example.com')
  type('Password', 'password123')
  server.refuse('POST /api/auth/register', 409)
  click('Create account')
  expect((await screen.findByRole('alert')).textContent).toContain('already has an account')

  server.replies['POST /api/auth/register'] = undefined
  server.replies['GET /api/auth/me'] = { ...withShop, defaultShopId: null, shops: [] }
  click('Create account')
  expect(await screen.findByText('Welcome, Sam')).toBeTruthy()

  click('Create shop')
  expect(screen.getByText('Shop name is required.')).toBeTruthy()
  type(/^Shop name/, ' Tires ')
  server.replies['POST /api/shops'] = { id: 1 }
  server.replies['GET /api/auth/me'] = withShop
  click('Create shop')
  expect(await screen.findByText('+ New ticket')).toBeTruthy()
  expect(server.sent('/api/shops')[0].name).toBe('Tires')
})

it('goes back to signing in, and says when the server is down', async () => {
  server.refuse('GET /api/auth/me', 500)
  render(<App />)
  expect((await screen.findByRole('alert')).textContent).toContain('Cannot reach the server')
  click('Create a new account')
  expect(screen.queryByRole('alert')).toBeNull()
  click('I already have an account')
  expect(screen.getByText('Log in')).toBeTruthy()
})

it('joins a shop with a code', async () => {
  const withShop = me()
  server.replies['GET /api/auth/me'] = me({ defaultShopId: null, shops: [] })
  render(<App />)
  await screen.findByText('Join shop')
  click('Join shop')
  expect(screen.getByText('Join code is required.')).toBeTruthy()
  type(/^Join code/, 'abcd2345')
  server.replies['GET /api/auth/me'] = withShop
  click('Join shop')
  expect(await screen.findByText('+ New ticket')).toBeTruthy()
  expect(server.sent('/api/shops/join')).toEqual([{ code: 'ABCD2345' }])
})

it('opens each panel', async () => {
  await signedIn()
  for (const [name, content] of [['Inventory', 'Print reorder report'], ['Services', 'New service'], ['Reports', 'Revenue and profit'], ['Account settings', 'Log out']]) {
    click(new RegExp(name))
    expect(await screen.findByText(content)).toBeTruthy()
    expect(screen.getByRole('heading', { name })).toBeTruthy()
    expect(screen.queryByText('+ New ticket')).toBeNull()
  }
  click('Workflow')
  expect(await screen.findByText('+ New ticket')).toBeTruthy()
})

it('opens the page in the address, and follows the back button', async () => {
  window.location.hash = 'account-settings'
  render(<App />)
  expect(await screen.findByText('Log out')).toBeTruthy()
  window.location.hash = 'inventory'
  expect(await screen.findByText('Print reorder report')).toBeTruthy()
})

it('switches, adds and leaves shops', async () => {
  const two = [...me().shops, { id: 2, name: 'Second', joinCode: 'WXYZ2345' }]
  server.replies['GET /api/auth/me'] = me({ shops: two })
  await signedIn()
  click(/Shops/)
  click('Create or join a shop')
  expect(screen.getByText('Join shop')).toBeTruthy()
  click('Create or join a shop')
  click('Leave shop')
  decide('ABCD2345')
  await until(() => expect(server.sent('/leave')).toHaveLength(1))
  expect(await screen.findByText('+ New ticket')).toBeTruthy()

  click(/Shops/)
  click('Leave shop')
  decide('from your account?', false)
  expect(server.sent('/leave')).toHaveLength(1)
  server.refuse('POST /api/shops/2/default', 500)
  fireEvent.change(screen.getByLabelText('Current shop'), { target: { value: '2' } })
  expect(await screen.findByText('Could not switch shops. Try again.')).toBeTruthy()
})

it('shows a changed column on the board', async () => {
  server.replies['GET /board'].columns.push({ id: 'b', name: 'Waiting' })
  server.replies['POST /board/columns/b/move'] = () => { server.replies['GET /board'].columns.reverse() }
  await signedIn()
  click(/Shops/)
  fireEvent.click(await screen.findByLabelText('Move Waiting up'))
  await until(() => expect(server.sent('/board/columns/b/move')).toEqual([{ beforeId: 'work' }]))
  click('Workflow')
  const columns = () => screen.getAllByRole('region').map((c) => c.getAttribute('aria-label'))
  await until(() => expect(columns()).toEqual(['Estimate', 'Waiting', 'Working', 'Invoice']))
})

const openShops = async () => {
  await signedIn()
  click(/Shops/)
}

it('lets an owner choose roles', async () => {
  await signedIn()
  click(/Shops/)
  fireEvent.change(await screen.findByLabelText('Role of Tia'), { target: { value: 'MANAGER' } })
  expect(await screen.findByText('Tia is now a manager.')).toBeTruthy()
  expect(server.sent('/members/2/role')).toEqual([{ role: 'MANAGER' }])

  const mine = () => screen.getByLabelText('Role of Sam')
  fireEvent.change(mine(), { target: { value: 'TECH' } })
  decide('Give up your owner role?', false)
  expect(server.sent('/members/1/role')).toEqual([])
  server.refuse('POST /members/1/role', 409, 'A shop needs an owner. Make someone else an owner first.')
  fireEvent.change(mine(), { target: { value: 'TECH' } })
  decide('Give up your owner role?')
  expect(await screen.findByText(/A shop needs an owner/)).toBeTruthy()
  expect(mine().value).toBe('OWNER')

  server.replies['POST /members/1/role'] = undefined
  server.replies['GET /api/auth/me'] = me({ shops: [{ ...me().shops[0], role: 'TECH' }] })
  fireEvent.change(mine(), { target: { value: 'TECH' } })
  decide('Give up your owner role?')
  await until(() => expect(screen.queryByText(/^People/)).toBeNull())
  expect(screen.queryByRole('button', { name: /Reports/ })).toBeNull()
})

it('lets an owner remove someone, which changes the join code', async () => {
  await openShops()
  await screen.findByLabelText('Role of Tia')
  expect(screen.queryByRole('button', { name: 'Remove Sam' })).toBeNull()
  click('Remove Tia')
  decide('Remove Tia from this shop?', false)
  expect(server.sent('/members/2/remove')).toHaveLength(0)
  server.refuse('POST /members/2/remove', 403, 'Only an owner can do that.')
  click('Remove Tia')
  decide('Remove Tia from this shop?')
  await screen.findByText('Only an owner can do that.')
  expect(screen.getByLabelText('Role of Tia')).toBeTruthy()
  server.replies['POST /members/2/remove'] = undefined
  server.replies['GET /api/auth/me'] = me({ shops: [{ ...me().shops[0], joinCode: 'NEWC2345' }] })
  click('Remove Tia')
  decide('Remove Tia from this shop?')
  await screen.findByText('Tia was removed. The shop has a new join code.')
  await screen.findByText('NEWC2345')
  expect(screen.queryByLabelText('Role of Tia')).toBeNull()
  expect(screen.getByText('People (1)')).toBeTruthy()
})

it('lets an owner change the join code', async () => {
  await openShops()
  click('Change code')
  decide('Change the join code?', false)
  expect(server.sent('/join-code')).toHaveLength(0)
  server.replies['GET /api/auth/me'] = me({ shops: [{ ...me().shops[0], joinCode: 'NEWC2345' }] })
  click('Change code')
  decide('Change the join code?')
  await screen.findByText('NEWC2345')
  expect(server.sent('/join-code')).toHaveLength(1)
})

it('explains why the last owner cannot leave', async () => {
  await openShops()
  server.refuse('POST /leave', 409, 'A shop needs an owner. Make someone else an owner first.')
  click('Leave shop')
  decide('Remove Tires from your account?')
  await screen.findByText('A shop needs an owner. Make someone else an owner first.')
})

it.each([['TECH', 'Tech', false], ['MANAGER', 'Manager', true]])('shows a %s what they may use', async (role, name, manages) => {
  server.replies['GET /api/auth/me'] = me({ shops: [{ ...me().shops[0], role }] })
  window.location.hash = 'reports' // typing the address doesn't help
  render(<App />)
  if (manages) expect(await screen.findByText('Revenue and profit')).toBeTruthy()
  else expect(await screen.findByText('+ New ticket')).toBeTruthy()
  expect(!!screen.queryByRole('button', { name: /Reports/ })).toBe(manages)
  click(/Shops/)
  expect(screen.getByText('Your role:', { exact: false }).textContent).toBe(`Your role: ${name}`)
  expect(screen.queryByText(/^People/)).toBeNull()
  click('Workflow')
  fireEvent.click(await screen.findByText('#1', { exact: false }))
  await screen.findByText(/^Grand total/)
  expect(!!screen.queryByText('Delete ticket')).toBe(manages)
})

it('remembers the font size and logs out', async () => {
  await signedIn()
  click(/Account settings/)
  type(/^Font size/, '18px')
  expect(document.documentElement.style.fontSize).toBe('18px')
  expect(localStorage.getItem('fontSize')).toBe('18px')
  click('Log out')
  expect(await screen.findByText('Create a new account')).toBeTruthy()
  expect(server.sent('/api/auth/logout')).toHaveLength(1)
})

it('prints from a hidden frame and removes it afterwards', () => {
  printHtml('<p>hi</p>')
  const frame = document.querySelector('iframe')
  const page = { focus: vi.fn(), print: vi.fn() }
  Object.defineProperty(frame, 'contentWindow', { value: page })
  frame.onload()
  expect(page.print).toHaveBeenCalled()
  page.onafterprint()
  expect(document.querySelector('iframe')).toBeNull()
})

const withShop = (changes) => { server.replies['GET /api/auth/me'] = me({ shops: [{ ...me().shops[0], ...changes }] }) }
const inDays = (n) => new Date(Date.now() + n * 24 * 60 * 60 * 1000 - 1000).toISOString()

it('asks for a registration code only on a site that uses them', async () => {
  const after = me()
  server.replies['GET /api/auth/me'] = me({ defaultShopId: null, shops: [], needsCode: true })
  render(<App />)
  await screen.findByText('Welcome, Sam')
  type(/^Shop name/, 'Tires')
  click('Create shop')
  expect(screen.getByText('Registration code is required.')).toBeTruthy()
  type(/^Registration code/, 'abcd-efgh-jkl')
  expect(screen.getByText('Registration code must be 12 letters and numbers.')).toBeTruthy()
  type(/^Registration code/, 'abcd-efgh-jklm')
  server.replies['POST /api/shops'] = { id: 1 }
  server.replies['GET /api/auth/me'] = after
  click('Create shop')
  await screen.findByText('+ New ticket')
  expect(server.sent('/api/shops')[0].registrationCode).toBe('abcd-efgh-jklm')
})

it('keeps an expired shop working, with a notice and a place for a new code', async () => {
  withShop({ access: 'TRIAL', accessEnds: inDays(-2), expired: true })
  await signedIn()
  const banner = screen.getByRole('region', { name: 'Shop access' })
  expect(banner.textContent).toContain('This shop’s trial ended')
  click('Enter a code')
  click('Use code')
  expect(screen.getByText('Registration code is required.')).toBeTruthy()
  type(/^Registration code/, 'ABCD-EFGH-JKLM')
  server.refuse('POST /registration-code', 400, 'That registration code has already been used.')
  click('Use code')
  expect(await screen.findByText('That registration code has already been used.')).toBeTruthy()
  server.replies['POST /registration-code'] = undefined
  withShop({ access: 'PERMANENT', accessEnds: null, expired: false })
  click('Use code')
  await until(() => expect(screen.queryByRole('region', { name: 'Shop access' })).toBeNull())
  expect(server.sent('/registration-code').at(-1)).toEqual({ code: 'ABCD-EFGH-JKLM' })
})

it.each([
  ['an owner a week before', { accessEnds: inDays(7), access: 'UNTIL' }, 'Your access ends in 7 days'],
  ['an owner earlier than that', { accessEnds: inDays(8), access: 'UNTIL' }, null],
  ['a tech before', { accessEnds: inDays(2), access: 'TRIAL', role: 'TECH' }, null],
  ['a tech after', { accessEnds: inDays(-1), access: 'TRIAL', role: 'TECH', expired: true }, 'Ask the shop’s owner'],
])('decides what to tell %s', async (_, changes, words) => {
  withShop(changes)
  await signedIn()
  const banner = screen.queryByRole('region', { name: 'Shop access' })
  if (!words) return expect(banner).toBeNull()
  expect(banner.textContent).toContain(words)
  expect(Boolean(screen.queryByText('Enter a code'))).toBe(changes.role !== 'TECH')
})

it('shows only a notice when the shop was turned off, until it is back on', async () => {
  withShop({ turnedOff: true })
  render(<App />)
  expect(await screen.findByText('Tires is turned off')).toBeTruthy()
  expect(screen.queryByText('+ New ticket')).toBeNull()
  expect(screen.getByText('Enter a code')).toBeTruthy()
  withShop({ turnedOff: false })
  click('Check again')
  expect(await screen.findByText('+ New ticket')).toBeTruthy()
})

it('lets the owner of a turned-off shop back in with a new code', async () => {
  withShop({ turnedOff: true })
  render(<App />)
  fireEvent.click(await screen.findByText('Enter a code'))
  type(/^Registration code/, 'ABCD-EFGH-JKLM')
  server.refuse('POST /registration-code', 400, 'That registration code has already been used.')
  click('Use code')
  expect(await screen.findByText('That registration code has already been used.')).toBeTruthy()
  expect(screen.getByText('Tires is turned off')).toBeTruthy()
  server.replies['POST /registration-code'] = () => { withShop({ turnedOff: false }) }
  click('Use code')
  expect(await screen.findByText('+ New ticket')).toBeTruthy()
  expect(server.sent('/registration-code').at(-1)).toEqual({ code: 'ABCD-EFGH-JKLM' })
})

it('lets someone leave a turned-off shop for one that works', async () => {
  const [first] = me().shops
  const shops = [{ ...first, role: 'TECH', turnedOff: true }, { ...first, id: 2, name: 'Second' }]
  server.replies['GET /api/auth/me'] = me({ shops })
  server.replies['GET /api/shops/2/board'] = { columns: [], placements: [] }
  server.replies['GET /api/shops/2/tickets'] = []
  render(<App />)
  expect(await screen.findByText(/The shop’s owner can contact TreadBay/)).toBeTruthy()
  expect(screen.queryByText('Enter a code')).toBeNull() // only the owner can
  server.refuse('POST /api/shops/2/default', 500)
  type('Current shop', '2')
  expect((await screen.findByRole('alert')).textContent).toContain('Could not switch shops')
  server.replies['POST /api/shops/2/default'] = () => { server.replies['GET /api/auth/me'] = me({ defaultShopId: 2, shops }) }
  await until(() => expect(screen.getByLabelText('Current shop').disabled).toBe(false))
  type('Current shop', '2')
  expect(await screen.findByText('+ New ticket')).toBeTruthy()
  expect(screen.getByText('Second')).toBeTruthy()
})

it('notices while it is open that the shop was turned off, without following other screens', async () => {
  vi.useFakeTimers({ shouldAdvanceTime: true, toFake: ['setInterval', 'clearInterval'] })
  try {
    await signedIn()
    const first = me().shops[0]
    server.replies['GET /api/auth/me'] = me({ defaultShopId: 2, shops: [{ ...first, turnedOff: true }, { ...first, id: 2, name: 'Second' }] })
    await vi.advanceTimersByTimeAsync(5 * 60 * 1000)
    expect(await screen.findByText('Tires is turned off')).toBeTruthy()
    expect(screen.getByLabelText('Current shop').value).toBe('1')
  } finally {
    vi.useRealTimers()
  }
})
