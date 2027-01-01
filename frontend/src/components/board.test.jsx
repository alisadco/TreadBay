import { fireEvent, render, screen, within } from '@testing-library/react'
import { useState } from 'react'
import { describe, expect, it, vi } from 'vitest'
import ColumnManager from './ColumnManager'
import ShopBoard from './ShopBoard'
import TicketBoard from './TicketBoard'
import { place } from './board'
import { click, decide, lookAgain, server, ticket, type, until, startFakeServer } from '../test/fakeServer'

startFakeServer()

const other = { ...ticket, id: 2, customerName: 'Bob', service: 'Patch, Patch', services: [{ name: 'Patch', qty: 1 }, { name: 'Patch', qty: 1 }], price: 50, paid: 50, car: '', phone: null, plate: null }
const drag = (id) => ({ dataTransfer: { getData: () => String(id), setData: vi.fn() } })
const column = (name) => screen.getByRole('region', { name })
const cards = (name) => within(column(name)).queryAllByText(/^#\d/).map((c) => c.textContent)
const cardOf = (id) => screen.getByText(new RegExp(`^#${id}`)).closest('[draggable]')

// shows a board that keeps its changes, and returns them: onMove, onAddColumn, and the order of all tickets
function showBoard({ tickets = [ticket, other], placements: first = [], ...props } = {}) {
  const changes = { onMove: vi.fn(), onAddColumn: vi.fn(), order: [] }
  function Keeper() {
    const [columns, setColumns] = useState([{ id: 'work', name: 'Working' }])
    const [placements, setPlacements] = useState(first)
    return <TicketBoard tickets={tickets} columns={columns} placements={placements} {...props}
      onMove={(to) => {
        const next = place(tickets, placements, to)
        changes.onMove(to)
        changes.order = next.map((p) => p.ticketId)
        setPlacements(next)
      }}
      onAddColumn={(column) => { changes.onAddColumn(column); setColumns([...columns, column]) }} />
  }
  render(<Keeper />)
  return changes
}

describe('moving tickets', () => {
  it('starts new tickets in Estimate and moves them by dragging', () => {
    const { onMove } = showBoard()
    expect(cards('Estimate')).toEqual(['#1', '#2'])
    fireEvent.drop(column('Working'), drag(1))
    expect(cards('Working')).toEqual(['#1'])
    expect(onMove.mock.calls).toEqual([[{ ticketId: 1, columnId: 'work', beforeId: undefined }]])
  })

  it('puts a ticket above or below the card it is dropped on', () => {
    showBoard()
    const top = cardOf(1)
    top.getBoundingClientRect = () => ({ top: 0, height: 100 })
    fireEvent(top, Object.assign(new MouseEvent('drop', { bubbles: true, clientY: 10 }), drag(2)))
    expect(cards('Estimate')).toEqual(['#2', '#1'])
    const first = cardOf(2)
    first.getBoundingClientRect = () => ({ top: 0, height: 100 })
    fireEvent(first, Object.assign(new MouseEvent('drop', { bubbles: true, clientY: 90 }), drag(1)))
    expect(cards('Estimate')).toEqual(['#2', '#1'])
  })

  it('ignores things that aren’t tickets', () => {
    const { onMove } = showBoard()
    fireEvent.drop(column('Working'), drag('text'))
    fireEvent.drop(column('Working'), drag(99))
    fireEvent.drop(cardOf(1), drag('text'))
    fireEvent.drop(cardOf(1), drag(1))
    expect(onMove).not.toHaveBeenCalled()
  })

  it('only lets paid tickets into Invoice', () => {
    showBoard()
    fireEvent.drop(column('Invoice'), drag(1))
    decide('isn’t fully paid')
    expect(cards('Invoice')).toEqual([])
    fireEvent.drop(column('Invoice'), drag(2))
    expect(cards('Invoice')).toEqual(['#2'])
  })
})

describe('the board', () => {
  it('adds a column once it has a good name', () => {
    const { onAddColumn } = showBoard()
    click(/Add column/)
    click('Add column')
    expect(screen.getByRole('alert').textContent).toBe('Column name is required.')
    type('Column name', 'working')
    click('Add column')
    expect(screen.getByRole('alert').textContent).toContain('already have')
    type('Column name', ' Parts ')
    click('Add column')
    expect(column('Parts')).toBeTruthy()
    expect(onAddColumn.mock.calls.map(([c]) => c.name)).toEqual(['Parts'])
    click(/Add column/)
    click('Cancel')
    expect(screen.queryByLabelText('Column name')).toBeNull()
  })

  it('shows 20 tickets, then more while scrolling', () => {
    showBoard({ tickets: Array.from({ length: 30 }, (_, i) => ({ ...ticket, id: i + 1 })) })
    expect(cards('Estimate')).toHaveLength(20)
    fireEvent.scroll(column('Estimate').querySelector('.board-list'))
    expect(cards('Estimate')).toHaveLength(30)
  })

  it('opens a ticket by click or Enter, and its phone number is not a link', () => {
    const onOpen = vi.fn()
    showBoard({ onOpen })
    expect(within(cardOf(1)).queryByRole('link')).toBeNull()
    fireEvent.click(screen.getByText('3135550199'))
    fireEvent.keyDown(cardOf(2), { key: 'Enter' })
    fireEvent.keyDown(cardOf(2), { key: 'a' })
    expect(onOpen.mock.calls.map(([t]) => t.id)).toEqual([1, 2])
    const move = drag(1)
    fireEvent.dragStart(cardOf(1), move)
    expect(move.dataTransfer.setData).toHaveBeenCalledWith('text/plain', 1)
  })

  it('shows how many tickets a column has and what they add up to', () => {
    showBoard()
    expect(within(column('Estimate')).getByText('2')).toBeTruthy()
    expect(within(column('Estimate')).getByText('$70.00')).toBeTruthy()
    expect(within(column('Working')).getByText('$0.00')).toBeTruthy()
  })

  it('marks the column a card is dragged across', () => {
    showBoard()
    const marked = () => column('Working').classList.contains('over')
    fireEvent.dragOver(column('Working'))
    expect(marked()).toBe(true)
    fireEvent.dragLeave(column('Working'), { relatedTarget: document.body })
    expect(marked()).toBe(false)
    fireEvent.dragOver(column('Working'))
    fireEvent.dragEnd(cardOf(1))
    expect(marked()).toBe(false)
  })

  it('draws a line where a dragged card would land, and it lands there', () => {
    const tickets = [1, 2, 3].map((id) => ({ ...ticket, id }))
    showBoard({ tickets })
    tickets.forEach(({ id }, i) => { cardOf(id).getBoundingClientRect = () => ({ top: i * 100, height: 90 }) })
    const over = (y, target = column('Estimate')) => fireEvent(target, new MouseEvent('dragover', { bubbles: true, clientY: y }))
    const line = () => [1, 2, 3].filter((id) => cardOf(id).className).map((id) => `${cardOf(id).className} ${id}`)
    over(10)
    expect(line()).toEqual([]) // something that isn't a card
    fireEvent.dragStart(cardOf(1), drag(1))
    over(20, cardOf(1))
    expect(line()).toEqual([])
    over(195) // the gap between two cards
    expect(line()).toEqual(['drop-above 3'])
    over(290)
    expect(line()).toEqual(['drop-below 3'])
    over(195)
    fireEvent(column('Estimate'), Object.assign(new MouseEvent('drop', { bubbles: true, clientY: 195 }), drag(1)))
    expect(line()).toEqual([])
    expect(cards('Estimate')).toEqual(['#2', '#1', '#3'])
  })

  // puts every card on screen 100 px under the one before it
  const layOut = () => document.querySelectorAll('[data-ticket]').forEach((card, i) => { card.getBoundingClientRect = () => ({ top: i * 100, height: 90 }) })
  const dropAt = (y, id) => fireEvent(column('Estimate'), Object.assign(new MouseEvent('drop', { bubbles: true, clientY: y }), drag(id)))

  it('drops under the last card on screen, above the ones that aren’t drawn yet', () => {
    const changes = showBoard({ tickets: Array.from({ length: 25 }, (_, i) => ({ ...ticket, id: i + 1 })) })
    layOut()
    dropAt(5000, 1)
    expect(changes.order).toEqual([...Array.from({ length: 19 }, (_, i) => i + 2), 1, 21, 22, 23, 24, 25])
  })

  it('keeps the cards a search hides in their places', () => {
    const changes = showBoard({ tickets: [1, 2, 3, 4, 5].map((id) => ({ ...ticket, id })), matches: (t) => t.id % 2 === 1 })
    expect(cards('Estimate')).toEqual(['#1', '#3', '#5'])
    layOut()
    dropAt(110, 5) // above #3
    expect(changes.order).toEqual([1, 2, 5, 3, 4])
  })

  it('forgets the dragged card once it is in another column', () => {
    showBoard()
    fireEvent.dragStart(cardOf(1), drag(1))
    fireEvent.drop(column('Working'), drag(1)) // its old card is gone, so dragend never comes
    fireEvent.dragOver(column('Estimate')) // a file, say
    expect(document.querySelector('.drop-above, .drop-below')).toBeNull()
  })

  it('shows how old a ticket is until it is invoiced', () => {
    const ago = (n) => { const d = new Date(); d.setDate(d.getDate() - n); return [d.getFullYear(), d.getMonth() + 1, d.getDate()].map((x) => String(x).padStart(2, '0')).join('-') }
    showBoard({ tickets: [0, 1, 12, -1, 30].map((n, i) => ({ ...ticket, id: i + 1, date: ago(n) })), placements: [{ ticketId: 5, columnId: 'invoice' }] })
    expect([1, 2, 3, 4, 5].map((id) => cardOf(id).querySelector('.ticket-age')?.textContent)).toEqual(['Today', '1 day', '12 days', 'Today', undefined])
  })

  it('summarizes a ticket on its card', () => {
    showBoard({ tickets: [{ ...ticket, paid: 5 }, other, { ...ticket, id: 3, customerName: null, service: null, services: [], price: null }] })
    expect(screen.getByText('Deposit $5.00')).toBeTruthy()
    expect(screen.getByText('Paid')).toBeTruthy()
    expect(screen.getByText('x2').closest('p').title).toBe('Patch x2')
    expect(screen.getByText('No vehicle')).toBeTruthy()
    expect(screen.getByText('No phone')).toBeTruthy()
    expect(screen.getByText('No customer')).toBeTruthy()
  })
})

describe('the shop’s board', () => {
  const open = async () => {
    render(<ShopBoard shopId={1} shopName="Tires" />)
    await screen.findByText(/^#1/)
  }

  it('searches tickets', async () => {
    server.replies['GET /tickets'] = [ticket, other]
    await open()
    type('Search tickets', '313555')
    expect(cards('Estimate')).toEqual(['#1'])
    type('Search tickets', 'BOB')
    expect(cards('Estimate')).toEqual(['#2'])
    expect(screen.queryByText(/No tickets match/)).toBeNull()
    type('Search tickets', 'zzz')
    expect(screen.getByText(/No tickets match “zzz”/)).toBeTruthy()
    click('Clear search')
    expect(cards('Estimate')).toEqual(['#1', '#2'])
  })

  it('creates and opens a ticket', async () => {
    await open()
    const blank = { ...ticket, id: 2, customerId: null, vehicleId: null }
    server.replies['POST /tickets'] = { id: 2 }
    server.replies['GET /tickets'] = [ticket, blank]
    server.replies['GET /tickets/2/services'] = []
    server.replies['GET /tickets/2/payments'] = []
    click('+ New ticket')
    expect(await screen.findByText('#2: New ticket')).toBeTruthy()
  })

  it('says when something can’t be saved or loaded', async () => {
    await open()
    server.refuse('POST /tickets', 500)
    click('+ New ticket')
    expect((await screen.findByRole('alert')).textContent).toContain('Could not save')
    server.refuse('POST /board/tickets/1/move', 409, 'Someone deleted that column.')
    server.replies['GET /board'] = { columns: [{ id: 'new', name: 'New' }], placements: [] }
    fireEvent.drop(column('Working'), drag(1))
    expect(cards('Working')).toEqual(['#1']) // shown right away
    expect(await screen.findByText('Someone deleted that column.')).toBeTruthy()
    await until(() => expect(column('New')).toBeTruthy()) // and then how it really is
    expect(cards('Estimate')).toEqual(['#1'])
  })

  it('sends only what changed', async () => {
    server.replies['GET /tickets'] = [ticket, other]
    await open()
    fireEvent.drop(column('Working'), drag(1))
    fireEvent.drop(column('Working'), drag(2))
    await until(() => expect(server.sent('/board/tickets/2/move')).toEqual([{ columnId: 'work' }]))
    expect(server.sent('/board/tickets/1/move')).toEqual([{ columnId: 'work' }])
    click(/Add column/)
    type('Column name', 'Parts')
    click('Add column')
    await until(() => expect(server.sent('/board/columns')).toEqual([{ id: expect.any(String), name: 'Parts' }]))
  })

  const moved = { columns: [{ id: 'work', name: 'Working' }], placements: [{ ticketId: 1, columnId: 'work' }] }

  it('shows what other people did, without reloading', async () => {
    vi.useFakeTimers({ toFake: ['setInterval', 'clearInterval'] })
    try {
      await open()
      server.replies['GET /board'] = moved
      server.replies['GET /tickets'] = [ticket, other]
      vi.advanceTimersByTime(30000)
      await until(() => expect(cards('Working')).toEqual(['#1']))
      expect(cards('Estimate')).toEqual(['#2'])
    } finally {
      vi.useRealTimers()
    }
  })

  it('doesn’t change the board under a card that is being dragged', async () => {
    await open()
    fireEvent.dragStart(cardOf(1), drag(1))
    const before = server.requests.filter((r) => r.path === '/board').length
    lookAgain()
    await new Promise((done) => setTimeout(done, 30))
    expect(server.requests.filter((r) => r.path === '/board')).toHaveLength(before)
    fireEvent.dragEnd(cardOf(1))
    lookAgain()
    await until(() => expect(server.requests.filter((r) => r.path === '/board')).toHaveLength(before + 1))
  })

  it('ignores an answer from before a move', async () => {
    await open()
    let answer
    server.replies['GET /board'] = () => new Promise((resolve) => { answer = () => resolve({ ...moved, placements: [] }) })
    lookAgain()
    await until(() => expect(answer).toBeTruthy())
    fireEvent.drop(column('Working'), drag(1))
    answer()
    await new Promise((done) => setTimeout(done, 30))
    expect(cards('Working')).toEqual(['#1'])
  })

  it('stays as it is when a look fails', async () => {
    await open()
    server.refuse('GET /board', 500)
    lookAgain()
    await new Promise((done) => setTimeout(done, 30))
    expect(screen.queryByRole('alert')).toBeNull()
    expect(cards('Estimate')).toEqual(['#1'])
  })

  it('says when the board can’t be loaded', async () => {
    server.refuse('GET /board', 500)
    render(<ShopBoard shopId={1} shopName="Tires" />)
    expect((await screen.findByRole('alert')).textContent).toContain('Could not load the board')
  })

  it('adds and removes tags on a card', async () => {
    await open()
    click('Add tag')
    click('Add')
    expect(screen.getByText('Tag name is required.')).toBeTruthy()
    type('Tag name', ' Rush ')
    click('Color #1d4ed8')
    server.refuse('POST /tickets/1/tags', 500)
    click('Add')
    expect(await screen.findByText(/Could not save/)).toBeTruthy()

    const tag = { name: 'Rush', color: '#f5c400' }
    server.replies['POST /tickets/1/tags'] = undefined
    server.replies['GET /tickets'] = [{ ...ticket, tags: [tag] }]
    click('Add')
    expect((await screen.findByText('Rush')).style.color).toBe('rgb(17, 17, 17)') // dark text on yellow
    expect(server.sent('/tickets/1/tags').at(-1)).toEqual({ name: 'Rush', color: '#1d4ed8' })

    click('Add tag')
    fireEvent.dragStart(screen.getByLabelText('Tag name').closest('form'))
    click('Remove tag Rush')
    await until(() => expect(server.sent('/tickets/1/tags/remove')).toEqual([tag]))
    fireEvent.keyDown(screen.getByLabelText('Tag name'), { key: 'Escape' })
    expect(screen.queryByLabelText('Tag name')).toBeNull()
  })
})

describe('managing columns', () => {
  const open = async (board) => {
    server.replies['GET /board'] = { columns: [{ id: 'a', name: 'A' }, { id: 'b', name: 'B' }], placements: [{ ticketId: 1, columnId: 'a' }, { ticketId: 99, columnId: 'b' }], ...board }
    const onChanged = vi.fn()
    render(<ColumnManager shopId={1} onChanged={onChanged} />)
    await until(() => expect(server.requests.length).toBeGreaterThan(0))
    return onChanged
  }

  it('reorders with buttons and by dragging', async () => {
    const onChanged = await open()
    fireEvent.click(await screen.findByLabelText('Move A down'))
    await until(() => expect(onChanged).toHaveBeenCalledTimes(1))
    expect(server.sent('/board/columns/a/move')).toEqual([{}]) // to the end
    click('Move A up')
    await until(() => expect(server.sent('/board/columns/a/move').at(-1)).toEqual({ beforeId: 'b' }))
    const rows = screen.getAllByRole('listitem')
    fireEvent.dragStart(rows[0], drag(''))
    fireEvent.dragOver(rows[1])
    fireEvent.drop(rows[1])
    fireEvent.dragEnd(rows[0])
    await until(() => expect(server.sent('/board/columns/a/move').at(-1)).toEqual({}))
  })

  it('puts the order back when it can’t be saved', async () => {
    await open()
    server.refuse('POST /board/columns/a/move', 500)
    fireEvent.click(await screen.findByLabelText('Move A down'))
    expect(await screen.findByRole('alert')).toBeTruthy()
    await until(() => expect(screen.getAllByRole('listitem')[0].textContent).toContain('A'))
  })

  it('deletes only columns without tickets', async () => {
    const onChanged = await open()
    fireEvent.click((await screen.findAllByText('Delete'))[0])
    expect((await screen.findByRole('alert')).textContent).toContain('Move the 1 ticket(s) out of “A”')
    fireEvent.click(screen.getAllByText('Delete')[1])
    await screen.findByRole('alertdialog')
    decide('Delete the empty', false)
    expect(server.sent('/board/columns/b/delete')).toHaveLength(0)
    fireEvent.click(screen.getAllByText('Delete')[1])
    await screen.findByRole('alertdialog')
    server.replies['GET /board'] = { columns: [{ id: 'a', name: 'A' }], placements: [{ ticketId: 1, columnId: 'a' }] }
    decide('Delete the empty')
    await until(() => expect(onChanged).toHaveBeenCalled())
    expect(server.sent('/board/columns/b/delete')).toHaveLength(1)
    expect(screen.getAllByText('Delete')).toHaveLength(1)
    server.refuse('GET /tickets', 500)
    click('Delete')
    expect((await screen.findByRole('alert')).textContent).toContain('Could not load tickets')
  })

  it('handles an empty or unreachable board', async () => {
    await open({ columns: [] })
    expect(await screen.findByText('No added columns yet.')).toBeTruthy()
    server.refuse('GET /board', 500)
    render(<ColumnManager shopId={1} />)
    expect(await screen.findByRole('alert')).toBeTruthy()
  })
})
