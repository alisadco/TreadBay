import { useEffect, useRef, useState } from 'react'
import Icon from './Icon'
import findStock from './findStock'
import { money } from './money'

const availability = (enoughFor) => {
  if (enoughFor === Infinity) return 'no stock needed'
  return enoughFor > 0 ? `enough for ${enoughFor}` : 'out of stock'
}

/**
 * Lists the shop's canned services and how many of each the stock covers.
 * Children go beside the search box.
 */
export default function ServiceSearch({ services, enoughFor, onTicket, inputRef, query, setQuery, onAdd, children }) {
  const [open, setOpen] = useState(false)
  const box = useRef(null)

  // only a press somewhere else closes the list, so Add can be tapped quickly for each tire
  useEffect(() => {
    if (!open) return
    const close = (e) => { if (!box.current?.contains(e.target)) setOpen(false) }
    document.addEventListener('pointerdown', close, true)
    return () => document.removeEventListener('pointerdown', close, true)
  }, [open])

  // the names of the parts count too, so a tire size finds the services that use that tire
  const found = findStock(services.map((service) => (
    { service, name: [service.name, ...service.items.map((item) => item.name)].join(' | ') })), query)

  return (
    <div className="bar service-search">
      <div className="dropdown" ref={box}
        onBlur={(e) => e.relatedTarget && !e.currentTarget.contains(e.relatedTarget) && setOpen(false)}>
        <div className="search">
          <Icon name="search" size={18} />
          <input ref={inputRef} type="search" aria-label="Add a canned service" placeholder="Add a canned service: name or tire size"
            maxLength={100} autoComplete="off" value={query} onFocus={() => setOpen(true)} onClick={() => setOpen(true)}
            onChange={(e) => { setQuery(e.target.value); setOpen(true) }} />
        </div>
        {open && (
          <div className="menu" onMouseDown={(e) => e.preventDefault()}>
            {found.map(({ service }, i) => {
              const count = enoughFor(service)
              const added = onTicket(service)
              return (
                <div className="service-option" key={i}>
                  <b>{service.name}{added > 0 && <> <span className="service-count">x{added}</span></>}</b>
                  <small>{availability(count)}</small>
                  <strong>{money(service.price)}</strong>
                  <button className="btn-small btn-primary" type="button" aria-label={`Add ${service.name}`} disabled={count < 1}
                    onClick={() => onAdd(service)}>Add</button>
                </div>
              )
            })}
            {found.length === 0 && <span>{services.length ? 'No canned services match.' : 'No canned services yet. Add them on the Services page.'}</span>}
          </div>
        )}
      </div>
      {children}
    </div>
  )
}
