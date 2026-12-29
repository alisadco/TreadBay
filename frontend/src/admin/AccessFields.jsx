import { Field } from '../components/fields'
import { dayFromNow } from '../components/dates'
import { KINDS } from './access'

/** Chooses how long access lasts: for a new code, or for a shop. */
export default function AccessFields({ value, onChange }) {
  const set = (changes) => onChange({ ...value, ...changes })
  return (
    <>
      <div className="access-kinds">
        {KINDS.map(([kind, name, about]) => (
          <button key={kind} type="button" aria-pressed={value.kind === kind} onClick={() => set({ kind })}>
            <span>{name}</span><small>{about}</small>
          </button>
        ))}
      </div>
      {value.kind === 'TRIAL' && (
        <Field label="Trial days" type="number" min="1" max="365" value={value.trialDays} set={(trialDays) => set({ trialDays })} />
      )}
      {value.kind === 'UNTIL' && (
        <Field label="Last day of access" type="date" min={dayFromNow(0)} value={value.until} set={(until) => set({ until })} />
      )}
    </>
  )
}
