import { useEffect, useMemo, useState } from 'react'
import { CONFIG, isSampleMode, loadQuotes, loadTrades, sourceLabel, subscribeToTrades, loadBots, setBot, hasBots } from './data/source.js'
import { averageOf, buildLog, dayKey, minutesBetween, monthKey, pctChange, periodReturns, prepareClosed, weekKey } from './lib/metrics.js'
import { labelKey } from './lib/format.js'
import AfyLogo from './components/AfyLogo.jsx'
import KpiTiles from './components/KpiTiles.jsx'
import PeriodChart from './components/PeriodChart.jsx'
import OpenPositions from './components/OpenPositions.jsx'
import ClosedTable from './components/ClosedTable.jsx'
import LogTable from './components/LogTable.jsx'

const nowIso = () => {
  const d = new Date()
  const p = (n) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}:${p(d.getSeconds())}`
}

// Primer día con operaciones y tiempo transcurrido hasta hoy.
function sinceInfo(trades) {
  if (!trades.length) return null
  const times = trades.map((t) => t.entryTime || t.exitTime).filter(Boolean)
  if (!times.length) return null
  const first = times.reduce((m, x) => (x < m ? x : m)).slice(0, 10)
  const totalDays = Math.max(0, Math.floor((Date.now() - new Date(first + 'T00:00:00')) / 86400000))
  const months = Math.floor(totalDays / 30.44)
  const elapsed = months >= 12
    ? `${Math.floor(months / 12)} ${Math.floor(months / 12) === 1 ? 'año' : 'años'}${months % 12 ? ` y ${months % 12} ${months % 12 === 1 ? 'mes' : 'meses'}` : ''}`
    : months >= 1 ? `${months} ${months === 1 ? 'mes' : 'meses'}` : `${totalDays} ${totalDays === 1 ? 'día' : 'días'}`
  const days = new Set(times.map((x) => x.slice(0, 10))).size
  return { first, elapsed, days }
}

// Bot elegido: ?bot= en la URL, si no el último que se miró.
const initialBot = () => new URLSearchParams(location.search).get('bot') || localStorage.getItem('bot') || ''

export default function App() {
  const [bots, setBots] = useState([])
  const [bot, setBotId] = useState(initialBot)
  const [state, setState] = useState({ status: 'loading' })

  // Lista de bots disponibles (tabla bots de Supabase).
  useEffect(() => {
    if (!hasBots()) return
    loadBots()
      .then((list) => {
        setBots(list)
        setBotId((b) => (list.some((x) => x.id === b) ? b : list[0]?.id ?? ''))
      })
      .catch(() => setBots([]))
  }, [])

  const chooseBot = (id) => {
    if (id === bot) return
    localStorage.setItem('bot', id)
    const url = new URL(location.href)
    url.searchParams.set('bot', id)
    history.replaceState(null, '', url)
    setState({ status: 'loading' })
    setQuotes({ prices: {}, updatedAt: '', error: '' })
    setBotId(id)
  }
  const [quotes, setQuotes] = useState({ prices: {}, updatedAt: '', error: '' })

  // Carga de operaciones. Con datos reales se vuelve a consultar cada refreshSeconds.
  useEffect(() => {
    if (hasBots() && !bot) return // esperando la lista de bots
    if (bot) setBot(bot)
    let alive = true
    const refresh = () =>
      loadTrades()
        .then(({ closed, open, quotes: q }) => {
          if (!alive) return
          setState({ status: 'ready', closed: prepareClosed(closed), open, hasQuotes: Boolean(q) })
          if (q) setQuotes({ prices: q, updatedAt: new Date().toLocaleTimeString('es-MX'), error: '' })
        })
        .catch((error) => alive && setState((s) => (s.status === 'ready' ? s : { status: 'error', error })))
    refresh()
    const id = isSampleMode() ? null : setInterval(refresh, CONFIG.refreshSeconds * 1000)
    const unsubscribe = subscribeToTrades(refresh) // cambios al instante (Supabase)
    // Al volver a la pestaña (p. ej. tras reposo del portátil) recarga por si se perdió algo.
    const onVisible = () => document.visibilityState === 'visible' && !isSampleMode() && refresh()
    document.addEventListener('visibilitychange', onVisible)
    return () => { alive = false; clearInterval(id); unsubscribe(); document.removeEventListener('visibilitychange', onVisible) }
  }, [bot])

  // Precios en vivo de las posiciones abiertas (si la fuente no los trae ya, como n8n)
  const open = state.open
  const hasQuotes = state.hasQuotes
  useEffect(() => {
    if (!open?.length || hasQuotes) return
    let alive = true
    const tick = () =>
      loadQuotes(open)
        .then((prices) => alive && setQuotes({ prices, updatedAt: new Date().toLocaleTimeString('es-MX'), error: '' }))
        .catch((e) => alive && setQuotes((q) => ({ ...q, error: e.message })))
    tick()
    const id = setInterval(tick, (isSampleMode() ? 3 : CONFIG.refreshSeconds) * 1000)
    return () => { alive = false; clearInterval(id) }
  }, [open, hasQuotes])

  const closed = state.closed
  const derived = useMemo(() => {
    if (!closed) return null
    const series = {
      day: periodReturns(closed, dayKey),
      week: periodReturns(closed, weekKey),
      month: periodReturns(closed, monthKey),
    }
    return { series, log: buildLog(closed, open ?? []) }
  }, [closed, open])

  const currentBot = bots.find((b) => b.id === bot)
  if (state.status === 'loading') return <div className="center">Cargando operaciones…</div>
  if (state.status === 'error') return <div className="center error">Error: {state.error.message}</div>

  const { series, log } = derived
  const monthly = averageOf(series.month)
  const tiles = [
    { label: '% promedio diario', unit: 'días', stats: averageOf(series.day) },
    { label: '% promedio semanal', unit: 'semanas', stats: averageOf(series.week) },
    { label: '% promedio mensual', unit: 'meses', stats: monthly },
    {
      label: '% promedio anual',
      stats: { avg: monthly.avg * 12 },
      estimate: `Proyección: promedio mensual × 12, con ${monthly.count} ${monthly.count === 1 ? 'mes' : 'meses'} de datos. No es un resultado real.`,
    },
  ]
  const since = sinceInfo([...state.closed, ...state.open])
  const now = nowIso()
  const openRows = state.open.map((t) => {
    const currentPrice = quotes.prices[t.symbol]
    return { ...t, currentPrice, pct: Number.isFinite(currentPrice) ? pctChange(t, currentPrice) : NaN, minutes: minutesBetween(t.entryTime, now) }
  })

  return (
    <div className="app">
      <header className="hero">
        <div className="hero-nav">
          <span className="wordmark">
            <AfyLogo />
            <b>AFY</b><small>LABS</small>
          </span>
          {bots.length > 1 ? (
            <div className="segmented bot-switch" role="tablist" aria-label="Bot a visualizar">
              {bots.map((b) => (
                <button key={b.id} role="tab" aria-selected={b.id === bot} className={b.id === bot ? 'active' : ''} onClick={() => chooseBot(b.id)}>
                  {b.name}
                </button>
              ))}
            </div>
          ) : (
            <span className="eyebrow">Trading bot · dashboard</span>
          )}
        </div>
        <div className="hero-body">
          <div>
            <span className="eyebrow">{isSampleMode() ? 'Datos de ejemplo' : sourceLabel()}</span>
            <h1>Rendimiento {currentBot ? `· ${currentBot.name}` : 'del bot'}</h1>
            <p>{currentBot?.description ? `${currentBot.description}. ` : ''}Todo en %, como si cada compra fuera del mismo monto.</p>
          </div>
          {since && (
            <div className="since">
              <span className="since-label">Bot en ejecución desde</span>
              <span className="since-value">{labelKey(since.first, 'long')}</span>
              <span className="since-sub">{since.elapsed} · {since.days} días operados</span>
            </div>
          )}
        </div>
      </header>

      <main>
        <KpiTiles items={tiles} />
        <PeriodChart series={series} />
        <section className="grid-2">
          <OpenPositions rows={openRows} updatedAt={quotes.updatedAt} error={quotes.error} />
          <ClosedTable trades={state.closed} />
        </section>
        <LogTable rows={log} />
      </main>
      <footer className="foot">
        <span><i className="block" />AFY Labs · Trading bot</span>
        <span>We make it work.</span>
      </footer>
    </div>
  )
}
