import { cents } from './money'

/** What was taken, minus what was given back. Refunds have negative amounts, and voided entries don't count. */
export const paidIn = (payments) => cents(payments.filter((p) => !p.voided).reduce((sum, p) => sum + Number(p.amount), 0))
/** What can still be given back from one payment. */
export const leftOf = (payment, payments) => paidIn(payments.filter((p) => p.id === payment.id || p.refundOf === payment.id))
