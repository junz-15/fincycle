import { Link, useNavigate } from 'react-router'
import { supabase } from '../lib/supabase'
import { fetchAll, unwrap, useLoad } from '../lib/data'
import {
  daysInMonth, dueThrough, monthRange, recurringThrough, namaBulan, parseDate, rupiah, sumByType, tanggal, thisMonth, toDateString,
} from '../lib/format'
import Calendar from '../components/Calendar'
import { CategoryChart, DailyChart } from '../components/Charts'
import TransactionList from '../components/TransactionList'
import { Alert, Card, Empty, Loading, PageHeader, Stat } from '../components/ui'

async function loadDashboard() {
  const month = thisMonth()
  const { start, end } = monthRange(month)
  const [rows, balance, installments, budgets, recent, opening, recurring] = await Promise.all([
    fetchAll(() => supabase.from('transactions').select('*, categories(name)')
      .gte('transaction_date', start).lt('transaction_date', end).order('id')),
    supabase.from('my_balance').select('balance').single().then(unwrap),
    supabase.from('installment_status').select('*').gt('remaining', 0).order('next_due_date').then(unwrap),
    supabase.from('budgets').select('*, categories(name)').eq('month', start).then(unwrap),
    supabase.from('transactions').select('*, categories(name)')
      .order('transaction_date', { ascending: false }).order('id', { ascending: false }).limit(5).then(unwrap),
    supabase.from('opening_balances').select('amount').maybeSingle().then(unwrap),
    supabase.from('recurring_status').select('*').order('next_date').then(unwrap),
  ])
  return { month, rows, balance: balance.balance, installments, budgets, recent, recurring, hasOpening: !!opening }
}

export default function Dashboard() {
  const navigate = useNavigate()
  const { data, error, loading } = useLoad(loadDashboard)

  if (error) return <Alert>{error}</Alert>
  if (loading && !data) return <Loading />

  const { month, rows, balance, installments, budgets, recent, recurring, hasOpening } = data
  const unpaid = dueThrough(installments, month) + recurringThrough(recurring, month)
  const free = balance - unpaid
  const total = sumByType(rows)

  const daily = Array.from({ length: daysInMonth(month) }, (_, i) => {
    const date = `${month}-${String(i + 1).padStart(2, '0')}`
    return { day: i + 1, ...sumByType(rows.filter((r) => r.transaction_date === date)) }
  })

  const byCategory = {}
  for (const r of rows) {
    if (r.type !== 'pengeluaran') continue
    const name = r.categories?.name ?? 'Tanpa kategori'
    byCategory[name] = (byCategory[name] ?? 0) + Number(r.amount)
  }

  const soon = new Date()
  soon.setDate(soon.getDate() + 7)
  const due = installments.filter((c) => parseDate(c.next_due_date) <= soon)

  const budgetWarnings = budgets
    .map((b) => ({
      ...b,
      spent: rows.filter((r) => r.type === 'pengeluaran' && r.category_id === b.category_id)
        .reduce((s, r) => s + Number(r.amount), 0),
    }))
    .filter((b) => b.spent >= b.limit_amount * 0.8)

  return (
    <>
      <PageHeader title="Dashboard">
        <span className="text-sm text-slate-500">{namaBulan(month)}</span>
      </PageHeader>

      {total.pengeluaran + total.cicilan > total.pemasukan && (
        <Alert type="warning">Pengeluaran dan cicilan bulan ini sudah melebihi pemasukan.</Alert>
      )}
      {due.map((c) => (
        <Alert key={c.id} type={c.next_due_date < toDateString(new Date()) ? 'error' : 'warning'}>
          Cicilan <strong>{c.item_name}</strong> jatuh tempo {tanggal(c.next_due_date)}.{' '}
          <Link to="/cicilan" className="underline">Bayar</Link>
        </Alert>
      ))}
      {recurring.filter((r) => r.next_date <= toDateString(new Date())).map((r) => (
        <Alert key={r.id} type="warning">
          <strong>{r.title}</strong> ({rupiah(r.amount)}) tanggal {tanggal(r.next_date)} belum dicatat.{' '}
          <Link to="/rutin" className="underline">Catat</Link>
        </Alert>
      ))}
      {budgetWarnings.map((b) => (
        <Alert key={b.id} type={b.spent > b.limit_amount ? 'error' : 'warning'}>
          Anggaran <strong>{b.categories.name}</strong>: terpakai {rupiah(b.spent)} dari {rupiah(b.limit_amount)}.
        </Alert>
      ))}

      <div className="grid gap-3 sm:grid-cols-2">
        <Stat
          label="Saldo tersedia"
          value={rupiah(balance)}
          tone={balance < 0 ? 'text-rose-600' : 'text-slate-900'}
          note={!hasOpening && <Link to="/profil" className="text-indigo-600 underline">Atur saldo awal</Link>}
        />
        <Stat
          label="Aman dibelanjakan"
          value={rupiah(free)}
          tone={free < 0 ? 'text-rose-600' : 'text-emerald-600'}
          note={unpaid
            ? `Sudah dikurangi cicilan & pengeluaran rutin ${rupiah(unpaid)} (sampai akhir bulan ini)`
            : 'Tidak ada cicilan atau pengeluaran rutin yang tertunda'}
        />
      </div>
      <div className="mt-3 grid gap-3 sm:grid-cols-3">
        <Stat label="Pemasukan bulan ini" value={rupiah(total.pemasukan)} tone="text-emerald-600" />
        <Stat label="Pengeluaran bulan ini" value={rupiah(total.pengeluaran)} tone="text-rose-600" />
        <Stat label="Cicilan bulan ini" value={rupiah(total.cicilan)} tone="text-indigo-600" />
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-2">
        <Card title="Arus harian" className="lg:col-span-2">
          <DailyChart data={daily} />
        </Card>
        <Card title="Kalender">
          <Calendar month={month} rows={rows} onSelect={(date) => navigate(`/kalender?tanggal=${date}`)} />
        </Card>
        <Card title="Pengeluaran per kategori">
          {Object.keys(byCategory).length ? (
            <CategoryChart data={Object.entries(byCategory).map(([name, value]) => ({ name, value }))} />
          ) : (
            <Empty>Belum ada pengeluaran bulan ini.</Empty>
          )}
        </Card>
        <Card title="Transaksi terbaru" className="lg:col-span-2" action={<Link to="/transaksi" className="text-sm text-indigo-600">Lihat semua</Link>}>
          <TransactionList rows={recent} />
        </Card>
      </div>
    </>
  )
}
