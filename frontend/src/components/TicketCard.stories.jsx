import TicketCard from './TicketCard'

export default {
  title: 'Tickets/TicketCard',
  component: TicketCard,
  args: {
    id: 101,
    car: '2019 Honda Civic EX',
    customerName: 'Sam Carter',
    phone: '313-555-0142',
    services: [{ name: 'Mount and balance', qty: 4 }],
    price: 120,
  },
}

export const Estimate = {}
export const Deposit = { args: { paid: 40, plate: 'MI ABC123' } }
export const Paid = { args: { paid: 120, tags: [{ name: 'Rush', color: '#c81e1e' }] } }
export const NewNote = { args: { notes: { total: 3, unread: 2, author: 'Mike', body: 'Left rear stud is stripped, need approval' } } }
export const ReadNotes = { args: { notes: { total: 3, unread: 0 } } }
export const LongText = {
  args: {
    car: '2022 Chevrolet Silverado 2500 HD High Country',
    services: [{ name: 'Mount and balance', qty: 4 }, { name: 'Replace valve stems, rotate spare and check alignment', qty: 1 }],
    price: 1249.99,
    phone: '',
  },
}
