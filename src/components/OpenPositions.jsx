import { fmtSignedPct, fmtPrice, fmtDateTime, fmtDuration, tone } from '../lib/format.js'

export default function OpenPositions({ rows, updatedAt, error }) {
  return (
    <section className="card">
      <div className="card-head">
        <div>
          <h3>Acciones abiertas</h3>
          <span className="muted">
            <span className="live" aria-hidden /> En vivo{updatedAt ? ` · actualizado ${updatedAt}` : ''}
          </span>
        </div>
        <span className="muted">{rows.length} abiertas</span>
      </div>
      {error && <p className="neg small-text">{error}</p>}
      <div className="table-wrap">
        <table>
          <thead>
            <tr><th>Acción</th><th className="hide-sm">Compra</th><th className="r">Precio compra</th><th className="r">Precio actual</th><th className="r hide-sm">Abierta</th><th className="r">%</th></tr>
          </thead>
          <tbody>
            {rows.map((t) => (
              <tr key={t.id}>
                <td><b>{t.symbol}</b></td>
                <td className="muted hide-sm">{fmtDateTime(t.entryTime)}</td>
                <td className="r">{fmtPrice(t.entryPrice)}</td>
                <td className="r">{fmtPrice(t.currentPrice)}</td>
                <td className="r muted hide-sm">{fmtDuration(t.minutes)}</td>
                <td className={`r big ${tone(t.pct)}`}>{fmtSignedPct(t.pct)}</td>
              </tr>
            ))}
          </tbody>
        </table>
        {!rows.length && <p className="muted empty">El bot no tiene posiciones abiertas.</p>}
      </div>
    </section>
  )
}
