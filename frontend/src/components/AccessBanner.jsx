import { days, daysLeft, lastDay } from './dates'
import RedeemCode from './RedeemCode'

const WARN_DAYS = 7

/** Warns the owner before the shop's access ends, and tells everyone once it has. The shop keeps working. */
export default function AccessBanner({ shop, onChanged }) {
  const owner = shop.role === 'OWNER'
  const left = shop.accessEnds ? daysLeft(shop.accessEnds) : Infinity
  if (!shop.expired && !(owner && left <= WARN_DAYS)) return null

  const what = shop.access === 'TRIAL' ? 'trial' : 'access'
  return (
    <section className={`access-banner ${shop.expired ? 'expired' : ''}`} aria-label="Shop access">
      {shop.expired ? (
        <p><strong>This shop’s {what} ended {lastDay(shop.accessEnds)}.</strong>{' '}
          {owner ? 'Enter a new registration code to avoid losing access.' : 'Ask the shop’s owner to renew it.'}</p>
      ) : (
        <p><strong>Your {what} ends in {days(left)}</strong>, after {lastDay(shop.accessEnds)}. Enter a new registration code to renew it.</p>
      )}
      {owner && <RedeemCode shopId={shop.id} onChanged={onChanged} />}
    </section>
  )
}
