import { Fragment, useEffect, useRef, useState } from 'react'
import ask from './ask'

const MAX_NOTE = 1000
const LOOK_EVERY = 10000 // for notes from coworkers
const SAME_BREATH = 5 * 60000 // notes this close together share one name and time

function dayOf(date) {
  const daysAgo = (n) => { const d = new Date(); d.setDate(d.getDate() - n); return d.toDateString() }
  if (date.toDateString() === daysAgo(0)) return 'Today'
  if (date.toDateString() === daysAgo(1)) return 'Yesterday'
  return date.toLocaleDateString([], { month: 'short', day: 'numeric', year: 'numeric' })
}

/** The shop's own chat about a ticket. Customers never see it. */
export default function Notes({ api, ticketId, canDelete, onChanged, onDraft }) {
  const [notes, setNotes] = useState(null)
  const [newFrom, setNewFrom] = useState(null) // the first note that was new when the ticket was opened
  const [text, setText] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [visible, setVisible] = useState(false)
  const read = useRef(null) // the newest note already marked as read
  const asked = useRef(0)
  const log = useRef(null)
  const form = useRef(null)

  function load() {
    const turn = ++asked.current
    return api.notes(ticketId).then((data) => {
      if (turn !== asked.current) return // a later answer is already on its way
      if (read.current === null) {
        read.current = data.lastRead
        setNewFrom(data.notes.find((n) => !n.mine && n.id > data.lastRead)?.id ?? null)
        setError('')
      }
      setNotes(data.notes)
    }).catch((e) => { if (read.current === null) setError(e.message) }) // later on, the next look may work again
  }

  useEffect(() => {
    load()
    const look = () => { if (!document.hidden) load() }
    const timer = setInterval(look, LOOK_EVERY)
    document.addEventListener('visibilitychange', look)
    return () => { clearInterval(timer); document.removeEventListener('visibilitychange', look) }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- a ticket's window never changes to another ticket
  }, [])

  // the newest note sits right above the form, so it can be read when the form is on screen
  useEffect(() => {
    const watcher = new IntersectionObserver((seen) => setVisible(seen.at(-1).isIntersecting))
    watcher.observe(form.current)
    return () => watcher.disconnect()
  }, [])

  useEffect(() => {
    const newest = notes?.findLast((n) => !n.mine)?.id ?? 0
    if (!visible || document.hidden || newest <= (read.current ?? 0)) return
    const before = read.current
    read.current = newest
    api.readNotes(ticketId, newest).then(onChanged).catch(() => { read.current = before }) // tried again at the next look
    // eslint-disable-next-line react-hooks/exhaustive-deps -- only new notes and scrolling matter
  }, [notes, visible])

  useEffect(() => { log.current.scrollTop = log.current.scrollHeight }, [notes?.length])

  const unsent = !!text.trim()
  // eslint-disable-next-line react-hooks/exhaustive-deps -- only a change of the answer matters
  useEffect(() => { onDraft(unsent) }, [unsent])

  async function change(task) {
    setBusy(true)
    setError('')
    try {
      await task()
      await load()
      onChanged()
    } catch (e) {
      setError(e.message)
    }
    setBusy(false)
  }

  function send(e) {
    e.preventDefault()
    if (!unsent || busy) return
    change(async () => {
      await api.addNote(ticketId, text)
      setText('')
    })
  }

  return (
    <section className="box notes">
      <header><h3>Notes</h3><small>Only your shop sees these</small></header>
      <div className="note-log" ref={log} aria-live="polite" tabIndex={0} aria-label="Notes on this ticket" role="log">
        {notes?.length === 0 && <p className="empty">No notes yet.</p>}
        {notes?.map((note, i) => {
          const date = new Date(note.date)
          const last = notes[i - 1]
          const day = dayOf(date)
          const newDay = !last || dayOf(new Date(last.date)) !== day
          const isNew = note.id === newFrom
          const head = newDay || isNew || last.authorId !== note.authorId || date - new Date(last.date) > SAME_BREATH
          return (
            <Fragment key={note.id}>
              {newDay && <div className="note-line">{day}</div>}
              {isNew && <div className="note-line new">New</div>}
              <div className={note.mine ? 'note mine' : 'note'}>
                {!note.mine && <span className="face" aria-hidden="true">{head && note.author.trim()[0]?.toUpperCase()}</span>}
                <div>
                  {head && (
                    <div className="note-head">
                      {!note.mine && <strong>{note.author}</strong>}
                      <small>{date.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}</small>
                    </div>
                  )}
                  <div className="note-body">
                    <p>{note.body}</p>
                    {(note.mine || canDelete) && (
                      <button className="btn-icon" type="button" aria-label={`Delete note: ${note.body.slice(0, 40)}`} title="Delete note" disabled={busy}
                        onClick={() => ask('Delete this note?', 'Delete', () => change(() => api.deleteNote(ticketId, note.id)))}>×</button>
                    )}
                  </div>
                </div>
              </div>
            </Fragment>
          )
        })}
      </div>
      {error && <p role="alert">{error}</p>}
      <form ref={form} onSubmit={send}>
        <textarea aria-label="Write a note" placeholder="Write a note…" rows={1} maxLength={MAX_NOTE} value={text}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing && send(e)} />
        <button className="btn-primary" type="submit" disabled={busy || !unsent}>Send</button>
      </form>
    </section>
  )
}
