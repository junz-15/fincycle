import { useId } from 'react'
import {
  Area, AreaChart, Bar, BarChart, CartesianGrid, Cell,
  Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis,
} from 'recharts'
import { ringkas, rupiah, TYPE_COLOR, TYPE_LABEL } from '../lib/format'

// Palet yang sudah dicek aman untuk buta warna
// Nilainya ada di index.css (--cat-1..8), versi terang dan gelap
const PALETTE = [1, 2, 3, 4, 5, 6, 7, 8].map((n) => `var(--cat-${n})`)

const TOOLTIP = { borderRadius: 12, background: 'var(--color-surface)', color: 'var(--color-ink)', border: '1px solid var(--color-slate-200)', boxShadow: '0 12px 32px rgba(0,0,0,0.18)', fontSize: 13 }
const TICK = { fontSize: 11, fill: 'var(--color-slate-500)' }

// Tooltip kecil: tanggal di atas, satu baris per jenis dengan titik warnanya
function Tip({ active, payload, label, title }) {
  const rows = (payload ?? []).filter((p) => Number(p.value) > 0)
  if (!active || !rows.length) return null
  return (
    <div className="min-w-36 rounded-xl border border-slate-200 bg-surface px-3 py-2.5 text-xs shadow-[0_12px_32px_rgba(0,0,0,0.18)]">
      <p className="mb-1.5 font-bold text-ink">{title ? title(label) : label}</p>
      {rows.map((p) => (
        <p key={p.dataKey} className="flex items-center justify-between gap-4 py-0.5 text-slate-600">
          <span className="flex items-center gap-1.5"><span aria-hidden="true" className="h-2 w-2 rounded-full" style={{ backgroundColor: p.payload?.fill ?? p.color ?? p.stroke ?? p.fill }} />{p.name}</span>
          <span className="font-bold tabular-nums text-ink">{rupiah(p.value)}</span>
        </p>
      ))}
    </div>
  )
}

function Legend2({ types }) {
  return (
    <ul className="mb-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-600">
      {types.map((t) => (
        <li key={t} className="flex items-center gap-1.5">
          <span aria-hidden="true" className="h-2 w-2 rounded-full" style={{ backgroundColor: TYPE_COLOR[t] }} />{TYPE_LABEL[t]}
        </li>
      ))}
    </ul>
  )
}

const axes = (xKey, interval = 'preserveStartEnd') => (
  <>
    <CartesianGrid vertical={false} stroke="var(--chart-grid)" strokeDasharray="3 5" />
    <XAxis dataKey={xKey} tick={TICK} axisLine={false} tickLine={false} tickMargin={8} interval={interval} />
    <YAxis tickFormatter={ringkas} tick={TICK} axisLine={false} tickLine={false} width={42} />
  </>
)

// Arus harian: area lembut dengan gradasi, hanya pemasukan dan pengeluaran; cicilan garis tipis
export function DailyChart({ data }) {
  const id = useId().replace(/:/g, '')
  const types = ['pemasukan', 'pengeluaran', 'cicilan']
  return (
    <div>
      <Legend2 types={types} />
      <ResponsiveContainer width="100%" height={250}>
        <AreaChart data={data} margin={{ top: 6, right: 6, left: 0, bottom: 0 }}>
          <defs>
            {types.map((t) => (
              <linearGradient key={t} id={`${id}-${t}`} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor={TYPE_COLOR[t]} stopOpacity={t === 'cicilan' ? 0.12 : 0.32} />
                <stop offset="100%" stopColor={TYPE_COLOR[t]} stopOpacity={0} />
              </linearGradient>
            ))}
          </defs>
          {axes('day', 4)}
          <Tooltip content={<Tip title={(d) => `Tanggal ${d}`} />} cursor={{ stroke: 'var(--color-slate-300)', strokeDasharray: '3 4' }} />
          {types.map((t) => (
            <Area
              key={t}
              type="monotone"
              dataKey={t}
              name={TYPE_LABEL[t]}
              stroke={TYPE_COLOR[t]}
              strokeWidth={2.25}
              fill={`url(#${id}-${t})`}
              dot={false}
              activeDot={{ r: 4.5, strokeWidth: 2, stroke: 'var(--color-surface)' }}
            />
          ))}
        </AreaChart>
      </ResponsiveContainer>
    </div>
  )
}

