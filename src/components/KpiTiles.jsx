import { fmtSignedPct, labelKey, tone } from '../lib/format.js'

export default function KpiTiles({ items }) {
  return (
    <section className="kpis">
      {items.map(({ label, unit, stats, estimate }) => (
        <div className="kpi" key={label}>
          <span className="kpi-label">
            {label}
            {estimate && <span className="est">ESTIMADO</span>}
          </span>
          <span className={`kpi-value ${tone(stats.avg)}`}>{fmtSignedPct(stats.avg)}</span>
          {estimate ? (
            <span className="kpi-note">{estimate}</span>
          ) : (
            <>
              <span className="kpi-sub">{stats.positive} de {stats.count} {unit} en positivo</span>
              {stats.last && (
                <span className="kpi-sub">
                  Último: <b className={tone(stats.last.pct)}>{fmtSignedPct(stats.last.pct)}</b>{' '}
                  <span className="muted">({labelKey(stats.last.key)})</span>
                </span>
              )}
            </>
          )}
        </div>
      ))}
    </section>
  )
}
