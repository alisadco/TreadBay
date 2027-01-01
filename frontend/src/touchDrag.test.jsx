import { act, fireEvent, render, screen, within } from '@testing-library/react'
import { useState } from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import TicketBoard from './components/TicketBoard'
import { startFakeServer, ticket } from './test/fakeServer'
import touchDrag from './touchDrag'

startFakeServer()

let stop, onOpen, onMove
const at = (clientX, clientY) => ({ touches: [{ clientX, clientY }], changedTouches: [{ clientX, clientY }] })
const lifted = { touches: [], changedTouches: [{ clientX: 0, clientY: 0 }] }
const card = () => screen.getByRole('region', { name: 'Estimate' }).querySelector('.ticket')
const column = (name) => screen.getByRole('region', { name })
const inColumn = (name) => within(column(name)).queryAllByText(/^#\d/).length
const wait = (ms) => act(() => vi.advanceTimersByTime(ms))

beforeEach(() => {
  vi.useFakeTimers()
  document.elementFromPoint = () => column('Working')
  stop = touchDrag()
  onOpen = vi.fn()
  onMove = vi.fn()
  function Board() {
    const [placements, setPlacements] = useState([])
    return <TicketBoard tickets={[ticket]} columns={[{ id: 'work', name: 'Working' }]} placements={placements} onOpen={onOpen}
      onMove={(to) => { onMove(to); setPlacements([to]) }} />
  }
  render(<Board />)
})
afterEach(() => {
  stop()
  vi.useRealTimers()
  delete document.elementFromPoint
})

describe('dragging with a finger', () => {
  it('moves a ticket after a press and hold', () => {
    fireEvent.touchStart(card(), at(10, 10))
    wait(400)
    expect(document.querySelector('.touch-ghost').textContent).toContain('#1')
    expect(fireEvent.touchMove(card(), at(200, 10))).toBe(false) // the page doesn't scroll along
    wait(50)
    expect(column('Working').className).toContain('over')
    expect(fireEvent.touchEnd(card(), lifted)).toBe(false) // and the ticket doesn't open
    expect(inColumn('Working')).toBe(1)
    expect(onMove).toHaveBeenCalledTimes(1)
    expect(document.querySelector('.touch-ghost')).toBeNull()
    expect(column('Working').className).not.toContain('over')
  })

  it('leaves swipes and taps alone', () => {
    fireEvent.touchStart(card(), at(10, 10))
    expect(fireEvent.touchMove(card(), at(10, 40))).toBe(true)
    wait(400)
    expect(document.querySelector('.touch-ghost')).toBeNull()
    fireEvent.touchStart(card(), at(10, 10))
    expect(fireEvent.touchEnd(card(), lifted)).toBe(true)
    wait(400)
    expect(onMove).not.toHaveBeenCalled()
    expect(card().closest('[draggable="true"]')).toBeTruthy() // a mouse can still drag it
  })

  it('puts the ticket back when the touch is interrupted', () => {
    for (const interrupt of [() => fireEvent.touchCancel(card()), () => fireEvent.touchStart(card(), { touches: [{}, {}] })]) {
      fireEvent.touchStart(card(), at(10, 10))
      wait(400)
      interrupt()
      expect(document.querySelector('.touch-ghost')).toBeNull()
      expect(column('Working').className).not.toContain('over')
    }
    expect(onMove).not.toHaveBeenCalled()
  })

  it('scrolls the board while the finger rests near an edge, faster the closer it is', () => {
    const board = document.querySelector('.board')
    const list = column('Working').querySelector('.board-list')
    const area = (element, sizes, style) => {
      Object.entries(sizes).forEach(([key, value]) => Object.defineProperty(element, key, { value }))
      Object.assign(element.style, style)
      element.getBoundingClientRect = () => ({ left: 0, right: 400, top: 0, bottom: 400 })
    }
    area(board, { scrollWidth: 2000, clientWidth: 400 }, { overflowX: 'auto' })
    area(list, { scrollHeight: 2000, clientHeight: 400 }, { overflowY: 'auto' })
    document.elementFromPoint = () => list
    // how far a moment with the finger here scrolls the board sideways and the list down
    const scrolled = (x, y) => {
      board.scrollLeft = list.scrollTop = 500
      fireEvent.touchMove(card(), at(x, y))
      wait(100)
      return [board.scrollLeft - 500, list.scrollTop - 500]
    }
    fireEvent.touchStart(card(), at(200, 200))
    wait(400)
    expect(scrolled(200, 200)).toEqual([0, 0]) // the middle
    const [near] = scrolled(360, 200)
    const [nearer] = scrolled(395, 200)
    expect(near).toBeGreaterThan(0)
    expect(nearer).toBeGreaterThan(near)
    expect(scrolled(5, 200)[0]).toBeLessThan(0)
    expect(scrolled(200, 395)[1]).toBeGreaterThan(0)
    expect(scrolled(200, 5)[1]).toBeLessThan(0)
    fireEvent.touchEnd(card(), lifted)
    const end = board.scrollLeft
    wait(100)
    expect(board.scrollLeft).toBe(end) // and it stops
  })

  it('does not start from a button', () => {
    const button = card().appendChild(document.createElement('button'))
    fireEvent.touchStart(button, at(10, 10))
    wait(400)
    expect(document.querySelector('.touch-ghost')).toBeNull()
  })
})
