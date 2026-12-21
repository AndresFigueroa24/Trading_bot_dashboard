export const fmtSignedPct = (v, d = 2) => {
  if (!Number.isFinite(v)) return '—'
  const r = Number(Math.abs(v).toFixed(d))
  return (r === 0 ? '' : v > 0 ? '+' : '−') + r.toFixed(d) + '%'
}
export const fmtPct = (v, d = 0) => v.toFixed(d) + '%'
export const fmtPrice = (v) => (Number.isFinite(v) ? v.toLocaleString('es-MX', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) : '—')
export const fmtDuration = (m) => !Number.isFinite(m) ? '—' : (m >= 1440 ? `${Math.floor(m / 1440)} d ${Math.floor((m % 1440) / 60)} h` : m >= 60 ? `${Math.floor(m / 60)} h ${m % 60} min` : `${m} min`)
export const tone = (v) => (v > 0 ? 'pos' : v < 0 ? 'neg' : '')

const MONTHS = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic']
const MONTHS_LONG = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre']
const DOW = ['dom', 'lun', 'mar', 'mié', 'jue', 'vie', 'sáb']

// key: AAAA | AAAA-MM | AAAA-MM-DD | WAAAA-MM-DD (semana) | AAAA-MM-DDTHH:MM:SS
export function labelKey(key, style = 'short') {
  if (key.startsWith('W')) {
    const start = key.slice(1)
    return style === 'long' ? `Semana del ${labelKey(start, 'long')}` : `sem ${labelKey(start)}`
  }
  if (key.length >= 16) {
    return style === 'long' ? `${labelKey(key.slice(0, 10))} ${key.slice(11, 16)}` : key.slice(11, 16)
  }
  if (key.length === 10) {
    const [y, m, d] = key.split('-').map(Number)
    if (style === 'long') return `${DOW[new Date(y, m - 1, d).getDay()]} ${d} ${MONTHS[m - 1]} ${y}`
    return `${d} ${MONTHS[m - 1]}`
  }
  if (key.length === 7) {
    const [y, m] = key.split('-').map(Number)
    return style === 'long' ? `${MONTHS_LONG[m - 1]} ${y}` : `${MONTHS[m - 1]} ${String(y).slice(2)}`
  }
  return key
}

// "16 dic 14:08"
export const fmtDateTime = (iso) => (iso ? `${labelKey(iso.slice(0, 10))} ${iso.slice(11, 16)}` : '—')
