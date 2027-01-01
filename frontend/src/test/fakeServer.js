import { cleanup, configure, fireEvent, screen, waitFor, within } from '@testing-library/react'
import { afterEach, beforeEach, expect, vi } from 'vitest'

configure({ asyncUtilTimeout: 10000 }) // autosave waits 600 ms, and a busy build server is slow

export const car = { id: 3, year: 2019, make: 'Honda', model: 'Fit', trim: '', color: 'Red', plate: 'ABC123', plateState: 'MI', vin: '' }
export const ann = { id: 7, name: 'Ann Lee', firstName: 'Ann', lastName: 'Lee', phone: '3135550199', email: 'ann@example.com', cars: [car] }
export const tire = { id: 5, name: 'Tire', price: 100, cost: 60, quantity: 4, minQty: 2, maxQty: 8 }
export const rotate = { name: 'Rotate', price: 20, items: '[]', extra: '{}' }
export const ticket = {
  id: 1, version: 3, customerId: 7, vehicleId: 3, car: 'Red 2019 Honda Fit', customerName: 'Ann Lee', phone: '3135550199', service: 'Rotate', services: [{ name: 'Rotate', qty: 1 }],
  price: 20, plate: 'MI ABC123', odoIn: null, odoOut: null, tags: [], paid: 0,
}
const shop = { id: 1, name: 'Tires', joinCode: 'ABCD2345', role: 'OWNER', access: 'PERMANENT', accessEnds: null, expired: false, turnedOff: false }

// answers what the real server would for one shop; paths under /api/shops/1 are written without it
const defaults = () => ({
  'GET /api/health': 'ok',
  'GET /api/auth/me': { id: 1, email: 'sam@example.com', fullName: 'Sam', defaultShopId: 1, shops: [shop], needsCode: false },
  'GET /board': { columns: [{ id: 'work', name: 'Working' }], placements: [] },
  'GET /tickets': [ticket],
  'GET /tickets/1': () => server.replies['GET /tickets'].find((t) => t.id === 1),
  'GET /tickets/2': () => server.replies['GET /tickets'].find((t) => t.id === 2),
  'POST /tickets/1': ({ version }) => ({ version: version + 1 }),
  'GET /tickets/1/services': [rotate],
  'GET /tickets/1/payments': [],
  'GET /tickets/1/notes': { lastRead: 0, notes: [] },
  'GET /notes': [],
  'GET /customers/7': ann,
  'GET /inventory': [tire],
  'GET /services': [
    { name: 'Four tires', items: '[{"kind":"part","inventoryId":5,"name":"Tire","qty":4,"price":100}]' },
    { name: 'Flat repair', items: '[{"kind":"misc","name":"Patch","qty":1,"price":30}]' },
  ],
  'GET /reports/revenue': [{ start: '2026-03-01', payments: 1, revenue: 100, tax: 0, cost: 60, profit: 40 }],
  'GET /members': [{ id: 1, name: 'Sam', email: 'sam@example.com', role: 'OWNER' }, { id: 2, name: 'Tia', email: 'tia@example.com', role: 'TECH' }],
  'GET /profile': { name: 'Tires', phone: '', address: '1 Main', logo: '', taxRate: 0, taxLabor: false },
})

export const server = {
  replies: {},
  requests: [],
  onScreen: true, // whether the page counts everything as scrolled into view
  /** Everything posted to a path. */
  sent: (path) => server.requests.filter((r) => r.method === 'POST' && r.path === path).map((r) => r.body),
  /** Makes a request fail, optionally with the server's own explanation. */
  refuse(key, status, message) {
    server.replies[key] = () => new Response(message ? JSON.stringify({ message, fields: {} }) : '', { status })
  },
}

async function answer(url, { method = 'GET', body, headers } = {}) {
  const [path, query = ''] = url.replace(/^\/api\/shops\/1(?=\/)/, '').split('?')
  const data = typeof body === 'string' ? JSON.parse(body) : body
  server.requests.push({ method, path, query, body: data, headers })
  const reply = server.replies[`${method} ${path}`]
  const value = typeof reply === 'function' ? await reply(data, query) : reply
  if (value instanceof Response) return value
  if (value === undefined && method === 'GET') return new Response('', { status: 404 })
  return value === undefined ? new Response(null, { status: 204 })
    : new Response(JSON.stringify(value), { headers: { 'Content-Type': 'application/json' } })
}

/** Call once at the top of a test file. */
export function startFakeServer() {
  beforeEach(() => {
    server.replies = defaults()
    server.requests = []
    server.onScreen = true
    vi.stubGlobal('fetch', vi.fn(answer))
    vi.stubGlobal('IntersectionObserver', class {
      constructor(report) { this.report = report }
      observe() { this.report([{ isIntersecting: server.onScreen }]) }
      disconnect() {}
    })
    // parts of the browser that jsdom leaves out
    HTMLDialogElement.prototype.showModal = function () { this.setAttribute('open', '') }
    Element.prototype.scrollIntoView = () => Promise.resolve() // as newer browsers do
  })
  afterEach(() => {
    cleanup()
    document.querySelectorAll('.ask').forEach((box) => box.remove())
    vi.unstubAllGlobals()
    localStorage.clear()
    window.history.replaceState(null, '', '/') // back to the first page
  })
}

export const type = (label, value, scope = screen) =>
  fireEvent.change(scope.getByLabelText(label), { target: { value } })
export const click = (name, scope = screen) => fireEvent.click(scope.getByRole('button', { name }))
/** Checks what the app's question or notice says, then answers it. */
export const decide = (words, yes = true) => {
  const box = screen.getByRole('alertdialog')
  expect(box.textContent).toContain(words)
  fireEvent.click(within(box).getAllByRole('button').at(yes ? -1 : 0))
}
/** What happens when someone comes back to the tab, and every so often: the page looks for what others did. */
export const lookAgain = () => fireEvent(document, new Event('visibilitychange'))
/** The window opened last. */
export const topWindow = () => within(screen.getAllByRole('dialog').at(-1))
export const until = (check) => waitFor(check)
