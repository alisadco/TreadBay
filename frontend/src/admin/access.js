import { days, daysLeft, dayFromNow, endOfDay, lastDay } from '../components/dates'

export const KINDS = [
  ['TRIAL', 'Trial', 'Free for a number of days'],
  ['UNTIL', 'Expiration date', 'Works until a date you pick'],
  ['PERMANENT', 'Permanent', 'Never runs out'],
]

export const newAccess = () => ({ kind: 'TRIAL', trialDays: '14', until: dayFromNow(365) })

/** What is wrong with it, or ''. */
export function accessProblem({ kind, trialDays, until }) {
  const n = Number(trialDays)
  if (kind === 'TRIAL' && !(Number.isInteger(n) && n >= 1 && n <= 365)) return 'Enter 1 to 365 trial days.'
  if (kind === 'UNTIL' && !(until >= dayFromNow(0))) return 'Choose a date that hasn’t passed.'
  return ''
}

/** The way the server wants it. */
export const accessRequest = ({ kind, trialDays, until }) => ({
  kind,
  trialDays: kind === 'TRIAL' ? Number(trialDays) : null,
  ends: kind === 'UNTIL' ? endOfDay(until) : null,
})

export const codeGives = (code) =>
  (code.kind === 'TRIAL' ? `Trial, ${days(code.trialDays)}` : code.kind === 'UNTIL' ? `Until ${lastDay(code.ends)}` : 'Permanent')

/** A shop's access in a few words, and the badge color for it. */
export function shopAccess(shop) {
  if (shop.turnedOff) return ['Turned off', 'off']
  if (shop.expired) return [`Ended ${lastDay(shop.accessEnds)}`, 'bad']
  if (shop.access === 'PERMANENT') return ['Permanent', 'good']
  const left = daysLeft(shop.accessEnds)
  if (shop.access === 'TRIAL') return [`Trial, ${days(left)} left`, '']
  return [`Until ${lastDay(shop.accessEnds)}`, left > 14 ? 'good' : '']
}
