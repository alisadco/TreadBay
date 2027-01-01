function csrfToken() {
  const match = document.cookie.match(/(?:^|; )XSRF-TOKEN=([^;]*)/)
  return match ? decodeURIComponent(match[1]) : ''
}

async function post(url, { body, json } = {}) {
  await fetch('/api/health') // makes sure the security token cookie exists
  const headers = { 'X-XSRF-TOKEN': csrfToken() }
  if (json) headers['Content-Type'] = 'application/json'
  return fetch(url, { method: 'POST', headers, body: json ? JSON.stringify(json) : body })
}

// uses the server's own explanation when it gives one
async function refusal(res, fallback) {
  const body = await res.json().catch(() => null)
  return Object.assign(new Error(body?.message || fallback), { status: res.status })
}

export async function getMe() {
  const res = await fetch('/api/auth/me')
  if (res.status === 401) return null
  if (!res.ok) throw new Error('Cannot reach the server. Is Spring Boot running?')
  return res.json()
}

export async function login({ email, password }) {
  const res = await post('/api/auth/login', { body: new URLSearchParams({ email, password }) })
  if (res.status === 401) throw new Error('Wrong email or password.')
  if (res.status === 429) throw await refusal(res, 'Too many tries. Try again later.')
  if (!res.ok) throw new Error('Login failed. Check that the server is running.')
}

export async function register(values) {
  const res = await post('/api/auth/register', { json: values })
  if (res.status === 409) throw new Error('That email already has an account. Log in instead.')
  if (!res.ok) throw await refusal(res, 'Could not create the account. Check that the server is running.')
}

export async function forgotPassword(email) {
  const res = await post('/api/auth/forgot', { json: { email } })
  if (!res.ok) throw await refusal(res, 'Could not send the email. Try again.')
}

export async function resetPassword(token, password) {
  const res = await post('/api/auth/reset', { json: { token, password } })
  if (!res.ok) throw await refusal(res, 'Could not save the password. Try again.')
}

export async function logout() {
  const res = await post('/api/auth/logout')
  if (!res.ok) throw new Error('Could not log out. Try again.')
}

export async function createShop({ name, phone, address, logo, registrationCode }) {
  const res = await post('/api/shops', { json: { name, phone, registrationCode } })
  if (!res.ok) throw await refusal(res, 'Could not create the shop. Check the name and try again.')
  const { id } = await res.json()
  await ticketApi(id).saveProfile({ phone, address, logo })
}

export async function joinShop(code) {
  const res = await post('/api/shops/join', { json: { code } })
  if (res.status === 404) throw new Error('No shop has that code. Check it and try again.')
  if (!res.ok) throw await refusal(res, 'Could not join the shop. Try again.')
}

export async function selectShop(id) {
  const res = await post(`/api/shops/${id}/default`)
  if (!res.ok) throw new Error('Could not switch shops. Try again.')
}

export async function leaveShop(id) {
  const res = await post(`/api/shops/${id}/leave`)
  if (!res.ok) throw await refusal(res, 'Could not leave the shop. Try again.')
}

let pendingSave = Promise.resolve() // saves run one at a time, in order

function inOrder(task) {
  pendingSave = pendingSave.catch(() => {}).then(task)
  return pendingSave
}

export async function getBoard(shopId) {
  await pendingSave.catch(() => {})
  const res = await fetch(`/api/shops/${shopId}/board`)
  if (!res.ok) throw new Error('Could not load the board. Refresh to try again.')
  return res.json()
}

// each change says only what moved, so it can't undo what other people did meanwhile
const changeBoard = (shopId, path, json) => inOrder(async () => {
  const res = await post(`/api/shops/${shopId}/board${path}`, { json })
  if (!res.ok) throw await refusal(res, 'Your last board change was not saved.')
})
export const moveTicket = (shopId, { ticketId, ...to }) => changeBoard(shopId, `/tickets/${ticketId}/move`, to)
export const addColumn = (shopId, column) => changeBoard(shopId, '/columns', column)
export const moveColumn = (shopId, id, beforeId) => changeBoard(shopId, `/columns/${encodeURIComponent(id)}/move`, { beforeId })
export const deleteColumn = (shopId, id) => changeBoard(shopId, `/columns/${encodeURIComponent(id)}/delete`)

export async function findCustomers(shopId, phone) {
  const res = await fetch(`/api/shops/${shopId}/customers?phone=${encodeURIComponent(phone)}`)
  if (!res.ok) throw new Error('Could not look up that phone number.')
  return res.json()
}

export async function getTickets(shopId) {
  const res = await fetch(`/api/shops/${shopId}/tickets`)
  if (!res.ok) throw new Error('Could not load tickets. Refresh to try again.')
  return res.json()
}

// reading and saving under one address
function client(base) {
  async function send(path, body) {
    const res = await post(base + path, { json: body })
    if (!res.ok) throw await refusal(res, 'Could not save. Check the fields and try again.')
    return res.headers.get('content-type')?.includes('json') ? res.json() : null
  }
  async function read(path) {
    const res = await fetch(base + path)
    if (!res.ok) throw await refusal(res, 'Could not load. Try again.')
    return res.json()
  }
  return { read, send }
}

