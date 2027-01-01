import { fireEvent, render, screen } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import ShopBoard from './ShopBoard'
import { printHtml } from './printHtml'
import { ann, car, click, decide, lookAgain, rotate, server, ticket, tire, topWindow, type, until, startFakeServer } from '../test/fakeServer'

vi.mock('./printHtml', async (original) => ({ ...await original(), printHtml: vi.fn() }))
startFakeServer()
beforeEach(() => printHtml.mockClear())

const saves = () => server.sent('/tickets/1')
const lastSave = () => saves().at(-1)
const total = () => screen.getByText(/^Grand total/).textContent
const pick = (label, value) => fireEvent.change(screen.getByLabelText(label), { target: { value } })

async function openTicket(changes = {}) {
  server.replies['GET /tickets'] = [{ ...ticket, ...changes }]
  render(<ShopBoard shopId={1} shopName="Tires" />)
  fireEvent.click(await screen.findByText('#1', { exact: false }))
  await screen.findByText(/^Grand total/)
}

// types in the search box and returns the button of the canned service it finds
async function findService(words) {
  type('Add a canned service', words)
  return screen.findByRole('button', { name: /^Add (Four tires|Flat repair)$/ })
}

describe('services', () => {
  it('adds a canned service and saves the new total', async () => {
    await openTicket()
    await findService('four')
    expect(screen.getByText('$400.00')).toBeTruthy()
    click('Add Four tires')
    expect(total()).toBe('Grand total: $420.00')
    await until(() => expect(saves()).toHaveLength(1))
    expect(lastSave()).toMatchObject({ customerId: 7, vehicleId: 3, odoIn: null })
    expect(lastSave().services.map((s) => [s.name, s.price])).toEqual([['Rotate', 20], ['Four tires', 400]])
    expect(await screen.findByText('All changes saved')).toBeTruthy()
  })

  it('won’t add more parts than are in stock', async () => {
    server.replies['GET /inventory'] = [{ ...tire, quantity: 3 }]
    await openTicket()
    const add = await findService('four')
    expect(add.disabled).toBe(true)
    expect(screen.getByText('out of stock')).toBeTruthy()
    fireEvent.click(add)
    expect(total()).toBe('Grand total: $20.00')
  })

  it('lists canned services with how many the stock covers', async () => {
    server.replies['GET /inventory'] = [{ ...tire, name: 'Defender 225/65R17', quantity: 9 }]
    const part = { kind: 'part', inventoryId: 5, name: 'Defender 225/65R17', price: 100 }
    server.replies['GET /services'] = [
      { name: 'Four tires', items: JSON.stringify([{ ...part, qty: 4 }]) },
      { name: 'Flat repair', items: '[{"kind":"misc","name":"Patch","qty":1,"price":30}]' },
    ]
    await openTicket()
    const box = screen.getByLabelText('Add a canned service')
    fireEvent.focus(box)
    await until(() => expect(screen.getByRole('button', { name: 'Add Four tires' }).parentElement.textContent).toBe('Four tiresenough for 2$400.00Add'))
    expect(screen.getByRole('button', { name: 'Add Flat repair' }).parentElement.textContent).toContain('no stock needed')
    expect(screen.queryByRole('button', { name: /Defender/ })).toBeNull() // parts are not listed by themselves
    type('Add a canned service', 'zzz')
    expect(screen.getByText('No canned services match.')).toBeTruthy()
    type('Add a canned service', '2256517')
    expect(screen.queryByRole('button', { name: 'Add Flat repair' })).toBeNull()
    const button = () => screen.getByRole('button', { name: 'Add Four tires' })
    click('Add Four tires')
    expect(button().parentElement.textContent).toContain('enough for 1') // still open, to add it again
    click('Add Four tires')
    expect(button().disabled).toBe(true)
    expect(box.value).toBe('2256517')
    expect(total()).toBe('Grand total: $820.00')
    expect(button().parentElement.textContent).toContain('Four tires x2')
    expect(screen.getByText('2 × $400.00 = $800.00')).toBeTruthy()
    // one line for both, with the price of both
    await until(() => expect(lastSave()?.services[1]).toMatchObject({ name: 'Four tires', qty: 2, price: 800 }))
    expect(lastSave().services).toHaveLength(2)
    expect(JSON.parse(lastSave().services[1].extra).base).toBe(800)
    fireEvent.pointerDown(button())
    fireEvent.blur(box) // as on phones, where a tap can take the focus away
    expect(button()).toBeTruthy()
    fireEvent.pointerDown(document.body)
    expect(screen.queryByRole('button', { name: 'Add Four tires' })).toBeNull()
  })

  it('keeps counting stock when a service is added during a save', async () => {
    let answerSave
    server.replies['GET /inventory'] = [{ ...tire, quantity: 12 }]
    await openTicket()
    await findService('four')
    const button = () => screen.getByRole('button', { name: 'Add Four tires' }).parentElement.textContent
    await until(() => expect(button()).toContain('enough for 3'))
    server.replies['POST /tickets/1'] = () => new Promise((resolve) => { answerSave = () => resolve({ version: 4 }) })
    click('Add Four tires')
    await until(() => expect(saves()).toHaveLength(1))
    click('Add Four tires')
    expect(button()).toContain('enough for 1')
    server.replies['GET /inventory'] = [{ ...tire, quantity: 8 }] // what the server knows so far
    answerSave()
    await until(() => expect(saves()).toHaveLength(2))
    expect(button()).toContain('enough for 1')
    server.replies['GET /inventory'] = [{ ...tire, quantity: 4 }]
    answerSave()
    expect(await screen.findByText('All changes saved')).toBeTruthy()
  })

  it('changes the quantity of a saved line, with tax and a discount', async () => {
    server.replies['GET /profile'].taxRate = 10
    server.replies['GET /tickets/1/services'] = [
      { name: 'Patch', qty: 3, price: 99, items: '[]', extra: '{"base":90,"rate":10}' },
      { name: 'Flat repair', qty: 2, price: 66, items: '[{"name":"Patch","kind":"misc","price":30,"qty":1}]', extra: '{"base":60,"rate":10}' },
    ]
    await openTicket()
    expect(screen.getAllByLabelText('Price').map((e) => e.value)).toEqual(['30', '30']) // the price of one
    expect(total()).toBe('Grand total: $165.00')
    const quantity = screen.getAllByLabelText('Quantity')[0]
    fireEvent.change(quantity, { target: { value: '' } })
    expect(screen.getByText('Quantity is required.')).toBeTruthy()
    fireEvent.change(quantity, { target: { value: '100' } })
    expect(screen.getByText('Quantity must be 99 or less.')).toBeTruthy()
    fireEvent.change(quantity, { target: { value: '4' } })
    expect(total()).toBe('Grand total: $198.00')
    // Add finds the saved line, even though the database wrote its items in another order
    fireEvent.click(await findService('flat'))
    await until(() => expect(lastSave()?.services.map((s) => [s.qty, s.price])).toEqual([[4, 132], [3, 99]]))
  })

  it('stops at 30 services', async () => {
    server.replies['GET /tickets/1/services'] = Array(30).fill(rotate)
    await openTicket()
    fireEvent.click(await findService('flat'))
    expect(screen.getAllByText('A ticket can have at most 30 services.')).not.toHaveLength(0)
  })

  it('builds a service from items, with a percent discount', async () => {
    server.replies['GET /tickets/1/services'] = []
    await openTicket()
    click('+ New service')
    click('+ Labor')
    expect(screen.getByText('Name this service to save it.')).toBeTruthy()
    type('Service name', 'Brakes')
    type('Hours', '2')
    type('Amount', '10')
    pick('Dollars or percent', '%')
    expect(total()).toBe('Grand total: $270.00')
    expect(screen.getByText('Discount $30.00, now $270.00')).toBeTruthy()
    pick('Discount or surcharge', 'surcharge')
    await until(() => expect(lastSave()?.services[0].price).toBe(330))
    expect(JSON.parse(lastSave().services[0].extra)).toMatchObject({ base: 300, kind: 'surcharge', percent: true, value: 10 })
  })

  it('edits, collapses and removes a service', async () => {
    await openTicket()
    type('Price', '25')
    expect(total()).toBe('Grand total: $25.00')
    click('Expand')
    expect(screen.getByText('+ Misc')).toBeTruthy()
    click('Collapse')
    expect(screen.queryByText('+ Misc')).toBeNull()
    click('Remove service')
    await until(() => expect(lastSave()?.services).toEqual([]))
  })

  it('holds back a bad price and asks before closing', async () => {
    await openTicket()
    type('Price', '-5')
    expect((await screen.findAllByText('Not saved yet. Price must be 0 or more.')).length).toBeGreaterThan(0)
    expect(saves()).toHaveLength(0)
    click('Close')
    decide('Price must be 0 or more.\nClose without saving?', false)
    expect(total()).toBeTruthy()
    click('Close')
    decide('Close without saving?')
    expect(screen.queryByText(/^Grand total/)).toBeNull()
  })

  it('saves the last change when closed right away', async () => {
    await openTicket()
    type('Price', '33')
    click('Close')
    await until(() => expect(lastSave()?.services[0].price).toBe(33))
    expect(screen.queryByRole('alertdialog')).toBeNull()
  })
})

