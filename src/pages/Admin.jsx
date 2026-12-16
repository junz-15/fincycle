import { Link } from 'react-router'
import { supabase } from '../lib/supabase'
import { unwrap, useLoad } from '../lib/data'
import { parseDate, tanggal, toDateString } from '../lib/format'
import { MonthlyCountChart } from '../components/Charts'
import { Alert, Avatar, Card, Empty, Loading, PageHeader, Stat } from '../components/ui'

// Dimuat terpisah: kalau grafiknya gagal, angka ringkasan tetap tampil
function MonthlyCounts() {
  const { data, error } = useLoad(async () => {
    const rows = unwrap(await supabase.rpc('admin_monthly_counts'))
    return rows.map((r) => ({
      label: parseDate(r.month).toLocaleDateString('id-ID', { month: 'short', year: '2-digit' }),
      total: Number(r.total),
    }))
  })

  return (
    <Card title="Jumlah transaksi per bulan (12 bulan terakhir)" className="mt-4">
      <Alert>{error}</Alert>
      {!data && !error && <Loading />}
      {data && (
        <>
          <MonthlyCountChart data={data} />
          <details className="mt-2 text-sm">
            <summary className="cursor-pointer text-brand-600">Lihat sebagai tabel</summary>
            <table className="mt-2 w-full max-w-xs">
              <tbody>
                {data.map((d) => (
                  <tr key={d.label}>
                    <td className="py-0.5 text-slate-500">{d.label}</td>
                    <td className="py-0.5 text-right">{d.total}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </details>
        </>
      )}
    </Card>
  )
}

// Admin hanya melihat angka gabungan, bukan isi transaksi per orang
export default function Admin() {
  const { data, error, loading } = useLoad(async () => {
    const [stats, users] = await Promise.all([
      supabase.rpc('admin_stats').single().then(unwrap),
      supabase.rpc('admin_list_users').then(unwrap),
    ])
    return { stats, users }
  })

  if (error) return <Alert>{error}</Alert>
  if (loading && !data) return <Loading />

  const { stats, users } = data
  const active = users.filter((u) => u.is_active).length

  return (
    <>
      <PageHeader title="Ringkasan Admin" />
      <div className="stagger grid grid-cols-2 gap-3 lg:grid-cols-3">
        <Stat label="Total user" value={stats.total_users} />
        <Stat label="User aktif" value={active} tone="text-emerald-600" />
        <Stat label="User nonaktif" value={users.length - active} tone="text-slate-500" />
        <Stat label="Total transaksi" value={stats.total_transactions} />
        <Stat label="Total tabungan" value={stats.total_goals} />
        <Stat label="Tabungan tercapai" value={stats.goals_reached} />
      </div>

      <MonthlyCounts />

      <Card title="User terbaru" className="mt-4" action={<Link to="/admin/user" className="text-sm text-brand-600">Kelola semua</Link>}>
        {!users.length && <Empty>Belum ada user biasa. Akun admin tidak ikut dihitung.</Empty>}
        <ul className="divide-y divide-slate-100">
          {users.slice(0, 5).map((u) => (
            <li key={u.id} className="flex items-center gap-3 py-3 text-sm">
              <Avatar name={u.name || u.email} />
              <div className="min-w-0 flex-1">
                <p className="font-semibold text-ink">{u.name || '(tanpa nama)'}</p>
                <p className="truncate text-slate-500">{u.email}</p>
              </div>
              <span className="shrink-0 text-slate-500">{tanggal(toDateString(new Date(u.created_at)))}</span>
            </li>
          ))}
        </ul>
      </Card>
    </>
  )
}
