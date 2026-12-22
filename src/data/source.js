// ─────────────────────────────────────────────────────────────────────────────
// CAPA DE DATOS — el único archivo que tienes que tocar para usar datos reales.
//
// 1) Operaciones (VITE_TRADES_URL): lista JSON o CSV con
//      { id, symbol, side, qty, entryTime, exitTime, entryPrice, exitPrice, fees }
//    Una operación SIN exitTime / exitPrice se considera ABIERTA.
//    qty y fees son opcionales (solo afinan el % con comisiones).
//
// 2) Precios en vivo para las abiertas (VITE_QUOTES_URL, opcional):
//      GET <url>?symbols=AAPL,MSFT  →  { "AAPL": 191.23, "MSFT": 412.5 }
//    Se consulta cada VITE_REFRESH_SECONDS segundos (por defecto 10).
//
// 3) n8n (VITE_N8N_URL): webhook del flujo TradingDashboardAPI (carpeta n8n/).
//    Devuelve { open: filas de BUYS, closed: filas de TRANSACTIONS_REGISTER,
//    quotes: { SYMBOL: precio } } y se vuelve a consultar cada VITE_REFRESH_SECONDS.
//
// 4) Supabase (VITE_SUPABASE_URL + VITE_SUPABASE_KEY, recomendado): lee las tablas
//    bot_positions, bot_trades y bot_quotes con la clave publicable (solo lectura).
//    n8n escribe en ellas; el dashboard ya no depende del webhook.
//
// Sin variables → datos de ejemplo con precios simulados.
// ─────────────────────────────────────────────────────────────────────────────
import { generateSampleTrades, generateOpenPositions } from './sampleTrades.js'

function hasSupabaseEnv() {
  return Boolean(import.meta.env.VITE_SUPABASE_URL && import.meta.env.VITE_SUPABASE_KEY)
}

export const CONFIG = {
  supabaseUrl: (import.meta.env.VITE_SUPABASE_URL ?? '').replace(/\/$/, ''),
  supabaseKey: import.meta.env.VITE_SUPABASE_KEY ?? '',
  n8nUrl: import.meta.env.VITE_N8N_URL ?? '',
  tradesUrl: import.meta.env.VITE_TRADES_URL ?? '',
  quotesUrl: import.meta.env.VITE_QUOTES_URL ?? '',
  refreshSeconds: Number(import.meta.env.VITE_REFRESH_SECONDS ?? (hasSupabaseEnv() ? 900 : 300)),
}

const hasSupabase = () => Boolean(CONFIG.supabaseUrl && CONFIG.supabaseKey)
export const isSampleMode = () => !hasSupabase() && !CONFIG.tradesUrl && !CONFIG.n8nUrl
export const sourceLabel = () => (hasSupabase() ? 'En vivo · Supabase' : 'En vivo · n8n')

// Comparte la petición en curso a n8n: si dos componentes (o el doble montaje
// de React en desarrollo) piden datos a la vez, el webhook se llama una sola vez.
let n8nInFlight = null
let supabaseInFlight = null

// ── Varios bots (solo Supabase) ─────────────────────────────────────────────
let currentBot = 'v3'
export const setBot = (id) => { currentBot = id; supabaseInFlight = null }
export const hasBots = () => hasSupabase()

export async function loadBots() {
  if (!hasSupabase()) return []
  return sbGet('bots', 'select=id,name,description&order=sort.asc')
}

async function sbGet(table, query) {
  const res = await fetch(`${CONFIG.supabaseUrl}/rest/v1/${table}?${query}`, {
    headers: { apikey: CONFIG.supabaseKey },
    cache: 'no-store',
  })
  if (!res.ok) throw new Error(`No se pudo leer ${table} de Supabase (${res.status})`)
  return res.json()
}

export async function loadTrades() {
  if (hasSupabase()) {
    supabaseInFlight ??= loadFromSupabase().finally(() => { supabaseInFlight = null })
    return supabaseInFlight
  }
  if (CONFIG.n8nUrl) {
    n8nInFlight ??= loadFromN8n().finally(() => { n8nInFlight = null })
    return n8nInFlight
  }
  let all
  if (isSampleMode()) {
    all = [...generateSampleTrades(), ...generateOpenPositions()]
  } else {
    const res = await fetch(CONFIG.tradesUrl, { cache: 'no-store' })
    if (!res.ok) throw new Error(`No se pudo cargar ${CONFIG.tradesUrl} (${res.status})`)
    const isCsv = CONFIG.tradesUrl.toLowerCase().split('?')[0].endsWith('.csv')
    all = (isCsv ? parseCsv(await res.text()) : await res.json()).map(normalizeTrade)
  }
  const isClosed = (t) => Boolean(t.exitTime) && Number.isFinite(t.exitPrice)
  return { closed: all.filter(isClosed), open: all.filter((t) => !isClosed(t)) }
}

// ── Supabase ────────────────────────────────────────────────────────────────
// Misma forma de filas que las tablas de n8n, así que se reutiliza el mapeo.
async function loadFromSupabase() {
  const bot = encodeURIComponent(currentBot)
  const [open, closed, quotes] = await Promise.all([
    sbGet('bot_positions', `select=*&bot=eq.${bot}&order=buy_time.asc`),
    sbGet('bot_trades', `select=*&bot=eq.${bot}&order=sell_time.asc`),
    sbGet('bot_quotes', 'select=symbol,price'),
  ])
  return mapBotRows({ open, closed, quotes: Object.fromEntries(quotes.map((q) => [q.symbol, Number(q.price)])) })
}

