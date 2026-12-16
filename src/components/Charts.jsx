import {
  Bar, BarChart, CartesianGrid, Cell, Legend, Line, LineChart,
  Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis,
} from 'recharts'
import { ringkas, rupiah, TYPE_COLOR, TYPE_LABEL } from '../lib/format'

const PALETTE = ['#4f46e5', '#059669', '#e11d48', '#d97706', '#0891b2', '#7c3aed', '#65a30d', '#64748b']

const axes = (xKey) => (
  <>
    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
    <XAxis dataKey={xKey} fontSize={12} />
    <YAxis tickFormatter={ringkas} fontSize={12} width={55} />
    <Tooltip formatter={(v) => rupiah(v)} />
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
      <Tooltip formatter={(v) => rupiah(v)} />
      <Legend />
    </PieChart>
  </ResponsiveContainer>
)

export const MonthlyCountChart = ({ data }) => (
  <ResponsiveContainer width="100%" height={240}>
    <BarChart data={data}>
      <CartesianGrid vertical={false} stroke="#e2e8f0" />
      <XAxis dataKey="label" fontSize={12} tickLine={false} />
      <YAxis allowDecimals={false} fontSize={12} width={40} axisLine={false} tickLine={false} />
      <Tooltip formatter={(v) => [v, 'Transaksi']} />
      <Bar dataKey="total" fill="#4f46e5" radius={[4, 4, 0, 0]} maxBarSize={32} />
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
