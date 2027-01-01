import { useEffect, useRef, useState } from 'react'
import ask from './ask'
import CustomerWindow from './CustomerWindow'
import CarWindow from './CarWindow'
import { CustomerSearch, FieldError, SearchField } from './fields'
import Payments from './Payments'
import Messages from './Messages'
import Notes from './Notes'
import useAutosave from './useAutosave'
import lineMath, { cleanItems, isSameService } from './lineMath'
import printReceipt from './printReceipt'
import Window, { WindowHead } from './Window'
import Icon from './Icon'
import ServiceSearch from './ServiceSearch'
import Fitment from './Fitment'
import Items from './Items'
import { cents, money, sum } from './money'
import describe from './describe'
import { MAX_QTY, MAX_TICKET_SERVICES, firstError, serviceErrors } from './validate'

const SAVING = 'Saving…'
const OUTDATED = 412 // what the server answers when someone else saved the ticket first
const outdatedError = () => Object.assign(new Error('Someone else changed this ticket. Load the latest version first.'), { status: OUTDATED })

export default function TicketEditor({ ticket, shopName, api, columns, columnId, canDelete, onMove, onChanged, onNotes, onProblem, onDelete, onClose, onReload }) {
  const [customer, setCustomer] = useState(null)
  const [catalog, setCatalog] = useState([])
  const [chat, setChat] = useState(false)
  const [stock, setStock] = useState([])
  const [serviceQuery, setServiceQuery] = useState('')
  const serviceSearch = useRef(null)
  const added = useRef(0) // how many services were added since the ticket opened
  const [openLines, setOpenLines] = useState([])
  useEffect(() => { api.inventory().then(setStock).catch(() => {}) }, [])
  useEffect(() => {
    api.services()
      .then((list) => setCatalog(list.map((s) => { const items = JSON.parse(s.items); return { name: s.name, items, price: sum(items) } })))
      .catch(() => {}) // the ticket still works without the list
  }, [])
  const [vehicleId, setVehicleId] = useState(ticket.vehicleId)
  const [odo, setOdo] = useState({ odoIn: ticket.odoIn ?? '', odoOut: ticket.odoOut ?? '' })
  const version = useRef(null) // of the ticket on screen
  const [known, setKnown] = useState(null) // the same, for drawing
  const [outdated, setOutdated] = useState(false) // someone else saved it first, so nothing here can be saved
  const [moving, setMoving] = useState(null) // the column that was picked, until the board has it
  const column = moving ?? columnId
  const [paid, setPaid] = useState(Number(ticket.paid) || 0)
  const [lines, setLines] = useState(null)
  const [shop, setShop] = useState(null)
  const [customerForm, setCustomerForm] = useState(null)
  const [carForm, setCarForm] = useState(null)
  const [draft, setDraft] = useState(false) // a note was typed but not sent
  const [error, setError] = useState('')
  const [saveState, setSaveState] = useState('')
  const car = customer?.cars.find((c) => c.id === vehicleId)
  const fail = (e) => {
    setSaveState('')
    if (e.status !== OUTDATED) setError(e.message) // that has a message of its own, with a button
  }

  useEffect(() => {
    // the board may be a little behind. The version comes first, so what is read after it is never older
    api.getTicket(ticket.id).then(async (latest) => [latest, ...await Promise.all([
      latest.customerId ? api.getCustomer(latest.customerId) : null,
      api.ticketServices(ticket.id),
      api.profile(),
    ])]).then(([latest, c, l, profile]) => {
      version.current = latest.version
      setKnown(latest.version)
      setVehicleId(latest.vehicleId)
      setOdo({ odoIn: latest.odoIn ?? '', odoOut: latest.odoOut ?? '' })
      setPaid(Number(latest.paid) || 0)
      setCustomer(c)
      setShop(profile)
      setLines(l.map((line) => {
        const { base, ...extra } = JSON.parse(line.extra || '{}')
        const qty = line.qty ?? 1
        return { ...line, qty, price: cents((base ?? line.price) / qty), saved: line.price, extra } // the price of one
      }))
    }).catch(fail)
  }, [])

  const itemsOf = (l) => (typeof l.items === 'string' ? JSON.parse(l.items) : l.items ?? [])
  const calc = (l, items = itemsOf(l)) => lineMath(l, items, shop, column === 'invoice')
  const named = (lines ?? []).filter((l) => l.name.trim())
  const maths = shop ? named.map((l) => calc(l)) : []

  const errorsOf = (l) => serviceErrors({ ...l, items: itemsOf(l) })
  const problem = named.map((l) => firstError(errorsOf(l))).find(Boolean) ?? ''
  const nameless = (l) => !l.name.trim() && (itemsOf(l).length > 0 || Number(l.price) > 0)
  // asks before closing when something on screen would be lost
  const unsaved = problem || ((lines ?? []).some(nameless) ? 'A service without a name is not saved.' : '')
  const losing = (outdated && 'Your last change to this ticket was not saved.') || unsaved || (draft ? 'The note you typed was not sent.' : '')
  useEffect(() => { onProblem?.(losing) }, [losing])
  useEffect(() => () => onProblem?.(''), [])

  // the board noticed a newer version than the one here, and it isn't from a save that is still going
  const changed = !outdated && ticket.version > known && saveState !== SAVING

  function reload() {
    const extra = unsaved || (draft ? 'The note you typed was not sent.' : '')
    if (!extra) return onReload()
    ask(`${extra}\nLoad the latest version anyway?`, 'Load the latest version', onReload)
  }

  // writes the ticket with any changes that haven't reached state yet
  async function persist(changes = {}) {
    if (outdated) throw outdatedError()
    if (problem) throw new Error(`Not saved yet. ${problem}`)
    const next = { customer, vehicleId, odo, lines, ...changes }
    setSaveState(SAVING)
    const addedBefore = added.current
    const num = (v) => (v === '' ? null : Number(v))
    await api.saveTicket(ticket.id, {
      customerId: next.customer?.id ?? null,
      vehicleId: next.vehicleId,
      odoIn: num(next.odo.odoIn),
      odoOut: num(next.odo.odoOut),
      services: next.lines.filter((l) => l.name.trim()).map((l) => {
        const items = cleanItems(itemsOf(l))
        const math = calc(l, items)
        return { name: l.name, qty: Number(l.qty), price: math.total, items: JSON.stringify(items), extra: JSON.stringify(math.extra) }
      }),
    }, version).catch((e) => {
      if (e.status === OUTDATED) setOutdated(true)
      throw e
    })
    setKnown(version.current)
    setSaveState('All changes saved')
    const newStock = await api.inventory() // saving moved parts in or out of stock
    // a service added meanwhile isn't counted in it yet, and gets a save of its own
    if (added.current === addedBefore) setStock(newStock)
    await onChanged()
  }

  // open tickets pick up a changed tax rate
  useEffect(() => {
    if (!lines || !shop || column === 'invoice') return
    // eslint-disable-next-line react-hooks/set-state-in-effect -- runs once, and saving to the server is the point
    if (lines.some((l) => l.saved !== undefined && calc(l).total !== Number(l.saved))) persist().catch(fail)
  }, [!!lines && !!shop])

  // how many of each inventory part a list of items uses
  const partsUsed = (items) => items.filter((i) => i.kind === 'part' && i.inventoryId)
    .reduce((used, i) => used.set(i.inventoryId, (used.get(i.inventoryId) ?? 0) + (Number(i.qty) || 0)), new Map())
  const onTicket = (service) => (lines ?? []).filter((l) => isSameService(l, itemsOf(l), service)).reduce((n, l) => n + (Number(l.qty) || 0), 0)
  // how many times the stock covers a service; Infinity when it uses no parts from stock
  const enoughFor = (service) => Math.min(...[...partsUsed(service.items)].map(([id, qty]) => {
    const part = stock.find((s) => s.id === id)
    return part && qty > 0 ? Math.max(0, Math.floor(part.quantity / qty)) : Infinity
  }))
  const shortOf = (service) => [...partsUsed(service.items)]
    .map(([id, qty]) => ({ part: stock.find((s) => s.id === id), qty }))
    .find(({ part, qty }) => part && (part.quantity <= 0 || part.quantity < qty))?.part

  function addService(service) {
    const same = lines.findIndex((l) => isSameService(l, itemsOf(l), service) && Number(l.qty) < MAX_QTY)
    if (same < 0 && lines.length >= MAX_TICKET_SERVICES) return setError(`A ticket can have at most ${MAX_TICKET_SERVICES} services.`)
    const short = shortOf(service)
    if (short) return setError(`Not enough ${short.name} in stock (${short.quantity} left).`)
    setError('')
    added.current++
    const used = partsUsed(service.items)
    setStock(stock.map((s) => ({ ...s, quantity: s.quantity - (used.get(s.id) ?? 0) })))
    if (same < 0) setLines([...lines, { ...service, qty: 1 }])
    else setLine(same, 'qty', Number(lines[same].qty) + 1)
  }

  // fill in a car automatically only when the customer has exactly one
  const onlyCar = (c) => (c.cars.length === 1 ? c.cars[0].id : null)

  function attach(nextCustomer, carId = onlyCar(nextCustomer)) {
    setCustomer(nextCustomer)
    setVehicleId(carId)
    persist({ customer: nextCustomer, vehicleId: carId }).catch(fail)
  }

  const setLine = (i, key, value) => setLines(lines.map((l, n) => (n === i ? { ...l, [key]: value } : l)))

  const setItems = (i, items) => setLines(lines.map((l, n) => (n === i ? { ...l, items, price: sum(items) } : l)))

  async function print() {
    try {
      const [profile, payments, canned] = await Promise.all([api.profile(), api.payments(ticket.id), api.services()])
      const cannedNames = new Set(canned.map((s) => s.name.trim()))
      printReceipt({
        shop: profile, payments, total, tax,
        parts: cents(maths.reduce((t, m) => t + m.parts, 0)), labor: cents(maths.reduce((t, m) => t + m.labor, 0)), customer, ticketId: ticket.id, car: car ? describe(car) : '',
        lines: named.map((l, i) => ({ name: l.name, qty: Number(l.qty), each: Number(l.price), price: maths[i].net, adjust: maths[i].adjust, items: cannedNames.has(l.name.trim()) ? [] : itemsOf(l) })),
      })
    } catch (e) {
      fail(e)
    }
  }

  function send() {
    const text = [`Ticket #${ticket.id}`, ...named.map((l, i) => `${l.name}${l.qty > 1 ? ` x${l.qty}` : ''}: ${money(maths[i].net)}`), `Tax: ${money(tax)}`, `Total: ${money(total)}`]
    window.location.assign(`mailto:${customer?.email ?? ''}?subject=${encodeURIComponent(`Estimate #${ticket.id}`)}&body=${encodeURIComponent(text.join('\n'))}`)
  }

  const addOwner = (match) => api.addOwner(customer.id, match.id)
    .then(() => api.getCustomer(customer.id)).then((c) => attach(c, match.id)).catch(fail)

  // one dropdown row per owner, so picking a car also fills in the customer
  const findVehicles = async (q) => (await api.findCars(q)).flatMap(({ car: match, owners }) => {
    const rows = owners.map((o) => ({
      key: `${match.id}-${o.id}`, label: `${describe(match)}: ${o.name}`, pick: () => attach(o, match.id),
    }))
    if (customer && !owners.some((o) => o.id === customer.id)) {
      rows.push({ key: `${match.id}-add`, label: `Add ${customer.name} as owner of ${describe(match)}`,
        pick: () => addOwner(match) })
    }
    return rows
  })

  const total = cents(maths.reduce((t, m) => t + m.total, 0))
  const tax = cents(maths.reduce((t, m) => t + m.tax, 0))

  const autosave = useAutosave(
    lines && shop && JSON.stringify([customer?.id, vehicleId, odo, lines]),
    () => { setError(''); return persist() }, fail)

  async function changeColumn(next) {
    if (next === 'invoice' && !(total > 0 && paid >= total - 0.001)) {
      return setError('This ticket isn’t fully paid, so it can’t go to Invoice.')
    }
    setError('')
    setMoving(next)
    await autosave.flush() // parts are saved before stock is counted
    onMove(next)
    setMoving(null)
  }

  if (!lines || !shop) return <div className="empty">{error || 'Loading…'}</div>

  return (
    <div className="ticket-page">
      <WindowHead onClose={onClose}>
        <div>
          <h2>#{ticket.id}: {lines[0]?.name || 'New ticket'}{lines.length > 1 && ` and ${lines.length - 1} more`}</h2>
          <small role="status">{unsaved || outdated ? 'Not all changes are saved' : saveState}</small>
        </div>
        <label>Workflow status
          <select value={column} onChange={(e) => changeColumn(e.target.value)}>
            {columns.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
        </label>
        <button type="button" onClick={() => (customer ? setChat(true) : setError('Add a customer before sending a message.'))}>Message</button>
        <button type="button" onClick={print}>Print</button>
      </WindowHead>
      {outdated && (
        <p role="alert">Someone else changed this ticket, so your last change was not saved. Load the latest version, then make your change again.{' '}
          <button className="btn-small" type="button" onClick={reload}>Load the latest version</button>
        </p>
      )}
      {changed && (
        <p className="notice" role="status">Someone else just changed this ticket.{' '}
          <button className="btn-small" type="button" onClick={reload}>Load the latest version</button>
        </p>
      )}
      {error && <p role="alert">{error}</p>}
      <div className="order">
      <div className="stack">
      <div className="pair">
        <section className="box">
          {customer ? (
            <>
              <div className="bar">
                <h3 className="grow">Customer</h3>
                <button className="btn-small" type="button" onClick={() => setCustomerForm({ customer })}>Edit</button>
                <button className="btn-small" type="button" onClick={() => {
                  setCustomer(null)
                  setVehicleId(null)
                  persist({ customer: null, vehicleId: null }).catch(fail)
                }}>Clear</button>
              </div>
              <div className="summary">
                <strong>{customer.name}</strong>
                {customer.phone && <a href={`tel:${customer.phone}`}>{customer.phone}</a>}
                <span>{customer.email}</span>
              </div>
            </>
          ) : (
            <CustomerSearch api={api} onPick={(c) => attach(c)} onNew={(prefill) => setCustomerForm({ prefill })} />
          )}
        </section>
        <section className="box">
          {car ? (
            <>
              <div className="bar">
                <h3 className="grow">Vehicle</h3>
                <button className="btn-small" type="button" onClick={() => setCarForm({ car })}>Edit</button>
                <button className="btn-small" type="button" onClick={() => {
                  setVehicleId(null)
                  persist({ vehicleId: null }).catch(fail)
                }}>Clear</button>
              </div>
              <div className="summary">
                <strong>{describe(car)}</strong>
                {car.vin && <span>VIN {car.vin}</span>}
                <span>Odometer in {odo.odoIn === '' ? '-' : odo.odoIn}, out {odo.odoOut === '' ? '-' : odo.odoOut}</span>
              </div>
              <Fitment key={`${car.id} ${describe(car)}`} api={api} car={car} onFind={(size) => { setServiceQuery(size); serviceSearch.current.focus() }} />
            </>
          ) : (
            <SearchField key={customer?.id ?? 'none'} label="Vehicle" placeholder="Plate, VIN, year, make or model"
              newLabel="+ New vehicle" search={findVehicles} onNew={() => setCarForm({})}
              preset={(customer?.cars ?? []).map((c) => ({
                key: c.id, label: describe(c), pick: () => attach(customer, c.id),
              }))} />
          )}
        </section>
      </div>

      <section className="box">
      <h3>Services ({lines.length})</h3>
      <ServiceSearch services={catalog} enoughFor={enoughFor} onTicket={onTicket} inputRef={serviceSearch} query={serviceQuery} setQuery={setServiceQuery}
        onAdd={addService}>
        <button className="btn-primary" type="button" disabled={lines.length >= MAX_TICKET_SERVICES} onClick={() => {
          setLines([...lines, { name: '', qty: 1, price: 0, items: [] }])
          setOpenLines([...openLines, lines.length])
        }}>+ New service</button>
      </ServiceSearch>
      {lines.length === 0 && <p className="empty">Nothing on this ticket yet. Add a canned service, or a new one.</p>}
      {lines.map((line, i) => {
        const open = openLines.includes(i)
        const items = itemsOf(line)
        const math = calc(line)
        const errors = errorsOf(line)
        const change = (changes) => setLine(i, 'extra', { ...math.extra, ...changes })
        return (
          <div key={i} className="service-card">
            <div className="bar">
              <input aria-label="Service name" maxLength={200} value={line.name} aria-invalid={nameless(line) || errors.name ? true : undefined} onChange={(e) => setLine(i, 'name', e.target.value)} />
              <input aria-label="Quantity" title="Quantity" type="number" min="1" max={MAX_QTY} step="1" aria-invalid={errors.qty ? true : undefined}
                value={line.qty} onChange={(e) => setLine(i, 'qty', e.target.value)} />
              <span aria-hidden="true">×</span>
              <input aria-label="Price" title="Price of one" type="number" min="0" step="0.01" aria-invalid={errors.price ? true : undefined} readOnly={items.length > 0}
                value={line.price} onChange={(e) => setLine(i, 'price', e.target.value)} />
              <button className="btn-icon" type="button" aria-label={open ? 'Collapse' : 'Expand'} aria-expanded={open}
                onClick={() => setOpenLines(open ? openLines.filter((n) => n !== i) : [...openLines, i])}><Icon name={open ? 'close' : 'open'} /></button>
              <button className="btn-icon" type="button" aria-label="Remove service" onClick={() => {
                setLines(lines.filter((_, n) => n !== i))
                setOpenLines([])
              }}>×</button>
            </div>
            <FieldError>{nameless(line) ? 'Name this service to save it.' : firstError(errors)}</FieldError>
            {line.qty > 1 && <small>{line.qty} × {money(line.price)} = {money(math.extra.base)}</small>}
            {math.adjust !== 0 && <small>{math.adjust < 0 ? 'Discount' : 'Surcharge'} {money(Math.abs(math.adjust))}, now {money(math.net)}</small>}
            {open && (
              <>
                <Items blockEmpty items={items} stock={stock} onChange={(next) => setItems(i, next)} />
                <div className="bar adjust">
                  <select aria-label="Discount or surcharge" value={math.extra.kind} onChange={(e) => change({ kind: e.target.value })}>
                    <option value="discount">Discount</option>
                    <option value="surcharge">Surcharge</option>
                  </select>
                  <input aria-label="Amount" type="number" min="0" step="any" placeholder="0" aria-invalid={errors.extra ? true : undefined} value={line.extra?.value || ''}
                    onChange={(e) => change({ value: e.target.value })} />
                  <select aria-label="Dollars or percent" value={math.extra.percent ? '%' : '$'} onChange={(e) => change({ percent: e.target.value === '%' })}>
                    <option>$</option>
                    <option>%</option>
                  </select>
                </div>
              </>
            )}
          </div>
        )
      })}
      </section>
      <Notes api={api} ticketId={ticket.id} canDelete={canDelete} onChanged={onNotes} onDraft={setDraft} />
      </div>
      <aside className="stack">
        <section className="box">
          <div className="money-row">Subtotal: <b>{money(cents(total - tax))}</b></div>
          <div className="money-row">Tax: <b>{money(tax)}</b></div>
          <div className="money-row grand">Grand total: <b>{money(total)}</b></div>
        </section>
        <Payments api={api} canManage={canDelete} ticketId={ticket.id} total={total} latestPaid={ticket.paid} beforePay={persist} onLoad={setPaid}
          onChange={(paidSum) => { setPaid(paidSum); setError(''); onChanged() }} />
        {canDelete && <button className="btn-danger" type="button" onClick={() => ask('Delete this ticket?', 'Delete', () => {
          autosave.cancel()
          setError('')
          onDelete().catch(fail)
        })}>Delete ticket</button>}
      </aside>
      </div>

      {chat && customer && (
        <Window onClose={() => setChat(false)}>
          <Messages api={api} customer={customer} car={car ? describe(car) : 'car'} total={total}
            shopName={shopName} onEmail={send} onClose={() => setChat(false)} />
        </Window>
      )}
      {carForm && (
        <CarWindow api={api} car={carForm.car} owner={customer} odo={odo}
          onPickOwner={setCustomer} onNewOwner={(prefill) => setCustomerForm({ prefill })}
          onSaved={async (c, id, nextOdo) => {
            setCustomer(c)
            setVehicleId(id)
            setOdo(nextOdo)
            await persist({ customer: c, vehicleId: id, odo: nextOdo })
          }}
          onClose={() => setCarForm(null)} />
      )}
      {customerForm && (
        <CustomerWindow api={api} {...customerForm}
          onSaved={(c, removedId) => {
            const keep = vehicleId !== removedId && c.cars.some((x) => x.id === vehicleId)
            attach(c, keep ? vehicleId : onlyCar(c))
            setCustomerForm(customerForm.customer ? { customer: c } : null)
          }}
          onAddCar={(c) => { attach(c, vehicleId); setCustomerForm(null); setCarForm({}) }}
          onEditCar={(c) => { setCustomerForm(null); setCarForm({ car: c }) }}
          onClose={() => setCustomerForm(null)} />
      )}
    </div>
  )
}
