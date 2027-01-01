import { useEffect, useRef, useState } from 'react'
import ask, { tell } from './ask'
import TicketBoard from './TicketBoard'
import TicketEditor from './TicketEditor'
import { ESTIMATE, INVOICE, place } from './board'
import { addColumn, getBoard, getTickets, moveTicket, ticketApi } from '../api'
import Window from './Window'
import Icon from './Icon'

const LOOK_EVERY = 30000 // for what other people did: moves, changed tickets and new notes

export default function ShopBoard({ shopId, shopName, canDelete = true }) {
  const [query, setQuery] = useState('')
  const [board, setBoard] = useState(null)
  const [tickets, setTickets] = useState([])
  const [notes, setNotes] = useState({}) // what each card shows about its notes, by ticket
  const asked = useRef(0)
  const boardTurn = useRef(0) // goes up with every move and every look, so an older answer never replaces a newer board
  const ticketTurn = useRef(0)
  const dragging = useRef(false)
  const [openId, setOpenId] = useState(null)
  const opened = useRef(null) // the same, for answers that arrive later
  const [loads, setLoads] = useState(0) // starts the open ticket over, with what is on the server
  const [error, setError] = useState('')
  const api = ticketApi(shopId)
  const open = tickets.find((t) => t.id === openId)
  const fail = (e) => setError(e.message)
  const unsaved = useRef('') // why the open ticket can't be saved, if anything

  function show(ticketId) {
    opened.current = ticketId
    setOpenId(ticketId)
  }

  function closeTicket() {
    if (!unsaved.current) return show(null)
    ask(`${unsaved.current}\nClose without saving?`, 'Close without saving', () => show(null))
  }

  function showTickets(list) {
    setTickets(list)
    if (opened.current === null || list.some((t) => t.id === opened.current)) return
    tell(`Someone else deleted ticket #${opened.current}.`)
    show(null)
  }

  async function refresh() {
    const turn = ++ticketTurn.current
    const list = await getTickets(shopId)
    if (turn === ticketTurn.current) showTickets(list)
  }

  async function refreshBoard() {
    const turn = ++boardTurn.current
    const latest = await getBoard(shopId)
    if (turn === boardTurn.current) setBoard(latest)
  }

  // both at once, and never under a card that is being dragged
  async function lookAround() {
    if (dragging.current) return
    const turns = [++boardTurn.current, ++ticketTurn.current]
    const [latest, list] = await Promise.all([getBoard(shopId), getTickets(shopId)])
    if (dragging.current) return
    if (turns[1] === ticketTurn.current) showTickets(list)
    if (turns[0] === boardTurn.current) setBoard(latest)
  }

  useEffect(() => {
    lookAround().catch(fail)
    // eslint-disable-next-line react-hooks/exhaustive-deps -- lookAround only depends on the shop
  }, [shopId])

  async function loadNotes() {
    const turn = ++asked.current
    const list = await ticketApi(shopId).noteSummaries().catch(() => null) // the board works without them
    if (list && turn === asked.current) setNotes(Object.fromEntries(list.map((n) => [n.ticketId, n])))
  }

  useEffect(() => {
    loadNotes()
    const look = () => {
      if (document.hidden) return
      loadNotes()
      lookAround().catch(() => {}) // the next look may work
    }
    const timer = setInterval(look, LOOK_EVERY)
    document.addEventListener('visibilitychange', look)
    return () => { clearInterval(timer); document.removeEventListener('visibilitychange', look) }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- both only depend on the shop
  }, [shopId])

  // shows a change right away; if the server refuses it, the board goes back to how it really is
  async function change(next, saving) {
    boardTurn.current++
    setBoard(next)
    try {
      await saving
      setError('')
    } catch (e) {
      fail(e)
      await Promise.all([refreshBoard(), refresh()]).catch(() => {})
    }
  }

  const move = (to) => change((b) => ({ ...b, placements: place(tickets, b.placements, to) }), moveTicket(shopId, to))
  const add = (column) => change((b) => ({ ...b, columns: [...b.columns, column] }), addColumn(shopId, column))

  async function newTicket() {
    try {
      const { id } = await api.newTicket()
      await refresh()
      show(id)
    } catch (e) {
      fail(e)
    }
  }

  async function remove() {
    opened.current = null // so it isn't taken for someone else's doing
    try {
      await api.deleteTicket(openId)
    } catch (e) {
      opened.current = openId
      throw e
    }
    show(null)
    await refresh()
  }

  async function saveTags(ticketId, { add: added, remove: removed }) {
    try {
      await (added ? api.addTag(ticketId, added) : api.removeTag(ticketId, removed))
      await refresh()
      setError('')
      return true
    } catch (e) {
      fail(e)
      return false
    }
  }

  const words = query.toLowerCase().trim()
  const shown = tickets.filter((t) =>
    [`#${t.id}`, t.car, t.customerName, t.phone, t.phone?.replace(/\D/g, ''), t.service, t.plate]
      .join(' ').toLowerCase().includes(words))

  if (!board) {
    return (
      <>
        <header className="topbar"><h2>Workflow</h2></header>
        {error ? <p role="alert">{error}</p> : <p className="empty">Loading…</p>}
      </>
    )
  }

  return (
    <>
      <header className="topbar">
        <h2>Workflow</h2>
        <div className="search">
          <Icon name="search" size={18} />
          <input type="search" aria-label="Search tickets" placeholder="Search customer, vehicle, plate, service or ticket #"
            maxLength={100} value={query} onChange={(e) => setQuery(e.target.value)} />
        </div>
        <button className="btn-primary" onClick={newTicket}>+ New ticket</button>
      </header>
      {error && <p role="alert">{error}</p>}
      {open && (
        <Window wide key={open.id} onClose={closeTicket}>
        <TicketEditor key={loads} ticket={open} shopName={shopName} canDelete={canDelete}
          columns={[ESTIMATE, ...board.columns, INVOICE]}
          columnId={board.placements.find((p) => p.ticketId === open.id)?.columnId ?? ESTIMATE.id}
          onMove={(columnId) => move({ ticketId: open.id, columnId })} api={api} onDelete={remove} onChanged={refresh} onNotes={loadNotes}
          onProblem={(problem) => { unsaved.current = problem }} onClose={closeTicket}
          onReload={() => setLoads((n) => n + 1)} />
        </Window>
      )}
      {words && shown.length === 0 && (
        <p className="empty" role="status">No tickets match “{query.trim()}”. <button className="link" type="button" onClick={() => setQuery('')}>Clear search</button></p>
      )}
      <TicketBoard tickets={tickets} notes={notes} matches={(t) => shown.includes(t)} columns={board.columns} placements={board.placements}
        onMove={move} onAddColumn={add} onTags={saveTags} onOpen={(t) => show(t.id)} onDrag={(on) => { dragging.current = on }} />
    </>
  )
}
