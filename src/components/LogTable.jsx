import { useState } from 'react'
import { fmtSignedPct, fmtPrice, labelKey, tone } from '../lib/format.js'

const PAGE = 100
const REASONS = {
  drop_from_open: '−2% desde apertura',
  drop_from_high: '−2.5% desde máximo',
  take_profit: 'take profit',
  stop_loss: 'stop loss',
  time_limit: 'límite de 2 días',
  trailing_stop: 'stop dinámico',
  manual: 'cierre manual',
  gap_up: 'hueco alcista',
  end_of_day: 'cierre del día',
}
const FILTERS = [
  { id: 'all', label: 'Todo' },
  { id: 'buy', label: 'Compras' },
  { id: 'sell', label: 'Ventas' },
]

export default function LogTable({ rows }) {
  const [filter, setFilter] = useState('all')
  const [query, setQuery] = useState('')
  const [limit, setLimit] = useState(PAGE)
  const q = query.trim().toUpperCase()
  const list = rows.filter((r) => (filter === 'all' || r.type === filter) && (!q || r.symbol.includes(q)))
  return (
    <section className="card">
      <div className="card-head">
        <div>
          <h3>Logs de compra y venta</h3>
          <span className="muted">Cada orden del bot, en orden cronológico inverso</span>
        </div>
        <div className="log-tools">
          <input className="search" placeholder="Buscar acción…" value={query} onChange={(e) => { setQuery(e.target.value); setLimit(PAGE) }} />
          <div className="segmented small">
            {FILTERS.map((f) => (
              <button key={f.id} className={filter === f.id ? 'active' : ''} onClick={() => { setFilter(f.id); setLimit(PAGE) }}>{f.label}</button>
            ))}
          </div>
        </div>
      </div>
      <div className="table-wrap scroll">
        <table className="log">
          <thead>
            <tr><th>Fecha</th><th className="hide-sm">Hora</th><th>Tipo</th><th>Acción</th><th className="r hide-sm">Precio</th><th className="r">Resultado</th></tr>
          </thead>
          <tbody>
            {list.slice(0, limit).map((r) => (
              <tr key={r.id}>
                <td>{labelKey(r.time.slice(0, 10), 'long')}<span className="show-sm muted"> {r.time.slice(11, 16)}</span></td>
                <td className="muted hide-sm">{r.time.slice(11, 19)}</td>
                <td><span className={`tag ${r.type}`}>{r.type === 'buy' ? 'COMPRA' : 'VENTA'}</span>{r.reason && <span className="reason hide-sm">{REASONS[r.reason] ?? r.reason}</span>}</td>
                <td><b>{r.symbol}</b></td>
                <td className="r hide-sm">{fmtPrice(r.price)}</td>
                <td className={`r ${tone(r.pct)}`}>{r.type === 'sell' ? fmtSignedPct(r.pct) : r.open ? <span className="muted">abierta</span> : ''}</td>
              </tr>
            ))}
          </tbody>
        </table>
        {!list.length && <p className="muted empty">Sin resultados.</p>}
        {list.length > limit && <button className="more" onClick={() => setLimit((l) => l + PAGE)}>Ver más ({list.length - limit})</button>}
      </div>
    </section>
  )
}