describe('tax', () => {
  beforeEach(() => { server.replies['GET /profile'].taxRate = 10 })

  it('updates an open ticket when the tax rate has changed', async () => {
    await openTicket()
    await until(() => expect(lastSave()?.services[0].price).toBe(22))
  })

  it('leaves an invoiced ticket at the rate it was billed', async () => {
    server.replies['GET /board'].placements = [{ ticketId: 1, columnId: 'invoice' }]
    server.replies['GET /tickets/1/services'] = [{ ...rotate, price: 21, extra: '{"base":20,"rate":5,"taxLabor":true}' }]
    await openTicket()
    expect(total()).toBe('Grand total: $21.00')
    await new Promise((done) => setTimeout(done, 50))
    expect(saves()).toHaveLength(0)
  })
})

describe('customer and vehicle', () => {
  it('fills in the only car of a customer who is picked', async () => {
    server.replies['GET /customers'] = [ann]
    await openTicket({ customerId: null, vehicleId: null })
    type('Customer', 'ann')
    fireEvent.click(await screen.findByText('Ann Lee, 3135550199, ann@example.com'))
    await until(() => expect(lastSave()).toMatchObject({ customerId: 7, vehicleId: 3 }))
    expect(server.requests.find((r) => r.path === '/customers').query).toBe('q=ann')
  })

  it('clears the vehicle, then the customer', async () => {
    await openTicket()
    fireEvent.click(screen.getAllByText('Clear')[1])
    await until(() => expect(lastSave()).toMatchObject({ customerId: 7, vehicleId: null }))
    fireEvent.focus(screen.getByLabelText('Vehicle')) // offers the customer's own cars
    fireEvent.click(screen.getByText('Red 2019 Honda Fit (ABC123)'))
    await until(() => expect(lastSave()).toMatchObject({ vehicleId: 3 }))
    fireEvent.click(screen.getAllByText('Clear')[0])
    await until(() => expect(lastSave()).toMatchObject({ customerId: null, vehicleId: null }))
  })

  it('finds a car by plate and can add an owner to it', async () => {
    const bob = { ...ann, id: 8, name: 'Bob', cars: [] }
    server.replies['GET /cars'] = [{ car, owners: [ann] }]
    server.replies['GET /customers/8'] = bob
    await openTicket({ customerId: 8, vehicleId: null })
    type('Vehicle', 'abc')
    expect(await screen.findByText('Red 2019 Honda Fit (ABC123): Ann Lee')).toBeTruthy()
    server.replies['GET /customers/8'] = { ...bob, cars: [car] }
    fireEvent.click(screen.getByText('Add Bob as owner of Red 2019 Honda Fit (ABC123)'))
    await until(() => expect(lastSave()).toMatchObject({ customerId: 8, vehicleId: 3 }))
    expect(server.sent('/customers/8/cars/3')).toHaveLength(1)
  })

  it('goes from a new customer to a new car', async () => {
    const saved = { ...ann, cars: [] }
    server.replies['POST /customers'] = saved
    server.replies['POST /customers/7/cars'] = car
    await openTicket({ customerId: null, vehicleId: null })
    fireEvent.focus(screen.getByLabelText('Customer'))
    type('Customer', '3135550199')
    fireEvent.click(await screen.findByText('+ New customer'))
    expect(topWindow().getByLabelText('Phone number').value).toBe('3135550199')
    type('First', 'Ann', topWindow())
    click('+ Add car', topWindow())
    await until(() => expect(topWindow().getByText('Vehicle details')).toBeTruthy())
    for (const [label, value] of [['Year', '2019'], ['Make', 'Honda'], ['Model', 'Fit'], ['Odometer in', '10']]) type(label, value, topWindow())
    click('Close', topWindow())
    await until(() => expect(lastSave()).toMatchObject({ customerId: 7, vehicleId: 3, odoIn: 10 }))
  })

  it('edits the customer and opens one of their cars', async () => {
    await openTicket()
    fireEvent.click(screen.getAllByText('Edit')[0])
    click('Red 2019 Honda Fit (ABC123)', topWindow())
    await until(() => expect(topWindow().getByText('Vehicle details')).toBeTruthy())
    click('Close', topWindow())
    fireEvent.click(screen.getAllByText('Edit')[1])
    expect(topWindow().getByLabelText('Make').value).toBe('Honda')
  })

  it('drops a car that was removed from the customer', async () => {
    await openTicket()
    fireEvent.click(screen.getAllByText('Edit')[0])
    server.replies['GET /customers/7'] = { ...ann, cars: [] }
    click('Remove', topWindow())
    decide('Remove Red 2019 Honda Fit')
    await until(() => expect(lastSave()).toMatchObject({ customerId: 7, vehicleId: null }))
  })
})

