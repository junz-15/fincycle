import {
  Bar, BarChart, CartesianGrid, Cell, Legend, Line, LineChart,
  Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis,
} from 'recharts'
import { ringkas, rupiah, TYPE_COLOR, TYPE_LABEL } from '../lib/format'

// Palet yang sudah dicek aman untuk buta warna
// Nilainya ada di index.css (--cat-1..8), versi terang dan gelap
const PALETTE = [1, 2, 3, 4, 5, 6, 7, 8].map((n) => `var(--cat-${n})`)

const TOOLTIP = { borderRadius: 12, background: 'var(--color-surface)', color: 'var(--color-ink)', border: '1px solid var(--color-slate-200)', boxShadow: '0 12px 32px rgba(0,0,0,0.18)', fontSize: 13 }

const axes = (xKey) => (
  <>
    <CartesianGrid vertical={false} stroke="var(--chart-grid)" />
    <XAxis dataKey={xKey} fontSize={12} />
    <YAxis tickFormatter={ringkas} fontSize={12} width={55} />
    <Tooltip contentStyle={TOOLTIP} formatter={(v) => rupiah(v)} />
    <Legend />
  </>
)

export const DailyChart = ({ data }) => (
  <ResponsiveContainer width="100%" height={260}>
    <LineChart data={data}>
      {axes('day')}
      {Object.keys(TYPE_LABEL).map((t) => (
        <Line key={t} dataKey={t} name={TYPE_LABEL[t]} stroke={TYPE_COLOR[t]} dot={false} strokeWidth={2} />
      ))}
    </LineChart>
  </ResponsiveContainer>
)

export const MonthlyChart = ({ data, types = Object.keys(TYPE_LABEL) }) => (
  <ResponsiveContainer width="100%" height={260}>
    <BarChart data={data}>
      {axes('label')}
      {types.map((t) => <Bar key={t} dataKey={t} name={TYPE_LABEL[t]} fill={TYPE_COLOR[t]} />)}
    </BarChart>
  </ResponsiveContainer>
)

export const CategoryChart = ({ data }) => (
  <ResponsiveContainer width="100%" height={260}>
    <PieChart>
      <Pie data={data} dataKey="value" nameKey="name" innerRadius={55} outerRadius={90}>
        {data.map((d, i) => <Cell key={d.name} fill={PALETTE[i % PALETTE.length]} />)}
      </Pie>
      <Tooltip contentStyle={TOOLTIP} formatter={(v) => rupiah(v)} />
      <Legend />
    </PieChart>
  </ResponsiveContainer>
)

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
