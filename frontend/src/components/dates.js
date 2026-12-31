const DAY = 24 * 60 * 60 * 1000

export const shortDate = (time) => new Date(time).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })

// access stops at midnight, so the last day is the one just before that moment
export const lastDay = (time) => shortDate(new Date(time).getTime() - 1)

/** Whole or partly left days, so the last few hours still count as one. */
export const daysLeft = (time) => Math.max(0, Math.ceil((new Date(time).getTime() - Date.now()) / DAY))

/** How many days ago a date such as 2026-03-01 was. The server's day can be ahead of ours, so never less than 0. */
export function daysSince(text) {
  const [year, month, day] = text.split('-').map(Number)
  return Math.max(0, Math.round((new Date().setHours(0, 0, 0, 0) - new Date(year, month - 1, day)) / DAY))
}

export const days = (count) => `${count} ${count === 1 ? 'day' : 'days'}`

/** What a date box needs for the day this many days from now. */
export function dayFromNow(count) {
  const d = new Date()
  d.setDate(d.getDate() + count)
  return [d.getFullYear(), String(d.getMonth() + 1).padStart(2, '0'), String(d.getDate()).padStart(2, '0')].join('-')
}

/** The moment a day picked in a date box is over. */
export function endOfDay(text) {
  const [year, month, day] = text.split('-').map(Number)
  return new Date(year, month - 1, day + 1).toISOString()
}
