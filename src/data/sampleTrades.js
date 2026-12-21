// Generador de datos de EJEMPLO. Se usa solo mientras no conectes los datos reales
// (ver src/data/source.js y README.md). Determinista: mismo resultado en cada carga.

const SYMBOLS = [
  ['AAPL', 190], ['MSFT', 410], ['NVDA', 120], ['AMZN', 185], ['GOOGL', 165],
  ['META', 520], ['TSLA', 240], ['AMD', 155], ['NFLX', 680], ['JPM', 205],
  ['V', 280], ['COST', 860], ['CRM', 300], ['UBER', 72], ['PLTR', 45],
]

function mulberry32(seed) {
  return function () {
    seed |= 0; seed = (seed + 0x6d2b79f5) | 0
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

const pad = (n) => String(n).padStart(2, '0')
const fmtDate = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`

export function generateSampleTrades({ from = '2026-06-01', to = '2026-12-16', seed = 42 } = {}) {
  const rnd = mulberry32(seed)
  const prices = Object.fromEntries(SYMBOLS.map(([s, p]) => [s, p]))
  const trades = []
  let id = 1
  const end = new Date(to + 'T12:00:00')
  for (let d = new Date(from + 'T12:00:00'); d <= end; d.setDate(d.getDate() + 1)) {
    const dow = d.getDay()
    if (dow === 0 || dow === 6) continue
    // Deriva de precios diaria
    for (const s of Object.keys(prices)) prices[s] *= 1 + (rnd() - 0.48) * 0.03

    const n = rnd() < 0.08 ? 1 : rnd() < 0.5 ? 2 : 3 // promedio ~2.4 operaciones/día
    const date = fmtDate(d)
    for (let i = 0; i < n; i++) {
      const [symbol] = SYMBOLS[Math.floor(rnd() * SYMBOLS.length)]
      const entryPrice = +(prices[symbol] * (1 + (rnd() - 0.5) * 0.01)).toFixed(2)
      const budget = 3000 + rnd() * 5000
      const qty = Math.max(1, Math.floor(budget / entryPrice))
      const win = rnd() < 0.54
      const move = win ? 0.002 + rnd() * 0.016 : -(0.002 + rnd() * 0.016)
      const exitPrice = +(entryPrice * (1 + move)).toFixed(2)
      const h = 9 + Math.floor(rnd() * 5) + (i > 0 ? 1 : 0)
      const m = Math.floor(rnd() * 60)
      const holdMin = 15 + Math.floor(rnd() * 180)
      const exitTotal = Math.min(h * 60 + m + holdMin, 15 * 60 + 55)
      trades.push({
        id: id++,
        symbol,
        side: 'long',
        qty,
        entryTime: `${date}T${pad(Math.min(h, 15))}:${pad(m)}:00`,
        exitTime: `${date}T${pad(Math.floor(exitTotal / 60))}:${pad(exitTotal % 60)}:00`,
        entryPrice,
        exitPrice,
        fees: +(qty * 0.005 * 2).toFixed(2),
      })
    }
  }
  return trades
}

// Posiciones abiertas de ejemplo (compradas hoy, aún sin vender).
export function generateOpenPositions(date = '2026-12-17') {
  return [
    { id: 90001, symbol: 'NVDA', side: 'long', qty: 40, entryTime: `${date}T10:14:00`, exitTime: '', entryPrice: 121.35, exitPrice: NaN, fees: 0.2 },
    { id: 90002, symbol: 'META', side: 'long', qty: 9, entryTime: `${date}T11:02:00`, exitTime: '', entryPrice: 524.8, exitPrice: NaN, fees: 0.05 },
    { id: 90003, symbol: 'UBER', side: 'long', qty: 70, entryTime: `${date}T13:41:00`, exitTime: '', entryPrice: 71.9, exitPrice: NaN, fees: 0.35 },
  ]
}
