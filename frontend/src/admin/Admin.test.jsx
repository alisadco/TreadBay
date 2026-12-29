import { render, screen, within } from '@testing-library/react'
import { beforeEach, expect, it } from 'vitest'
import { endOfDay, dayFromNow } from '../components/dates'
import { click, decide, server, startFakeServer, topWindow, type, until } from '../test/fakeServer'
import Root from '../Root'
import { shopAccess } from './access'

startFakeServer()

const inDays = (n) => new Date(Date.now() + n * 24 * 60 * 60 * 1000 - 1000).toISOString()
const codes = [
  { id: 3, code: 'AAAA-BBBB-CCCC', kind: 'TRIAL', trialDays: 14, madeFor: 'Northside', useBy: endOfDay('2030-01-02'), status: 'UNUSED' },
  { id: 2, code: 'DDDD-EEEE-FFFF', kind: 'UNTIL', ends: endOfDay('2027-06-30'), madeFor: '', status: 'USED', usedAt: '2026-12-01T17:00:00Z', usedBy: 'Lakeview' },
  { id: 1, code: 'GGGG-HHHH-JJJJ', kind: 'PERMANENT', madeFor: 'Old', status: 'CANCELLED' },
]
const lakeview = {
  id: 7, name: 'Lakeview', phone: '3135550100', people: [{ id: 4, name: 'Jo', email: 'jo@example.com', role: 'OWNER' }, { id: 5, name: 'Tia', email: 'tia@example.com', role: 'TECH' }], lastUsed: '2026-12-28T17:00:00Z',
  access: 'TRIAL', accessEnds: inDays(3), expired: false, turnedOff: false, latestNote: 'Pays by check',
}
const hilltop = { ...lakeview, id: 8, name: 'Hilltop', people: [], lastUsed: null, access: 'PERMANENT', accessEnds: null, latestNote: null }

beforeEach(() => {
  window.history.replaceState(null, '', '/admin')
  Object.assign(server.replies, {
    'GET /api/admin/login': { ready: true, setupKey: null },
    'GET /api/admin/codes': codes,
    'GET /api/admin/shops': [hilltop, lakeview],
    'GET /api/admin/shops/7/notes': [
      { id: 2, body: 'Pays by check', automatic: false, at: '2026-12-28T17:00:00Z' },
      { id: 1, body: 'Turned off.', automatic: true, at: '2026-12-27T17:00:00Z' },
    ],
  })
})

