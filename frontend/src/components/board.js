// Estimate and Invoice are always there, so only the columns between them are saved
export const ESTIMATE = { id: 'estimate', name: 'Estimate' }
export const INVOICE = { id: 'invoice', name: 'Invoice' }

/** Which column each ticket is in, and all tickets from top to bottom. Ones nobody moved yet are last in Estimate. */
export function arrange(tickets, placements) {
  const places = new Map(placements.map((p, index) => [p.ticketId, { ...p, index }]))
  const columnOf = (ticket) => places.get(ticket.id)?.columnId || ESTIMATE.id
  const rank = (ticket) => places.get(ticket.id)?.index ?? placements.length + ticket.id
  return { columnOf, ordered: [...tickets].sort((a, b) => rank(a) - rank(b)) }
}

/** The placements after a ticket moves above beforeId, or to the bottom of the column. The server does the same. */
export function place(tickets, placements, { ticketId, columnId, beforeId }) {
  const { columnOf, ordered } = arrange(tickets, placements)
  const next = ordered.map((t) => ({ ticketId: t.id, columnId: columnOf(t) })).filter((p) => p.ticketId !== ticketId)
  const index = next.findIndex((p) => p.ticketId === beforeId && p.columnId === columnId)
  next.splice(index < 0 ? next.length : index, 0, { ticketId, columnId })
  return next
}
