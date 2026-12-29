import { cents, sum } from './money'

// a number box being retyped is briefly empty, so it is saved as 0
export const cleanItems = (items) => items.map((i) => ({ ...i, qty: Number(i.qty) || 0, price: Number(i.price) || 0 }))

/** Whether a ticket line is this canned service just as it was added, so another one can raise its quantity. */
export function isSameService(line, items, service) {
  const key = (list) => JSON.stringify(list.map((i) => [i.kind, i.inventoryId ?? null, i.name, Number(i.qty), Number(i.price)]))
  return line.name === service.name && key(items) === key(service.items)
}

// line.price is the price of one before changes (the items' sum when there are items); the result is for all of them
export default function lineMath(line, items, shop, invoiced) {
  const old = line.extra ?? {}
  const qty = Number(line.qty) || 1
  const base = cents((items.length ? sum(items) : Number(line.price) || 0) * qty)
  const value = Math.max(0, Number(old.value) || 0)
  const amount = old.percent ? (base * value) / 100 : value
  const net = Math.max(0, cents(old.kind === 'surcharge' ? base + amount : base - amount))
  const labor = base > 0 ? cents((net * qty * sum(items.filter((i) => i.kind === 'labor'))) / base) : 0
  // invoiced tickets keep the tax rate they were billed with
  const rate = invoiced && line.extra ? old.rate || 0 : Number(shop.taxRate) || 0
  const taxLabor = invoiced && line.extra ? !!old.taxLabor : !!shop.taxLabor
  const tax = cents(((taxLabor ? net : net - labor) * rate) / 100)
  return {
    net, tax, labor, parts: cents(net - labor), adjust: cents(net - base), total: cents(net + tax),
    extra: { base, kind: old.kind ?? 'discount', value, percent: !!old.percent, rate, taxLabor },
  }
}
