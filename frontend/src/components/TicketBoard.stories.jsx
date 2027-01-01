import { useState } from 'react'
import { place } from './board'
import TicketBoard from './TicketBoard'

const TICKETS = [
  { id: 101, car: 'Blue 2019 Honda Civic EX', customerName: 'Sam Carter', phone: '313-555-0142', services: [{ name: 'Mount and balance', qty: 4 }], price: 120 },
]

function Example({ columns: first = [] }) {
  const [columns, setColumns] = useState(first)
  const [placements, setPlacements] = useState([])
  return <TicketBoard tickets={TICKETS} columns={columns} placements={placements}
    onMove={(to) => setPlacements(place(TICKETS, placements, to))} onAddColumn={(column) => setColumns([...columns, column])} />
}

export default {
  title: 'Tickets/TicketBoard',
  component: Example,
}

export const EstimateOnly = {}
export const WithColumns = {
  args: { columns: [{ id: 'a', name: 'Waiting' }, { id: 'b', name: 'In the bay' }] },
}