describe('payments', () => {
  const payment = { id: 9, method: 'CASH', amount: 20, date: '2026-01-02' }

  it('saves the ticket before taking the payment', async () => {
    await openTicket()
    pick('Method', 'CASH')
    expect(screen.getByLabelText('Amount ($)').value).toBe('20.00')
    server.replies['GET /tickets/1/payments'] = [payment]
    click('Record payment')
    expect(await screen.findByText('Paid in full')).toBeTruthy()
    expect(server.sent('/tickets/1/payments')).toEqual([{ method: 'CASH', amount: 20 }])
    const posts = server.requests.filter((r) => r.method === 'POST').map((r) => r.path)
    expect(posts.indexOf('/tickets/1')).toBeLessThan(posts.indexOf('/tickets/1/payments'))
  })

  it('takes a deposit but not more than the balance', async () => {
    server.replies['GET /tickets/1/payments'] = [{ ...payment, method: 'CARD', amount: 5 }]
    await openTicket()
    expect(await screen.findByText('Deposit paid: $5.00, $15.00 due')).toBeTruthy()
    type('Amount ($)', '15.01')
    click('Record payment')
    expect(screen.getByText('Enter an amount up to $15.00.')).toBeTruthy()
    expect(server.sent('/tickets/1/payments')).toHaveLength(0)
  })

  const at = '2026-01-02T15:00:00Z'

  it('voids a payment with a reason, or says why not', async () => {
    server.replies['GET /tickets/1/payments'] = [{ ...payment, at, by: 'Mike' }]
    await openTicket()
    expect(await screen.findByText(/^Taken by Mike, Jan 2, 2026/)).toBeTruthy()
    click('Void')
    click('Void payment')
    expect(screen.getByText('Say why, for the payment history.')).toBeTruthy()
    type('Reason', ' Wrong ticket ')
    server.refuse('POST /tickets/1/payments/9/void', 409, 'It is invoiced.')
    click('Void payment')
    expect(await screen.findByText('It is invoiced.')).toBeTruthy()
    expect(screen.getByLabelText('Reason').value).toBe(' Wrong ticket ') // to try again
    server.replies['POST /tickets/1/payments/9/void'] = undefined
    server.replies['GET /tickets/1/payments'] = [{ ...payment, at, by: 'Mike', voided: { at, by: 'Sam', reason: 'Wrong ticket' } }]
    click('Void payment')
    expect(await screen.findByText('Unpaid')).toBeTruthy()
    expect(server.sent('/tickets/1/payments/9/void').at(-1)).toEqual({ reason: 'Wrong ticket' })
    expect(screen.getByText(/^Voided by Sam, .*: Wrong ticket$/)).toBeTruthy()
    expect(screen.getByText('2026-01-02, Cash, $20.00').className).toBe('voided')
    expect(screen.queryByRole('button', { name: /^(Void|Refund)$/ })).toBeNull()
  })

  it('refunds part of a payment', async () => {
    server.replies['GET /tickets/1/payments'] = [payment]
    await openTicket()
    fireEvent.click(await screen.findByText('Refund'))
    click('Cancel')
    click('Refund')
    expect(screen.getByLabelText('Refund ($)').value).toBe('20.00')
    type('Reason', 'Returned')
    type('Refund ($)', '20.01')
    click('Record refund')
    expect(screen.getByText('Enter an amount up to $20.00.')).toBeTruthy()
    type('Refund ($)', '5')
    pick('Refund by', 'CARD')
    const refund = { id: 10, method: 'CARD', amount: -5, date: '2026-01-03', at, by: 'Sam', refundOf: 9, reason: 'Returned' }
    server.replies['GET /tickets/1/payments'] = [payment, refund]
    click('Record refund')
    expect(await screen.findByText('Deposit paid: $15.00, $5.00 due')).toBeTruthy()
    expect(server.sent('/tickets/1/payments/9/refund')).toEqual([{ method: 'CARD', amount: 5, reason: 'Returned' }])
    expect(screen.getByText('2026-01-03, Refund, Card, -$5.00')).toBeTruthy()
    expect(screen.getByText(/^Refunded by Sam, .*: Returned$/)).toBeTruthy()
    expect(screen.getAllByText('Void')).toHaveLength(1) // only the refund, while the payment has one
    click('Refund')
    expect(screen.getByLabelText('Refund ($)').value).toBe('15.00')
  })

  it('says when more was paid than the ticket costs', async () => {
    server.replies['GET /tickets/1/payments'] = [{ ...payment, amount: 50 }]
    await openTicket()
    expect(await screen.findByText('Overpaid by $30.00')).toBeTruthy()
  })

  it('leaves refunds and voids to owners and managers', async () => {
    server.replies['GET /tickets/1/payments'] = [payment]
    render(<ShopBoard shopId={1} shopName="Tires" canDelete={false} />)
    fireEvent.click(await screen.findByText('#1', { exact: false }))
    expect(await screen.findByText('2026-01-02, Cash, $20.00')).toBeTruthy()
    expect(screen.queryByRole('button', { name: /^(Void|Refund)$/ })).toBeNull()
  })

  it('only invoices a paid ticket', async () => {
    await openTicket()
    pick('Workflow status', 'invoice')
    expect(screen.getAllByText(/isn’t fully paid/)).not.toHaveLength(0)
    pick('Workflow status', 'work')
    await until(() => expect(server.sent('/board/tickets/1/move')).toEqual([{ columnId: 'work' }]))
  })
})

