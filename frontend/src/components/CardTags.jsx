import { useState } from 'react'
import TagPill from './TagPill'
import { FieldError } from './fields'
import { tagProblem } from './validate'

const COLORS = ['#c81e1e', '#ea580c', '#f5c400', '#15803d', '#1d4ed8', '#7e22ce', '#db2777', '#4b5563']
const stop = (e) => e.stopPropagation() // keeps clicks and keys here from opening the ticket

/** onChange gets { add: tag } or { remove: tag }. */
export default function CardTags({ tags, onChange }) {
  const [open, setOpen] = useState(false)
  const [name, setName] = useState('')
  const [color, setColor] = useState(COLORS[0])
  const [error, setError] = useState('')

  async function add(e) {
    e.preventDefault()
    const problem = tagProblem(name, tags)
    setError(problem)
    if (problem) return
    if (await onChange({ add: { name: name.trim(), color } })) {
      setName('')
      setOpen(false)
    }
  }

  return (
    <div className="ticket-tags" onClick={stop} onKeyDown={(e) => { stop(e); if (e.key === 'Escape') setOpen(false) }}>
      {tags.map((tag, i) => (open ? (
        <button type="button" key={i} className="tag-delete" aria-label={`Remove tag ${tag.name}`}
          onClick={() => onChange({ remove: tag })}>
          <TagPill {...tag} /> ✕
        </button>
      ) : <TagPill key={i} {...tag} />))}
      {onChange && (
        <button type="button" className="tag-add" aria-label={open ? 'Close tags' : 'Add tag'} aria-expanded={open}
          onClick={() => setOpen(!open)}>{open ? '−' : '+'}</button>
      )}
      {open && (
        <form className="tag-form" noValidate onSubmit={add} draggable onDragStart={(e) => { e.preventDefault(); stop(e) }}>
          <input autoFocus aria-label="Tag name" placeholder="Tag name" maxLength={30} value={name}
            aria-invalid={error ? true : undefined}
            onChange={(e) => { setName(e.target.value); setError('') }} />
          {COLORS.map((c) => (
            <button type="button" key={c} className="tag-dot" aria-label={`Color ${c}`} aria-pressed={color === c}
              style={{ background: c }} onClick={() => setColor(c)} />
          ))}
          <button className="btn-small" type="submit">Add</button>
          <FieldError>{error}</FieldError>
        </form>
      )}
    </div>
  )
}
