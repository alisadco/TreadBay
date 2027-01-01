import { useEffect, useRef, useState } from 'react'
import ask from './ask'
import TicketBoard from './TicketBoard'
import TicketEditor from './TicketEditor'
import { ESTIMATE, INVOICE, place } from './board'
import { addColumn, getBoard, getTickets, moveTicket, ticketApi } from '../api'
import Window from './Window'
import Icon from './Icon'

const LOOK_EVERY = 30000 // for new notes

export default function ShopBoard({ shopId, shopName, canDelete = true }) {
  const [query, setQuery] = useState('')
  const [board, setBoard] = useState(null)
  const [tickets, setTickets] = useState([])
  const [notes, setNotes] = useState({}) // what each card shows about its notes, by ticket
  const asked = useRef(0)
  const [openId, setOpenId] = useState(null)
  const [loads, setLoads] = useState(0) // starts the open ticket over, with what is on the server
  const [error, setError] = useState('')
  const api = ticketApi(shopId)
  const open = tickets.find((t) => t.id === openId)
  const refresh = async () => setTickets(await getTickets(shopId))
  const fail = (e) => setError(e.message)
  const unsaved = useRef('') // why the open ticket can't be saved, if anything

  function closeTicket() {
    if (!unsaved.current) return setOpenId(null)
    ask(`${unsaved.current}\nClose without saving?`, 'Close without saving', () => setOpenId(null))
  }

  useEffect(() => {
    Promise.all([getBoard(shopId), getTickets(shopId)])
      .then(([b, t]) => { setTickets(t); setBoard(b) })
      .catch(fail)
  }, [shopId])

  async function loadNotes() {
    const turn = ++asked.current
    const list = await ticketApi(shopId).noteSummaries().catch(() => null) // the board works without them
    if (list && turn === asked.current) setNotes(Object.fromEntries(list.map((n) => [n.ticketId, n])))
  }

  useEffect(() => {
    loadNotes()
    const look = () => { if (!document.hidden) loadNotes() }
    const timer = setInterval(look, LOOK_EVERY)
    document.addEventListener('visibilitychange', look)
    return () => { clearInterval(timer); document.removeEventListener('visibilitychange', look) }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- loadNotes only depends on the shop
  }, [shopId])

  // shows a change right away; if the server refuses it, the board goes back to how it really is
  async function change(next, saving) {
    setBoard(next)
    try {
      await saving
      setError('')
    } catch (e) {
      fail(e)
      await Promise.all([getBoard(shopId).then(setBoard), refresh()]).catch(() => {})
    }
  }

  const move = (to) => change((b) => ({ ...b, placements: place(tickets, b.placements, to) }), moveTicket(shopId, to))
  const add = (column) => change((b) => ({ ...b, columns: [...b.columns, column] }), addColumn(shopId, column))

  async function newTicket() {
    try {
      const { id } = await api.newTicket()
      await refresh()
      setOpenId(id)
    } catch (e) {
      fail(e)
    }
  }

  async function remove() {
    await api.deleteTicket(openId)
    setOpenId(null)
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
        onMove={move} onAddColumn={add} onTags={saveTags} onOpen={(t) => setOpenId(t.id)} />
    </>
  )
}
