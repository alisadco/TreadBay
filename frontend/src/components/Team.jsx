import { useEffect, useState } from 'react'
import { ticketApi } from '../api'
import ask from './ask'
import { ROLES } from './roles'

/** Everyone in the shop, for its owners, who can change what each person may do. */
export default function Team({ shopId, myId, onChanged }) {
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
      if (person.id === myId) await onChanged() // this list goes away with the owner role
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

  const remove = (person) => ask(
    `Remove ${person.name} from this shop? They lose access right away, and the join code changes so they can’t use it to come back.`,
    'Remove', async () => {
      setBusy(true)
      setMessage('')
      try {
        await api.removeMember(person.id)
        setPeople(people.filter((p) => p.id !== person.id))
        setMessage(`${person.name} was removed. The shop has a new join code.`)
        await onChanged()
      } catch (e) {
        setMessage(e.message)
      }
      setBusy(false)
    })

  return (
    <section className="box">
      <h3>People{people && ` (${people.length})`}</h3>
      {people?.map((person) => (
        <div className="person" key={person.id}>
          <div className="summary"><strong>{person.name}{person.id === myId && ' (you)'}</strong><span>{person.email}</span></div>
          <select aria-label={`Role of ${person.name}`} value={person.role} disabled={busy} onChange={(e) => change(person, e.target.value)}>
            {Object.entries(ROLES).map(([role, name]) => <option key={role} value={role}>{name}</option>)}
          </select>
          {person.id !== myId && (
            <button className="btn-danger" type="button" aria-label={`Remove ${person.name}`} disabled={busy} onClick={() => remove(person)}>Remove</button>
          )}
        </div>
      ))}
      <small>Techs can’t see Reports or delete tickets. Managers can. Only owners can change roles, remove people or change the join code.</small>
      {message && <p role="status">{message}</p>}
    </section>
  )
}