// ── n8n ─────────────────────────────────────────────────────────────────────
// Acepta las tablas nuevas de StockAgentV3 y, por compatibilidad, las de V2:
//   V3  bot_positions: symbol, buy_price, buy_time, buy_reason
//       bot_trades:    symbol, buy_price, buy_time, buy_reason, sell_price, sell_time, sell_reason, pct
//   V2  BUYS: Symbol, Value, createdAt · TRANSACTIONS_REGISTER: STOCK, PERCENTAGE, createdAt
async function loadFromN8n() {
  const res = await fetch(CONFIG.n8nUrl, { cache: 'no-store' })
  if (!res.ok) throw new Error(`No se pudo leer n8n (${res.status})`)
  return mapBotRows(await res.json())
}

function mapBotRows(data) {
  const open = (data.open ?? []).map((r) => ({
    id: `b${r.id}`,
    symbol: String(r.symbol ?? r.Symbol).toUpperCase(),
    side: 'long',
    entryTime: toLocalIso(r.buy_time ?? r.createdAt),
    entryPrice: num(r.buy_price ?? r.Value),
    buyReason: r.buy_reason ?? '',
    exitTime: '',
    exitPrice: NaN,
  }))
  const closed = (data.closed ?? []).map((r) => ({
    id: `t${r.id}`,
    symbol: String(r.symbol ?? r.STOCK).toUpperCase(),
    side: 'long',
    pct: num(r.pct ?? r.PERCENTAGE),
    entryTime: toLocalIso(r.buy_time ?? r.BUY_DATE),
    entryPrice: num(r.buy_price ?? r.BUY_PRICE),
    buyReason: r.buy_reason ?? '',
    exitTime: toLocalIso(r.sell_time ?? r.createdAt ?? r.updatedAt),
    exitPrice: num(r.sell_price ?? r.SELL_PRICE),
    sellReason: r.sell_reason ?? '',
  }))
  return { closed: closed.filter((t) => Number.isFinite(t.pct) && t.exitTime), open, quotes: data.quotes ?? {} }
}

// Fecha UTC de n8n → "AAAA-MM-DDTHH:MM:SS" en la hora local de quien mira.
function toLocalIso(value) {
  if (!value) return ''
  const d = new Date(value)
  if (Number.isNaN(d.getTime())) return ''
  const p = (n) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}:${p(d.getSeconds())}`
}

// Devuelve { SYMBOL: precio }. En modo ejemplo simula pequeños movimientos.
const simulated = {}
export async function loadQuotes(openTrades) {
  const symbols = [...new Set(openTrades.map((t) => t.symbol))]
  if (!symbols.length) return {}
  if (!CONFIG.quotesUrl) {
    for (const t of openTrades) {
      const prev = simulated[t.symbol] ?? t.entryPrice * (1 + (Math.random() - 0.45) * 0.01)
      simulated[t.symbol] = +(prev * (1 + (Math.random() - 0.5) * 0.002)).toFixed(2)
    }
    return { ...simulated }
  }
  const sep = CONFIG.quotesUrl.includes('?') ? '&' : '?'
  const res = await fetch(`${CONFIG.quotesUrl}${sep}symbols=${symbols.join(',')}`, { cache: 'no-store' })
  if (!res.ok) throw new Error(`Precios no disponibles (${res.status})`)
  return res.json()
}

const num = (v) => (v === undefined || v === null || v === '' ? NaN : Number(v))

// Convierte tipos y valida campos mínimos. Ajusta aquí si tu bot usa otros nombres.
export function normalizeTrade(t, i) {
  const trade = {
    id: t.id ?? i + 1,
    symbol: String(t.symbol ?? '').toUpperCase(),
    side: String(t.side || 'long').toLowerCase(),
    qty: num(t.qty) || 1,
    entryTime: String(t.entryTime ?? ''),
    exitTime: t.exitTime ? String(t.exitTime) : '',
    entryPrice: num(t.entryPrice),
    exitPrice: num(t.exitPrice),
    fees: num(t.fees) || 0,
  }
  if (!trade.symbol || !trade.entryTime || !Number.isFinite(trade.entryPrice)) {
    throw new Error(`Operación inválida en la fila ${i + 1}: ${JSON.stringify(t)}`)
  }
  return trade
}

export function parseCsv(text) {
  const lines = text.trim().split(/\r?\n/)
  const headers = lines.shift().split(',').map((h) => h.trim())
  return lines.filter(Boolean).map((line) => {
    const cells = line.split(',')
    return Object.fromEntries(headers.map((h, i) => [h, cells[i]?.trim()]))
  })
}

// ── Tiempo real ─────────────────────────────────────────────────────────────
// Con Supabase, avisa en cuanto el bot escribe algo: compras y ventas
// (bot_positions / bot_trades) y precios nuevos (bot_quotes). El refresco
// periódico queda solo como respaldo por si se corta la conexión.
// Devuelve una función para cancelar la suscripción.
export function subscribeToTrades(onChange) {
  if (!hasSupabase()) return () => {}
  let channel = null
  let client = null
  let timer = null
  let cancelled = false
  const notify = () => { clearTimeout(timer); timer = setTimeout(onChange, 800) } // agrupa varias filas en una sola recarga
  import('@supabase/supabase-js').then(({ createClient }) => {
    if (cancelled) return
    client = createClient(CONFIG.supabaseUrl, CONFIG.supabaseKey, { auth: { persistSession: false } })
    channel = client
      .channel('bot-trades')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'bot_positions' }, notify)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'bot_trades' }, notify)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'bot_quotes' }, notify)
      .subscribe()
  })
  return () => {
    cancelled = true
    clearTimeout(timer)
    if (client && channel) client.removeChannel(channel)
  }
}