describe('two people on one ticket', () => {
  it('starts each save from the version the last one made', async () => {
    await openTicket()
    type('Price', '30')
    await until(() => expect(saves()).toHaveLength(1))
    type('Price', '40')
    await until(() => expect(saves()).toHaveLength(2))
    expect(saves().map((s) => s.version)).toEqual([3, 4])
  })

  it('starts from the latest version when the board is behind', async () => {
    server.replies['GET /tickets/1'] = { ...ticket, version: 8, vehicleId: null, odoIn: 500 }
    await openTicket()
    type('Price', '30')
    await until(() => expect(lastSave()).toMatchObject({ version: 8, vehicleId: null, odoIn: 500 }))
  })

  it('keeps what was typed when someone else saved first, until the latest version is loaded', async () => {
    await openTicket()
    server.refuse('POST /tickets/1', 412, 'Someone else changed this ticket.')
    type('Price', '30')
    expect(await screen.findByText(/your last change was not saved/)).toBeTruthy()
    expect(screen.getByLabelText('Price').value).toBe('30')
    expect(screen.getByText('Not all changes are saved')).toBeTruthy()

    click('Record payment') // the total on screen may be wrong
    expect(await screen.findByText('Someone else changed this ticket. Load the latest version first.')).toBeTruthy()
    expect(server.sent('/tickets/1/payments')).toHaveLength(0)
    expect(saves()).toHaveLength(1)
    click('Close')
    decide('was not saved', false)

    server.replies['POST /tickets/1'] = ({ version }) => ({ version: version + 1 })
    server.replies['GET /tickets'] = [{ ...ticket, version: 4 }]
    server.replies['GET /tickets/1/services'] = [{ ...rotate, price: 55 }]
    click('Load the latest version')
    await until(() => expect(screen.getByLabelText('Price').value).toBe('55'))
    expect(screen.queryByText(/your last change was not saved/)).toBeNull()
    expect(saves()).toHaveLength(1)
    type('Price', '60')
    await until(() => expect(lastSave()).toMatchObject({ version: 4, services: [{ price: 60 }] }))
  })
})

