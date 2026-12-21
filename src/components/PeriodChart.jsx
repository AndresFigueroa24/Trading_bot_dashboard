import { useState } from 'react'
import { Bar, BarChart, CartesianGrid, Cell, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { fmtSignedPct, labelKey } from '../lib/format.js'

const MODES = [
  { id: 'day', label: 'Días', singular: 'día', take: 60, note: 'últimos 60 días operados' },
  { id: 'week', label: 'Semanas', singular: 'semana', take: 52, note: 'últimas 52 semanas' },
  { id: 'month', label: 'Meses', singular: 'mes', take: Infinity, note: 'todos los meses' },
]

function Tip({ active, payload }) {
  if (!active || !payload?.length) return null
  const p = payload[0].payload
  return (
    <div className="tooltip">
      <div className="tooltip-title">{labelKey(p.key, 'long')}</div>
      <div>Rendimiento <b className={p.pct >= 0 ? 'pos' : 'neg'}>{fmtSignedPct(p.pct)}</b></div>
      <div className="muted">{p.trades} operaciones · {p.wins} ganadas</div>
    </div>
  )
}

export default function PeriodChart({ series }) {
  const [mode, setMode] = useState('day')
  const def = MODES.find((m) => m.id === mode)
  const data = series[mode].slice(-def.take)
  const avg = data.length ? data.reduce((s, d) => s + d.pct, 0) / data.length : 0
  return (
    <section className="card">
      <div className="card-head">
        <div>
          <h3>% de rendimiento por {def.singular}</h3>
          <span className="muted">{def.note} · línea punteada = promedio ({fmtSignedPct(avg)})</span>
        </div>
        <div className="segmented small" role="tablist">
          {MODES.map((m) => (
            <button key={m.id} role="tab" aria-selected={mode === m.id} className={mode === m.id ? 'active' : ''} onClick={() => setMode(m.id)}>
              {m.label}
            </button>
          ))}
        </div>
      </div>
      <ResponsiveContainer width="100%" height={280}>
        <BarChart data={data} margin={{ top: 8, right: 8, left: 0, bottom: 0 }} barCategoryGap={data.length > 30 ? 2 : '20%'}>
          <CartesianGrid vertical={false} stroke="var(--grid)" />
          <XAxis dataKey="key" tickFormatter={(k) => labelKey(k)} tick={{ fill: 'var(--text-secondary)', fontSize: 11 }} axisLine={false} tickLine={false} minTickGap={18} />
          <YAxis tickFormatter={(v) => `${v}%`} tick={{ fill: 'var(--text-secondary)', fontSize: 11 }} axisLine={false} tickLine={false} width={48} />
          <ReferenceLine y={0} stroke="var(--axis)" />
          <ReferenceLine y={avg} stroke="var(--rule)" strokeDasharray="4 4" />
          <Tooltip content={<Tip />} cursor={{ fill: 'var(--hover)' }} />
          <Bar dataKey="pct" radius={[4, 4, 4, 4]} maxBarSize={36} isAnimationActive={false}>
            {data.map((d) => <Cell key={d.key} fill={d.pct >= 0 ? 'var(--gain)' : 'var(--loss)'} />)}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </section>
  )
}
