const NM_PER_FT_LB = 1.3558

// "108 Nm" becomes "80 ft-lb (108 Nm)"
export default function torqueText(torque) {
  const nm = /^(\d+(?:\.\d+)?) ?Nm$/i.exec(torque)
  return nm ? `${Math.round(nm[1] / NM_PER_FT_LB)} ft-lb (${torque})` : torque
}