describe('what others do to an open ticket', () => {
  it('says that someone changed it, and leaves what was typed alone', async () => {
    await openTicket()
    click('+ New service')
    server.replies['GET /tickets'] = [{ ...ticket, version: 4 }]
    server.replies['GET /tickets/1/services'] = [{ ...rotate, price: 55 }]
    fireEvent.change(screen.getAllByLabelText('Price')[1], { target: { value: '7' } })
    lookAgain()
    expect(await screen.findByText(/Someone else just changed this ticket/)).toBeTruthy()
    expect(screen.getAllByLabelText('Price').map((e) => e.value)).toEqual(['20', '7'])
    click('Load the latest version')
    decide('A service without a name is not saved.', false)
    expect(screen.getAllByLabelText('Price')).toHaveLength(2)
    click('Load the latest version')
    decide('A service without a name is not saved.')
    await until(() => expect(screen.getByLabelText('Price').value).toBe('55'))
    expect(screen.queryByText(/Someone else just changed/)).toBeNull()
  })

  it('doesn’t mistake its own save for someone else’s', async () => {
    await openTicket()
    type('Price', '30')
    server.replies['GET /tickets'] = [{ ...ticket, version: 4 }]
    expect(await screen.findByText('All changes saved')).toBeTruthy()
    lookAgain()
    await new Promise((done) => setTimeout(done, 30))
    expect(screen.queryByText(/Someone else just changed/)).toBeNull()
  })

  it('shows a payment someone else took and a move they made', async () => {
    await openTicket()
    server.replies['GET /tickets'] = [{ ...ticket, paid: 20 }]
    server.replies['GET /tickets/1/payments'] = [{ id: 9, method: 'CASH', amount: 20, date: '2026-01-02' }]
    server.replies['GET /board'].placements = [{ ticketId: 1, columnId: 'work' }]
    lookAgain()
    expect(await screen.findByText('Paid in full')).toBeTruthy()
    expect(screen.getByLabelText('Workflow status').value).toBe('work')
  })

  it('closes when someone deletes it', async () => {
    await openTicket()
    server.replies['GET /tickets'] = []
    lookAgain()
    await screen.findByRole('alertdialog')
    decide('Someone else deleted ticket #1.')
    expect(screen.queryByText(/^Grand total/)).toBeNull()
  })
})

