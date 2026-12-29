import { useEffect, useState } from 'react'
import { ticketApi } from '../api'
import ask from './ask'
import { ROLES } from './roles'

/** Everyone in the shop, for its owners, who can change what each person may do. */
export default function Team({ shopId, myId, onMyRole }) {
  const api = ticketApi(shopId)
  const [people, setPeople] = useState(null)
  const [message, setMessage] = useState('')
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    ticketApi(shopId).members().then(setPeople).catch((e) => setMessage(e.message))
  }, [shopId])

  async function save(person, role) {
    setBusy(true)
    setMessage('')
    try {
      await api.setRole(person.id, role)
      if (person.id === myId) await onMyRole() // this list goes away with the owner role
      setPeople(people.map((p) => (p.id === person.id ? { ...p, role } : p)))
      setMessage(`${person.name} is now ${role === 'OWNER' ? 'an' : 'a'} ${ROLES[role].toLowerCase()}.`)
    } catch (e) {
      setMessage(e.message)
    }
    setBusy(false)
  }

  function change(person, role) {
    if (person.id !== myId) return save(person, role)
    ask('Give up your owner role? Only another owner can give it back.', 'Give it up', () => save(person, role))
  }

  return (
    <section className="box">
      <h3>People{people && ` (${people.length})`}</h3>
      {people?.map((person) => (
        <div className="person" key={person.id}>
          <div className="summary"><strong>{person.name}{person.id === myId && ' (you)'}</strong><span>{person.email}</span></div>
          <select aria-label={`Role of ${person.name}`} value={person.role} disabled={busy} onChange={(e) => change(person, e.target.value)}>
            {Object.entries(ROLES).map(([role, name]) => <option key={role} value={role}>{name}</option>)}
          </select>
        </div>
      ))}
      <small>Techs can’t see Reports or delete tickets. Managers can. Only owners can change roles.</small>
      {message && <p role="status">{message}</p>}
    </section>
  )
}