export function MonthlyChart({ data, types = Object.keys(TYPE_LABEL) }) {
  return (
    <div>
      <Legend2 types={types} />
      <ResponsiveContainer width="100%" height={250}>
        <BarChart data={data} margin={{ top: 6, right: 6, left: 0, bottom: 0 }} barCategoryGap="28%" barGap={3}>
          {axes('label', 0)}
          <Tooltip content={<Tip />} cursor={{ fill: 'var(--track)', radius: 8 }} />
          {types.map((t) => <Bar key={t} dataKey={t} name={TYPE_LABEL[t]} fill={TYPE_COLOR[t]} radius={[6, 6, 2, 2]} maxBarSize={22} />)}
        </BarChart>
      </ResponsiveContainer>
    </div>
  )
}

// Donat dengan total di tengah, daftar kategori beserta persen di sampingnya
export function CategoryChart({ data }) {
  const sum = data.reduce((s, d) => s + d.value, 0)
  const sorted = [...data].sort((a, b) => b.value - a.value)
  return (
    <div className="grid items-center gap-4 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
      <div className="relative">
        <ResponsiveContainer width="100%" height={210}>
          <PieChart>
            <Pie data={sorted} dataKey="value" nameKey="name" innerRadius={62} outerRadius={92} paddingAngle={sorted.length > 1 ? 3 : 0} cornerRadius={6} stroke="none">
              {sorted.map((d, i) => <Cell key={d.name} fill={PALETTE[i % PALETTE.length]} />)}
            </Pie>
            <Tooltip content={<Tip />} />
          </PieChart>
        </ResponsiveContainer>
        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
          <span className="text-xs text-slate-500">Total keluar</span>
          <span className="font-display text-lg text-ink tabular-nums">{ringkas(sum)}</span>
        </div>
      </div>
      <ul className="space-y-2 text-sm">
        {sorted.slice(0, 6).map((d, i) => (
          <li key={d.name} className="flex items-center gap-2">
            <span aria-hidden="true" className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ backgroundColor: PALETTE[i % PALETTE.length] }} />
            <span className="min-w-0 flex-1 truncate text-slate-700">{d.name}</span>
            <span className="font-semibold tabular-nums text-ink">{Math.round((d.value / sum) * 100)}%</span>
          </li>
        ))}
      </ul>
    </div>
  )
}

export const MonthlyCountChart = ({ data }) => (
  <ResponsiveContainer width="100%" height={240}>
    <BarChart data={data}>
      <CartesianGrid vertical={false} stroke="var(--chart-grid)" />
      <XAxis dataKey="label" fontSize={12} tickLine={false} />
      <YAxis allowDecimals={false} fontSize={12} width={40} axisLine={false} tickLine={false} />
      <Tooltip contentStyle={TOOLTIP} formatter={(v) => [v, 'Transaksi']} />
      <Bar dataKey="total" fill="var(--color-brand-600)" radius={[4, 4, 0, 0]} maxBarSize={32} />
    </BarChart>
  </ResponsiveContainer>
)

// Ubah baris view monthly_totals menjadi data grafik (12 bulan terakhir yang ada datanya)
export function toMonthlyData(rows) {
  const map = new Map()
  for (const r of rows) {
    const key = r.month.slice(0, 7)
    if (!map.has(key)) map.set(key, { key, pemasukan: 0, pengeluaran: 0, cicilan: 0 })
    map.get(key)[r.type] = Number(r.total)
  }
  return [...map.values()]
    .sort((a, b) => a.key.localeCompare(b.key))
    .slice(-12)
    .map((d) => ({
      ...d,
      label: new Date(`${d.key}-01T00:00:00`).toLocaleDateString('id-ID', { month: 'short', year: '2-digit' }),
    }))
}
