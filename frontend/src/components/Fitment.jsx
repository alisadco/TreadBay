import { useState } from 'react'
import torqueText from './torqueText'

// "LT275/65R18" is searched as two words, so "275/65R18 LT" is found too
const searchText = (size) => size.replace(/^LT(?=\d)/i, 'LT ')

const pressureText = ({ frontPsi, rearPsi }) => {
  if (!frontPsi) return ''
  return !rearPsi || rearPsi === frontPsi ? `${frontPsi} psi` : `${frontPsi} psi front, ${rearPsi} psi rear`
}

// a version is only chosen for you when it can't be another one
function sureVersion(versions, trim) {
  if (versions.length === 1) return versions[0].id
  const wanted = (trim ?? '').trim().toLowerCase()
  const matches = versions.filter((v) => v.trims.some((t) => t.toLowerCase() === wanted))
  return matches.length === 1 ? matches[0].id : ''
}

function Setups({ title, setups, onFind }) {
  if (setups.length === 0) return null
  return (
    <div>
      <h4>{title}</h4>
      <ul>
        {setups.map((setup, i) => (
          <li key={i}>
            {[['Front', setup.front], ['Rear', setup.rear]].filter(([, tire]) => tire).map(([axle, tire]) => (
              <button className="btn-small" key={axle} type="button" title="Find services with this tire" onClick={() => onFind(searchText(tire.size))}>
                {setup.rear && `${axle}: `}{tire.label || tire.size}
              </button>
            ))}
            <small>{[setup.front?.rim, setup.rear?.rim !== setup.front?.rim && setup.rear?.rim, pressureText(setup)].filter(Boolean).join(', ')}</small>
          </li>
        ))}
      </ul>
    </div>
  )
}

/** The tire sizes that fit a car. Only looks them up when asked, because lookups are limited per day. */
export default function Fitment({ api, car, onFind }) {
  const [found, setFound] = useState(null)
  const [versionId, setVersionId] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  async function lookUp(model) {
    setLoading(true)
    setError('')
    try {
      const next = await api.fitment(car.id, model)
      setFound(next)
      setVersionId(sureVersion(next.versions, car.trim))
    } catch (e) {
      setError(e.message)
    }
    setLoading(false)
  }

  const version = found?.versions.find((v) => v.id === versionId)
  const specs = version && [
    version.boltPattern && `Bolt pattern ${version.boltPattern}`,
    version.centerBore && `Center bore ${version.centerBore} mm`,
    version.fasteners,
    version.torque && `Torque ${torqueText(version.torque)}`,
  ].filter(Boolean)

  return (
    <div className="fitment">
      {!found && (
        <button className="btn-small" type="button" disabled={loading} onClick={() => lookUp()}>
          {loading ? 'Looking up…' : 'Look up tire sizes'}
        </button>
      )}
      {error && <p role="alert">{error}</p>}
      {found?.models.length === 0 && <p>No tire sizes were found for a {car.year} {car.make}. Check the year and make.</p>}
      {found?.models.length > 0 && (
        <label>Model
          <select value={found.model ?? ''} disabled={loading} onChange={(e) => lookUp(e.target.value)}>
            <option value="" disabled>Choose the model</option>
            {found.models.map((m) => <option key={m.slug} value={m.slug}>{m.name}</option>)}
          </select>
        </label>
      )}
      {found?.model && found.versions.length === 0 && <p>No tire sizes were found for this model.</p>}
      {found?.versions.length > 0 && (
        <label>Engine and trim
          <select value={versionId} disabled={loading} onChange={(e) => setVersionId(e.target.value)}>
            <option value="" disabled>Choose the version</option>
            {found.versions.map((v) => (
              <option key={v.id} value={v.id}>{v.name}{v.trims.length > 0 && ` (${v.trims.join(', ')})`}</option>
            ))}
          </select>
        </label>
      )}
      {version && (
        <>
          <Setups title="Factory sizes" setups={version.setups.filter((s) => s.factory)} onFind={onFind} />
          <Setups title="Other sizes that fit" setups={version.setups.filter((s) => !s.factory)} onFind={onFind} />
          {specs.length > 0 && <small>{specs.join(', ')}</small>}
          <small>Check sizes and pressures against the door placard.</small>
        </>
      )}
    </div>
  )
}