const admin = client('/api/admin')
export const adminApi = {
  // null when this person or this address isn't the admin's
  status: async () => {
    const res = await fetch('/api/admin/login')
    if (res.status === 404) return null
    if (!res.ok) throw await refusal(res, 'Could not open the admin page. Try again.')
    return res.json()
  },
  enterCode: (code) => admin.send('/login', { code }),
  codes: () => admin.read('/codes'),
  makeCode: (code) => admin.send('/codes', code),
  cancelCode: (id) => admin.send(`/codes/${id}/cancel`),
  shops: () => admin.read('/shops'),
  setAccess: (id, access) => admin.send(`/shops/${id}/access`, access),
  turn: (id, off) => admin.send(`/shops/${id}/turn`, { off }),
  resetLink: (id, userId) => admin.send(`/shops/${id}/people/${userId}/reset-link`),
  notes: (id) => admin.read(`/shops/${id}/notes`),
  addNote: (id, body) => admin.send(`/shops/${id}/notes`, { body }),
  deleteNote: (id, noteId) => admin.send(`/shops/${id}/notes/${noteId}/delete`),
}

export function ticketApi(shopId) {
  const { read, send } = client(`/api/shops/${shopId}`)
  return {
    findCustomers: (phone) => read(`/customers?q=${encodeURIComponent(phone)}`),
    getCustomer: (id) => read(`/customers/${id}`),
    addCustomer: (customer) => send('/customers', customer),
    findCars: (plate) => read(`/cars?q=${encodeURIComponent(plate)}`),
    addCar: (customerId, car) => send(`/customers/${customerId}/cars`, car),
    addOwner: (customerId, carId) => send(`/customers/${customerId}/cars/${carId}`),
    editCustomer: (id, customer) => send(`/customers/${id}`, customer),
    removeCar: (customerId, carId) => send(`/customers/${customerId}/cars/${carId}/remove`),
    editCar: (id, car) => send(`/cars/${id}`, car),
    fitment: (carId, model = '') => read(`/cars/${carId}/fitment?model=${encodeURIComponent(model)}`),
    history: (key, id) => read(`/tickets?${key}=${id}`),
    inventory: () => read('/inventory'),
    saveItem: (item) => send('/inventory', item),
    deleteItem: (id) => send(`/inventory/${id}/delete`),
    revenue: (by, end) => read(`/reports/revenue?${new URLSearchParams({
      by, zone: Intl.DateTimeFormat().resolvedOptions().timeZone, ...(end && { end }),
    })}`),
    services: () => read('/services'),
    saveServices: (services) => send('/services', { services }),
    messages: (customerId) => read(`/customers/${customerId}/messages`),
    sendMessage: (customerId, body) => send(`/customers/${customerId}/messages`, { body }),
    setConsent: (customerId, agreed) => send(`/customers/${customerId}/consent`, { agreed }),
    members: () => read('/members'),
    setRole: (userId, role) => send(`/members/${userId}/role`, { role }),
    removeMember: (userId) => send(`/members/${userId}/remove`),
    changeJoinCode: () => send('/join-code'),
    redeemCode: (code) => send('/registration-code', { code }),
    profile: () => read('/profile'),
    saveProfile: (profile) => send('/profile', profile),
    addTag: (id, tag) => send(`/tickets/${id}/tags`, tag),
    removeTag: (id, tag) => send(`/tickets/${id}/tags/remove`, tag),
    ticketServices: (id) => read(`/tickets/${id}/services`),
    noteSummaries: () => read('/notes'),
    notes: (id) => read(`/tickets/${id}/notes`),
    addNote: (id, body) => send(`/tickets/${id}/notes`, { body }),
    readNotes: (id, noteId) => send(`/tickets/${id}/notes/read`, { noteId }),
    deleteNote: (id, noteId) => send(`/tickets/${id}/notes/${noteId}/delete`),
    payments: (id) => read(`/tickets/${id}/payments`),
    addPayment: (id, payment) => send(`/tickets/${id}/payments`, payment),
    refundPayment: (id, paymentId, refund) => send(`/tickets/${id}/payments/${paymentId}/refund`, refund),
    voidPayment: (id, paymentId, reason) => send(`/tickets/${id}/payments/${paymentId}/void`, { reason }),
    newTicket: () => send('/tickets'),
    // waits for a save that is still going, such as one from closing the ticket a moment ago
    getTicket: async (id) => {
      await pendingSave.catch(() => {})
      return read(`/tickets/${id}`)
    },
    // version.current is the version on screen. Each save starts from the one the save before it made
    saveTicket: (id, ticket, version) => inOrder(async () => {
      const saved = await send(`/tickets/${id}`, { ...ticket, version: version.current })
      version.current = saved.version
    }),
    deleteTicket: (id) => send(`/tickets/${id}/delete`),
  }
}