describe('the rest of the ticket', () => {
  it('prints a quantity on one line', async () => {
    server.replies['GET /tickets/1/services'] = [
      { name: 'Flat repair', qty: 4, price: 120, items: '[{"kind":"misc","name":"Hidden patch","qty":1,"price":30}]', extra: '{"base":120}' },
      { name: 'Own job', qty: 2, price: 300, items: '[{"kind":"labor","name":"Work","qty":0.5,"price":300}]', extra: '{"base":300}' },
    ]
    await openTicket()
    click('Print')
    await until(() => expect(printHtml).toHaveBeenCalled())
    const page = printHtml.mock.calls[0][0]
    expect(page).toContain('<td>Flat repair</td><td>4</td><td>$30.00</td><td>$120.00</td>')
    expect(page).toContain('<td>1 hr</td><td>$300.00</td><td>$300.00</td>') // the hours of both
    expect(page).toContain('<td>Labor</td><td>$300.00</td>')
  })

  it('prints a receipt', async () => {
    server.replies['GET /tickets/1/services'] = [
      { ...rotate, price: 380, items: '[{"kind":"part","name":"Tire <x>","qty":4,"price":100}]', extra: '{"base":400,"kind":"discount","value":20}' },
      { ...rotate, price: 160, name: 'Work', items: '[{"kind":"labor","name":"Labor","qty":1,"price":150}]', extra: '{"base":150,"kind":"surcharge","value":10}' },
      { ...rotate, price: 30, name: 'Flat repair', items: '[{"kind":"misc","name":"Hidden patch","qty":1,"price":30}]' },
    ]
    server.replies['GET /tickets/1/payments'] = [{ id: 1, method: 'CARD', amount: 100, date: '2026-01-02' }, { id: 2, method: 'CASH', amount: 60, date: '2026-01-03' },
      { id: 3, method: 'CASH', amount: -10, date: '2026-01-04', refundOf: 2, reason: 'x' }, { id: 4, method: 'CASH', amount: 99, date: '2026-01-05', voided: { by: 'Sam', reason: 'x' } }]
    server.replies['GET /profile'].logo = 'data:image/png;base64,AAAA'
    await openTicket()
    click('Print')
    await until(() => expect(printHtml).toHaveBeenCalled())
    const page = printHtml.mock.calls[0][0]
    for (const text of ['Tire &lt;x&gt;', 'Includes discount', '-$20.00', 'Includes surcharge', '1 hr', 'Card payment, 2026-01-02', 'Cash refund, 2026-01-04', '-$10.00', '$570.00', '$420.00', 'data:image/png']) expect(page).toContain(text)
    expect(page).not.toContain('2026-01-05') // voided
    expect(page).not.toContain('Hidden patch') // canned services print as one line
  })

  it('writes thousands with a comma, except in the box you type in', async () => {
    server.replies['GET /tickets/1/services'] = [{ ...rotate, price: 1250 }]
    server.replies['GET /tickets/1/payments'] = [{ id: 1, method: 'CARD', amount: 1100, date: '2026-01-02' }]
    server.replies['GET /customers/7/messages'] = { messages: [], consent: true, configured: true, warning: '' }
    await openTicket()
    expect(total()).toBe('Grand total: $1,250.00')
    expect(await screen.findByText('Deposit paid: $1,100.00, $150.00 due')).toBeTruthy()
    click('Print')
    await until(() => expect(printHtml).toHaveBeenCalled())
    for (const text of ['$1,250.00', '$1,100.00']) expect(printHtml.mock.calls[0][0]).toContain(text)
    click('Message')
    await until(() => expect(screen.getByLabelText('Pre-made messages').disabled).toBe(false))
    pick('Pre-made messages', '3')
    expect(screen.getByLabelText('Message').value).toContain('is $1,250.00.')
  })

  it('fills in a large balance without a comma, which a number box would refuse', async () => {
    server.replies['GET /tickets/1/services'] = [{ ...rotate, price: 1250 }]
    await openTicket()
    expect(screen.getByLabelText(/^Amount \(/).value).toBe('1250.00')
    type(/^Amount \(/, '2000')
    click('Record payment')
    expect(screen.getByText('Enter an amount up to $1,250.00.')).toBeTruthy()
  })

  it('writes the estimate in an email', async () => {
    server.replies['GET /tickets/1/services'] = [{ ...rotate, qty: 2, price: 1250 }]
    server.replies['GET /customers/7/messages'] = { messages: [], consent: true, configured: true, warning: '' }
    await openTicket()
    click('Message')
    const assign = vi.fn()
    vi.stubGlobal('location', { assign })
    click('Email instead')
    const [address, query] = assign.mock.calls[0][0].split('?')
    expect(address).toBe('mailto:ann@example.com')
    expect(Object.fromEntries(new URLSearchParams(query))).toEqual({
      subject: 'Estimate #1', body: 'Ticket #1\nRotate x2: $1,250.00\nTax: $0.00\nTotal: $1,250.00',
    })
  })

  it('says why printing failed', async () => {
    await openTicket()
    server.refuse('GET /profile', 500)
    click('Print')
    expect(await screen.findAllByText('Could not load. Try again.')).not.toHaveLength(0)
  })

  it('opens messages only when there is a customer', async () => {
    server.replies['GET /customers/7/messages'] = { messages: [], consent: true, configured: true, warning: '' }
    await openTicket()
    click('Message')
    expect(await screen.findByText('No messages yet.')).toBeTruthy()
    click('Close', topWindow())
    fireEvent.click(screen.getAllByText('Clear')[0])
    click('Message')
    expect(screen.getAllByText('Add a customer before sending a message.')).not.toHaveLength(0)
  })

  it('deletes the ticket after asking, without saving it again', async () => {
    await openTicket()
    type('Price', '99')
    server.replies['GET /tickets'] = []
    vi.stubGlobal('confirm', () => false) // what a browser does when its pop-ups are switched off
    click('Delete ticket')
    decide('Delete this ticket?')
    await until(() => expect(screen.queryByText(/^Grand total/)).toBeNull())
    expect(server.sent('/tickets/1/delete')).toHaveLength(1)
    expect(saves()).toHaveLength(0)
  })

  it('stays open when deleting is refused', async () => {
    await openTicket()
    server.refuse('POST /tickets/1/delete', 409, 'Remove its payments first.')
    click('Delete ticket')
    decide('Delete this ticket?')
    expect(await screen.findAllByText('Remove its payments first.')).not.toHaveLength(0)
  })

  it('says when the ticket can’t be loaded', async () => {
    server.refuse('GET /tickets/1/services', 500)
    render(<ShopBoard shopId={1} shopName="Tires" />)
    fireEvent.click(await screen.findByText('#1', { exact: false }))
    expect(await screen.findByText('Could not load. Try again.')).toBeTruthy()
  })
})
