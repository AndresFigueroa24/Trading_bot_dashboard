import { useState } from 'react'
import { fmtSignedPct, fmtPrice, fmtDateTime, fmtDuration, tone } from '../lib/format.js'

const PAGE = 100

export default function ClosedTable({ trades }) {
  const [limit, setLimit] = useState(PAGE)
  const list = trades.slice().reverse()
  return (
    <section className="card">
      <div className="card-head">
        <div>
          <h3>Historial de operaciones cerradas</h3>
          <span className="muted">Más recientes primero</span>
        </div>
        <span className="muted">{trades.length} cerradas</span>
      </div>
      <div className="table-wrap scroll">
        <table>
          <thead>
            <tr><th>Acción</th><th>Compra</th><th>Venta</th><th className="r hide-sm">Duración</th><th className="r">% cierre</th></tr>
          </thead>
          <tbody>
            {list.slice(0, limit).map((t) => (
              <tr key={t.id}>
                <td><b>{t.symbol}</b></td>
                <td><span className="muted">{fmtDateTime(t.entryTime)}</span>{Number.isFinite(t.entryPrice) && <span className="hide-sm"> · {fmtPrice(t.entryPrice)}</span>}</td>
                <td><span className="muted">{fmtDateTime(t.exitTime)}</span>{Number.isFinite(t.exitPrice) && <span className="hide-sm"> · {fmtPrice(t.exitPrice)}</span>}</td>
                <td className="r muted hide-sm">{fmtDuration(t.minutes)}</td>
                <td className={`r big ${tone(t.pct)}`}>{fmtSignedPct(t.pct)}</td>
              </tr>
            ))}
          </tbody>
        </table>
        {list.length > limit && <button className="more" onClick={() => setLimit((l) => l + PAGE)}>Ver más ({list.length - limit})</button>}
      </div>
    </section>
  )
}
