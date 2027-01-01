import CardTags from './CardTags'
import Icon from './Icon'
import { days, daysSince } from './dates'
import { money } from './money'

const CAR_COLORS = {
  White: '#fff', Black: '#111', Gray: '#7a7f85', Silver: '#c9cdd2', Blue: '#1d4ed8', Red: '#c81e1e',
  Green: '#15803d', Brown: '#6f4e37', Tan: '#d2b48c', Yellow: '#f5c400', Orange: '#ea580c',
}

// the same service on two lines is shown once, with both quantities
function groupServices(services) {
  const counts = new Map()
  for (const { name, qty } of services) counts.set(name, (counts.get(name) || 0) + qty)
  return [...counts]
}

export default function TicketCard({ id, car, customerName, phone, services: lines = [], price, plate, tags = [], paid = 0, date, notes, onTags }) {
  const paint = CAR_COLORS[car?.split(' ')[0]]

  const age = date ? daysSince(date) : null
  const services = groupServices(lines)

  return (
    <article className="ticket">
      <header>
        <span>#{id}</span>
        {age !== null && <span className="ticket-age" title={`Ticket opened ${date}`}>{age ? days(age) : 'Today'}</span>}
        {plate && <span className="plate">{plate}</span>}
      </header>
      <h3 title={car}>
        {paint && <span className="car-swatch" style={{ background: paint }} aria-hidden="true" />}
        {car || 'No vehicle'}
      </h3>
      <div className="ticket-customer">
        <span>{customerName || 'No customer'}</span>
        <span>{phone || 'No phone'}</span>
      </div>
      {services.length > 0 && (
        <p className="ticket-service" title={services.map(([name, n]) => (n > 1 ? `${name} x${n}` : name)).join(', ')}>
          {services.map(([name, n], i) => (
            <span key={name}>
              {i > 0 && ', '}
              {name}
              {n > 1 && <> <span className="service-count">x{n}</span></>}
            </span>
          ))}
        </p>
      )}
      {notes?.unread > 0 ? (
        <p className="note-flag new" title={`${notes.author}: ${notes.body}`}>
          <Icon name="note" size={14} /><b>{notes.unread} new</b><span>{notes.author}: {notes.body}</span>
        </p>
      ) : notes?.total > 0 && (
        <p className="note-flag"><Icon name="note" size={14} />{notes.total} {notes.total === 1 ? 'note' : 'notes'}</p>
      )}
      {(onTags || tags.length > 0) && <CardTags tags={tags} onChange={onTags} />}
      <footer>
        {paid > 0 && (
          <span className={paid >= price ? 'badge good' : 'badge'}>{paid >= price ? 'Paid' : `Deposit ${money(paid)}`}</span>
        )}
        <strong className="ticket-price">{money(price)}</strong>
      </footer>
    </article>
  )
}
