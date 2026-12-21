// Cálculo de indicadores, solo en porcentaje.
//
// Supuesto: TODAS las compras son del mismo monto. Con eso:
//   • el resultado de una operación es su % de variación (comisiones incluidas);
//   • el % de un periodo (día, semana, mes, año) es la SUMA de los % de las
//     operaciones cerradas en él = ganancia del periodo ÷ monto de una compra.
//     Ej.: tres operaciones de +1%, −0.5% y +0.8% en un día → día = +1.3%.

const pad = (n) => String(n).padStart(2, '0')
const toKey = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`

export const dayKey = (t) => t.exitTime.slice(0, 10) // AAAA-MM-DD (día de la venta)
export const monthKey = (t) => t.exitTime.slice(0, 7) // AAAA-MM
export const yearKey = (t) => t.exitTime.slice(0, 4) // AAAA
// Semana = lunes de esa semana (AAAA-MM-DD)
export const weekKey = (t) => {
  const d = new Date(dayKey(t) + 'T12:00:00')
  d.setDate(d.getDate() - ((d.getDay() + 6) % 7))
  return 'W' + toKey(d)
}

// % de una operación con precio de salida (o precio actual si sigue abierta).
export function pctChange(t, price = t.exitPrice) {
  const dir = t.side === 'short' ? -1 : 1
  const cost = t.entryPrice * t.qty
  const fees = t.fees || 0
  if (!cost) return ((price - t.entryPrice) / t.entryPrice) * 100 * dir
  return (((price - t.entryPrice) * t.qty * dir - fees) / cost) * 100
}

export const minutesBetween = (a, b) => (a && b ? Math.max(0, Math.round((new Date(b) - new Date(a)) / 60000)) : NaN)

// Si la fuente ya trae el % (n8n), se usa tal cual; si no, se calcula con los precios.
export function prepareClosed(trades) {
  return trades
    .map((t) => ({ ...t, pct: Number.isFinite(t.pct) ? t.pct : pctChange(t), minutes: minutesBetween(t.entryTime, t.exitTime) }))
    .sort((a, b) => a.exitTime.localeCompare(b.exitTime))
}

// % por periodo: suma de los % de sus operaciones.
export function periodReturns(trades, keyFn) {
  const m = new Map()
  for (const t of trades) {
    const k = keyFn(t)
    const g = m.get(k) ?? { key: k, pct: 0, trades: 0, wins: 0 }
    g.pct += t.pct; g.trades += 1; if (t.pct > 0) g.wins += 1
    m.set(k, g)
  }
  return [...m.values()].sort((a, b) => a.key.localeCompare(b.key))
}

export function averageOf(periods) {
  if (!periods.length) return { avg: 0, count: 0, positive: 0, last: null }
  const sum = periods.reduce((s, p) => s + p.pct, 0)
  return {
    avg: sum / periods.length,
    count: periods.length,
    positive: periods.filter((p) => p.pct > 0).length,
    last: periods.at(-1),
  }
}

// Log de eventos: cada compra y cada venta como fila separada.
export function buildLog(closed, open) {
  const rows = []
  for (const t of closed) {
    if (t.entryTime) rows.push({ id: `${t.id}-b`, time: t.entryTime, type: 'buy', symbol: t.symbol, price: t.entryPrice, reason: t.buyReason })
    rows.push({ id: `${t.id}-s`, time: t.exitTime, type: 'sell', symbol: t.symbol, price: t.exitPrice, pct: t.pct, reason: t.sellReason })
  }
  for (const t of open) {
    rows.push({ id: `${t.id}-b`, time: t.entryTime, type: 'buy', symbol: t.symbol, price: t.entryPrice, open: true, reason: t.buyReason })
  }
  return rows.sort((a, b) => b.time.localeCompare(a.time))
}