it('signs in with a password and a code from the phone', async () => {
  const me = server.replies['GET /api/auth/me']
  server.refuse('GET /api/auth/me', 401)
  render(<Root />)
  await screen.findByText('Log in')
  expect(screen.queryByText('Create a new account')).toBeNull()
  type('Email', 'sam@example.com')
  type('Password', 'password123')
  server.refuse('POST /api/auth/login', 429, 'Too many tries. Try again in 15 minutes.')
  click('Log in')
  expect((await screen.findByRole('alert')).textContent).toContain('15 minutes')

  server.replies['POST /api/auth/login'] = undefined
  server.replies['GET /api/auth/me'] = me
  server.replies['GET /api/admin/login'] = { ready: false, setupKey: 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567' }
  click('Log in')
  expect(await screen.findByText('ABCD EFGH IJKL MNOP QRST UVWX YZ23 4567')).toBeTruthy()
  type('6-digit code', '12a')
  click('Continue')
  expect(screen.getByRole('alert').textContent).toContain('6 digits')
  server.refuse('POST /api/admin/login', 400, 'That code isn’t right.')
  type('6-digit code', '123456')
  click('Continue')
  await until(() => expect(screen.getByRole('alert').textContent).toBe('That code isn’t right.'))
  server.replies['POST /api/admin/login'] = undefined
  server.replies['GET /api/admin/login'] = { ready: true, setupKey: null }
  click('Continue')
  expect(await screen.findByText('New code')).toBeTruthy()
  expect(server.sent('/api/admin/login').at(-1)).toEqual({ code: '123456' })
})

it('tells everyone else it isn’t available', async () => {
  server.refuse('GET /api/admin/login', 404)
  render(<Root />)
  expect(await screen.findByText('Not available')).toBeTruthy()
})

it('makes each kind of code', async () => {
  render(<Root />)
  await screen.findByText('AAAA-BBBB-CCCC')
  const made = (changes) => { server.replies['POST /api/admin/codes'] = { ...codes[0], id: 9, code: 'NNNN-NNNN-NNNN', ...changes } }
  const sent = () => server.sent('/api/admin/codes')
  made({})
  type('Trial days', '0')
  click('Create code')
  expect(screen.getByRole('alert').textContent).toBe('Enter 1 to 365 trial days.')
  type('Trial days', '30')
  type('Who it’s for', ' Northside ')
  type('Use code by (optional)', dayFromNow(10))
  click('Create code')
  expect(await screen.findByText('NNNN-NNNN-NNNN')).toBeTruthy()
  expect(sent()[0]).toEqual({ access: { kind: 'TRIAL', trialDays: 30, ends: null }, madeFor: 'Northside', useBy: endOfDay(dayFromNow(10)) })

  type('Use code by (optional)', '')
  click(/^Expiration date/)
  type('Last day of access', '2020-01-01')
  click('Create code')
  expect(screen.getByRole('alert').textContent).toContain('hasn’t passed')
  type('Last day of access', dayFromNow(90))
  click('Create code')
  await until(() => expect(sent()).toHaveLength(2))
  expect(sent()[1]).toEqual({ access: { kind: 'UNTIL', trialDays: null, ends: endOfDay(dayFromNow(90)) }, madeFor: '', useBy: null })

  await until(() => expect(screen.getByText('Create code').disabled).toBe(false))
  click(/^Permanent/)
  click('Create code')
  await until(() => expect(sent()).toHaveLength(3))
  expect(sent()[2].access).toEqual({ kind: 'PERMANENT', trialDays: null, ends: null })
})

it('lists codes and cancels an unused one', async () => {
  render(<Root />)
  await screen.findByText('AAAA-BBBB-CCCC')
  for (const words of ['Trial, 14 days', 'use by Jan 2, 2030', 'Until Jun 30, 2027', 'by Lakeview, Dec 1, 2026', 'Cancelled']) {
    expect(screen.getByText(words)).toBeTruthy()
  }
  expect(screen.queryByRole('button', { name: 'Cancel DDDD-EEEE-FFFF' })).toBeNull()
  click('Copy AAAA-BBBB-CCCC')
  expect(await screen.findByText(/Copied|Select it/)).toBeTruthy()
  click('Cancel AAAA-BBBB-CCCC')
  decide('Cancel AAAA-BBBB-CCCC?')
  await until(() => expect(server.sent('/api/admin/codes/3/cancel')).toHaveLength(1))
})

const openShop = async () => {
  render(<Root />)
  await screen.findByText('New code')
  click('Shops')
  await screen.findByText('Lakeview')
  click('Open Lakeview')
  await topWindow().findByText('Pays by check')
}

it('finds shops by name, owner or note', async () => {
  render(<Root />)
  await screen.findByText('New code')
  click('Shops')
  expect(await screen.findByText('Trial, 3 days left')).toBeTruthy()
  expect(screen.getByText('No owner')).toBeTruthy()
  type('Search shops', 'CHECK')
  expect(screen.queryByText('Hilltop')).toBeNull()
  type('Search shops', 'zzz')
  expect(screen.getByText('No shops found.')).toBeTruthy()
})

it('keeps notes on a shop', async () => {
  await openShop()
  const box = topWindow()
  expect(box.getAllByRole('button', { name: /^Delete note/ })).toHaveLength(1) // not the automatic one
  type('Write a note', ' Call in May ', box)
  click('Close', box)
  decide('without saving', false)
  click('Add note', box)
  await until(() => expect(server.sent('/api/admin/shops/7/notes')).toEqual([{ body: 'Call in May' }]))
  await until(() => expect(box.getByLabelText('Write a note').value).toBe(''))
  click(/^Delete note/, box)
  decide('Delete this note?')
  await until(() => expect(server.sent('/api/admin/shops/7/notes/2/delete')).toHaveLength(1))
  click('Close', box)
  expect(within(document.body).queryByRole('dialog')).toBeNull()
})

it('makes a password link for someone in the shop', async () => {
  await openShop()
  const box = topWindow()
  server.replies['POST /api/admin/shops/7/people/5/reset-link'] = { link: 'https://shop.example/#reset=abc' }
  click('Reset password of Tia', box)
  decide('Make a password reset link for Tia?')
  expect(await box.findByText('https://shop.example/#reset=abc')).toBeTruthy()
})

it('changes access and pulls the plug', async () => {
  await openShop()
  const box = topWindow()
  click('Change access', box)
  type('Trial days', '', box)
  click('Save access', box)
  expect(box.getByRole('alert').textContent).toContain('1 to 365')
  click(/^Permanent/, box)
  click('Save access', box)
  await until(() => expect(server.sent('/api/admin/shops/7/access')).toEqual([{ kind: 'PERMANENT', trialDays: null, ends: null }]))
  await until(() => expect(box.getByText('Turn off').disabled).toBe(false))
  server.replies['GET /api/admin/shops'] = [{ ...lakeview, turnedOff: true }]
  click('Turn off', box)
  decide('Nobody there can see or change anything')
  expect(await box.findByText('Turn back on')).toBeTruthy()
  expect(server.sent('/api/admin/shops/7/turn')).toEqual([{ off: true }])
  server.refuse('POST /api/admin/shops/7/turn', 403, 'Enter the code first.')
  click('Turn back on', box)
  expect(await box.findByText('Enter the code first.')).toBeTruthy()
})

it('describes a shop’s access', () => {
  const ends = endOfDay('2026-01-31')
  expect(shopAccess({ access: 'UNTIL', accessEnds: ends, expired: true })).toEqual(['Ended Jan 31, 2026', 'bad'])
  expect(shopAccess({ access: 'UNTIL', accessEnds: ends, expired: true, turnedOff: true })).toEqual(['Turned off', 'off'])
  expect(shopAccess({ access: 'UNTIL', accessEnds: endOfDay('2090-01-31') })).toEqual(['Until Jan 31, 2090', 'good'])
  expect(shopAccess({ access: 'TRIAL', accessEnds: inDays(1) })[0]).toBe('Trial, 1 day left')
})
