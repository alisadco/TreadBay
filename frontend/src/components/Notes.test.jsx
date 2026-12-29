import { fireEvent, render, screen } from '@testing-library/react'
import { expect, it, vi } from 'vitest'
import ShopBoard from './ShopBoard'
import { click, decide, server, startFakeServer, type, until } from '../test/fakeServer'

startFakeServer()

const at = (daysAgo, hour, minute = 0) => {
  const d = new Date()
  d.setDate(d.getDate() - daysAgo)
  d.setHours(hour, minute, 0, 0)
  return d.toISOString()
}
const mike = { authorId: 2, author: 'mike', mine: false }
const me = { authorId: 1, author: 'Sam', mine: true }
const chat = [
  { id: 1, ...mike, body: 'Keys are in the box', date: at(1, 16) },
  { id: 2, ...me, body: 'Customer is waiting', date: at(0, 1) },
  { id: 3, ...mike, body: 'Stud is stripped', date: at(0, 2) },
  { id: 4, ...mike, body: 'Car is on lift 2', date: at(0, 2, 1) },
]
const summary = { ticketId: 1, total: 4, unread: 2, author: 'mike', body: 'Car is on lift 2' }

async function openTicket({ notes = chat, lastRead = 2, canDelete } = {}) {
  server.replies['GET /tickets/1/notes'] = { lastRead, notes }
  render(<ShopBoard shopId={1} shopName="Tires" canDelete={canDelete} />)
  fireEvent.click(await screen.findByText('#1', { exact: false }))
  await screen.findByText(notes.length ? notes.at(-1).body : 'No notes yet.')
}
const log = () => screen.getByRole('log')

it('shows new notes on the card until they are read', async () => {
  server.replies['GET /notes'] = [summary]
  server.replies['POST /tickets/1/notes/read'] = () => {
    server.replies['GET /notes'] = [{ ...summary, unread: 0, author: null, body: null }]
  }
  render(<ShopBoard shopId={1} shopName="Tires" />)
  expect((await screen.findByText('2 new')).closest('p').textContent).toBe('2 newmike: Car is on lift 2')
  server.replies['GET /tickets/1/notes'] = { lastRead: 2, notes: chat }
  fireEvent.click(screen.getByText('#1', { exact: false }))
  expect(await screen.findByText('4 notes')).toBeTruthy()
  expect(screen.queryByText('2 new')).toBeNull()
  expect(server.sent('/tickets/1/notes/read')).toEqual([{ noteId: 4 }])
})

it('does not count notes as read before they are on screen', async () => {
  server.onScreen = false
  await openTicket()
  expect(server.sent('/tickets/1/notes/read')).toEqual([])
})

it('reads like a chat, with lines for days and for what is new', async () => {
  await openTicket()
  expect([...log().querySelectorAll('.note-line, .note-head strong, .note-body p')].map((e) => e.textContent)).toEqual([
    'Yesterday', 'mike', 'Keys are in the box', 'Today', 'Customer is waiting', 'New', 'mike', 'Stud is stripped', 'Car is on lift 2'])
  expect([...log().querySelectorAll('.face')].map((e) => e.textContent)).toEqual(['M', 'M', ''])
})

it('sends a note with Enter, and keeps it when that fails', async () => {
  await openTicket({ notes: [] })
  const box = screen.getByLabelText('Write a note')
  expect(screen.getByRole('button', { name: 'Send' }).disabled).toBe(true)
  type('Write a note', '  ')
  fireEvent.keyDown(box, { key: 'Enter' })
  type('Write a note', 'Approved')
  fireEvent.keyDown(box, { key: 'Enter', shiftKey: true }) // a new line
  expect(server.sent('/tickets/1/notes')).toEqual([])
  server.refuse('POST /tickets/1/notes', 500, 'Try later')
  fireEvent.keyDown(box, { key: 'Enter' })
  expect(await screen.findByText('Try later')).toBeTruthy()
  expect(box.value).toBe('Approved')
  server.replies['POST /tickets/1/notes'] = () => {
    server.replies['GET /tickets/1/notes'] = { lastRead: 0, notes: [{ id: 5, ...me, body: 'Approved', date: at(0, 3) }] }
  }
  click('Send')
  await until(() => expect(log().textContent).toContain('Approved'))
  expect(box.value).toBe('')
  expect(screen.queryByText('Try later')).toBeNull()
})

it('warns before closing with a note that was not sent', async () => {
  await openTicket()
  type('Write a note', 'Almost forgot')
  click('Close')
  decide('The note you typed was not sent.', false)
  expect(screen.getByLabelText('Write a note').value).toBe('Almost forgot')
  type('Write a note', '')
  click('Close')
  await until(() => expect(screen.queryByLabelText('Write a note')).toBeNull())
})

it('lets techs delete only their own notes', async () => {
  await openTicket({ canDelete: false })
  expect(screen.getAllByRole('button', { name: /^Delete note/ })).toHaveLength(1)
  click('Delete note: Customer is waiting')
  decide('Delete this note?', false)
  expect(server.sent('/tickets/1/notes/2/delete')).toHaveLength(0)
  click('Delete note: Customer is waiting')
  decide('Delete this note?')
  await until(() => expect(server.sent('/tickets/1/notes/2/delete')).toHaveLength(1))
})

it('lets managers delete anyone’s notes', async () => {
  await openTicket()
  expect(screen.getAllByRole('button', { name: /^Delete note/ })).toHaveLength(4)
})

it('looks for new notes on its own, but not in a tab nobody is looking at', async () => {
  vi.useFakeTimers({ toFake: ['setInterval', 'clearInterval'] })
  const hidden = vi.spyOn(document, 'hidden', 'get').mockReturnValue(false)
  try {
    await openTicket()
    const looks = () => server.requests.filter((r) => r.method === 'GET' && /notes$/.test(r.path)).length
    await until(() => expect(server.sent('/tickets/1/notes/read')).toHaveLength(1))
    await until(() => expect(looks()).toBeGreaterThanOrEqual(3)) // the board, the ticket, and the board after reading
    hidden.mockReturnValue(true)
    const before = looks()
    vi.advanceTimersByTime(60000)
    expect(looks()).toBe(before)
    hidden.mockReturnValue(false)
    server.replies['GET /tickets/1/notes'] = { lastRead: 4, notes: [...chat, { id: 9, ...mike, body: 'All done', date: at(0, 3) }] }
    vi.advanceTimersByTime(10000)
    expect(await screen.findByText('All done')).toBeTruthy()
    await until(() => expect(server.sent('/tickets/1/notes/read').at(-1)).toEqual({ noteId: 9 }))
  } finally {
    vi.useRealTimers()
    hidden.mockRestore()
  }
})
