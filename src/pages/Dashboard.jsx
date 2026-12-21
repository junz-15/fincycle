import { useState } from 'react'
import { Link, useNavigate } from 'react-router'
import { supabase } from '../lib/supabase'
import { fetchAll, unwrap, useLoad } from '../lib/data'
import {
  daysInMonth, dueThrough, monthRange, recurringThrough, namaBulan, parseDate, rupiah, sumByType, tanggal, thisMonth, toDateString, TYPE_COLOR,
} from '../lib/format'
import { CycleRing, HeroSeal } from '../components/Brand'
import Calendar from '../components/Calendar'
import Money from '../components/Money'
import { CategoryChart, DailyChart } from '../components/Charts'
import QuickEntry from '../components/QuickEntry'
import TransactionList from '../components/TransactionList'
import Icon from '../components/Icons'
import { Alert, Card, Empty, Loading, PageHeader, Progress, Stat, TypeIcon } from '../components/ui'

async function loadDashboard() {
  const month = thisMonth()
  const { start, end } = monthRange(month)
  const [rows, balance, installments, budgets, recent, opening, recurring, goals] = await Promise.all([
    fetchAll(() => supabase.from('transactions').select('*, categories(name)')
      .gte('transaction_date', start).lt('transaction_date', end).order('id')),
    supabase.from('my_balance').select('balance').single().then(unwrap),
    supabase.from('installment_status').select('*').gt('remaining', 0).order('next_due_date').then(unwrap),
    supabase.from('budgets').select('*, categories(name)').eq('month', start).then(unwrap),
    supabase.from('transactions').select('*, categories(name)')
      .order('transaction_date', { ascending: false }).order('id', { ascending: false }).limit(5).then(unwrap),
    supabase.from('opening_balances').select('amount').maybeSingle().then(unwrap),
    supabase.from('recurring_status').select('*').order('next_date').then(unwrap),
    supabase.from('savings_status').select('*').order('created_at', { ascending: false }).then(unwrap),
  ])
  return { month, rows, balance: balance.balance, installments, budgets, recent, recurring, goals, hasOpening: !!opening }
}

const TONE = {
  error: { dot: 'bg-rose-600', chip: 'bg-rose-50 text-rose-700' },
  warning: { dot: 'bg-amber-500', chip: 'bg-amber-50 text-amber-800' },
}

// Satu kartu untuk semua hal yang perlu ditindaklanjuti; tiga teratas dulu, sisanya dilipat
function Attention({ items }) {
  const [all, setAll] = useState(false)
  if (!items.length) return null
  const sorted = [...items].sort((a, b) => (a.tone === 'error' ? 0 : 1) - (b.tone === 'error' ? 0 : 1))
  const shown = all ? sorted : sorted.slice(0, 3)
  const urgent = items.some((i) => i.tone === 'error')
  return (
    <section aria-label="Perlu perhatian" className={`page-in mb-5 overflow-hidden rounded-3xl border bg-surface ${urgent ? 'border-rose-200' : 'border-amber-200'}`}>
      <div className="flex items-center gap-2.5 px-4 pt-3.5 pb-2 md:px-5">
        <span className={`flex h-6 min-w-6 items-center justify-center rounded-full px-1.5 text-xs font-bold text-white ${urgent ? 'bg-rose-600' : 'bg-amber-500'}`}>{items.length}</span>
        <h2 className="font-bold text-ink">Perlu perhatian</h2>
      </div>
      <ul className="divide-y divide-slate-100 px-4 pb-2 md:px-5">
        {shown.map((i) => (
          <li key={i.key} className="flex items-center gap-3 py-2.5 text-sm">
            <span aria-hidden="true" className={`h-2 w-2 shrink-0 rounded-full ${TONE[i.tone].dot}`} />
            <p className="min-w-0 flex-1 text-slate-700">{i.body}</p>
            {i.to && <Link to={i.to} className={`shrink-0 rounded-full px-3 py-1 text-xs font-bold ${TONE[i.tone].chip}`}>{i.action}</Link>}
          </li>
        ))}
      </ul>
      {items.length > 3 && (
        <button type="button" onClick={() => setAll((v) => !v)} className="w-full cursor-pointer border-t border-slate-100 py-2 text-xs font-semibold text-brand-600 hover:bg-slate-50">
          {all ? 'Ringkas' : `Lihat ${items.length - 3} lainnya`}
        </button>
      )}
    </section>
  )
}

export default function Dashboard() {
  const navigate = useNavigate()
  const { data, error, loading, reload } = useLoad(loadDashboard)

  if (error) return <Alert>{error}</Alert>
  if (loading && !data) return <Loading />

  const { month, rows, balance, installments, budgets, recent, recurring, goals, hasOpening } = data
  const unpaid = dueThrough(installments, month) + recurringThrough(recurring, month)
  const free = balance - unpaid
  const totalDays = daysInMonth(month)
  const dayNow = new Date().getDate()
  const daysLeft = totalDays - dayNow + 1 // termasuk hari ini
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

  const budgetUse = budgets
    .map((b) => ({
      ...b,
      spent: rows.filter((r) => r.type === 'pengeluaran' && r.category_id === b.category_id)
        .reduce((s, r) => s + Number(r.amount), 0),
    }))
    .sort((a, b) => b.spent / b.limit_amount - a.spent / a.limit_amount)
  const budgetWarnings = budgetUse.filter((b) => b.spent >= b.limit_amount * 0.8)

  // Tagihan terdekat: cicilan dan pengeluaran rutin yang belum dibayar
  const bills = [
    ...installments.map((c) => ({ key: `c${c.id}`, name: c.item_name, date: c.next_due_date, amount: c.paid_count >= c.tenor - 1 ? c.remaining : Math.floor(c.price / c.tenor), type: 'cicilan', to: '/cicilan' })),
    ...recurring.filter((r) => r.type === 'pengeluaran').map((r) => ({ key: `r${r.id}`, name: r.title, date: r.next_date, amount: r.amount, type: 'pengeluaran', to: '/rutin' })),
  ].sort((a, b) => a.date.localeCompare(b.date)).slice(0, 3)
  const goal = goals.find((g) => g.saved < g.target) ?? goals[0]
  const todayStr = toDateString(new Date())

  // Semua peringatan dikumpulkan di satu kartu, bukan ditumpuk sebagai kotak terpisah
  const attention = [
    ...(total.pengeluaran + total.cicilan > total.pemasukan
      ? [{ key: 'over', tone: 'warning', body: <>Pengeluaran dan cicilan bulan ini sudah melebihi pemasukan.</> }]
      : []),
    ...due.map((c) => ({
      key: `due${c.id}`,
      tone: c.next_due_date < todayStr ? 'error' : 'warning',
      body: <>Cicilan <strong>{c.item_name}</strong> {c.next_due_date < todayStr ? 'terlambat sejak' : 'jatuh tempo'} {tanggal(c.next_due_date)}.</>,
      to: '/cicilan',
      action: 'Bayar',
    })),
    ...recurring.filter((r) => r.next_date <= todayStr).map((r) => ({
      key: `rec${r.id}`,
      tone: 'warning',
      body: <><strong>{r.title}</strong> ({rupiah(r.amount)}) tanggal {tanggal(r.next_date)} belum dicatat.</>,
      to: '/rutin',
      action: 'Catat',
    })),
    ...budgetWarnings.map((b) => ({
      key: `bud${b.id}`,
      tone: b.spent > b.limit_amount ? 'error' : 'warning',
      body: <>Anggaran <strong>{b.categories.name}</strong>: terpakai {rupiah(b.spent)} dari {rupiah(b.limit_amount)}.</>,
      to: '/anggaran',
      action: 'Lihat',
    })),
  ]

  return (
    <>
      <PageHeader title="Dashboard">
        <span className="text-sm text-slate-500">{namaBulan(month)}</span>
      </PageHeader>

      <QuickEntry onSaved={reload} />

      <Attention items={attention} />

      <div className="stagger grid grid-cols-2 gap-3 md:gap-4 lg:grid-cols-4">
        {/* Kartu utama: 2 x 2 */}
        <div className="relative col-span-2 overflow-hidden rounded-3xl bg-hero p-5 text-white md:p-6 lg:row-span-2 aura">
          <div aria-hidden="true" className="glow pointer-events-none absolute -top-24 -right-24 h-72 w-72 rounded-full bg-brand-500/40 blur-3xl" />
          <HeroSeal />
          <div className="relative flex h-full flex-col gap-5">
            <div className="flex items-start justify-between gap-4">
              <section>
                <p className="text-sm text-white/70">Aman dibelanjakan</p>
                <p className={`mt-1 text-4xl font-extrabold tracking-tight md:text-5xl ${free < 0 ? 'text-rose-100' : ''}`}>
                  <Money value={free} />
                </p>
              </section>
              <CycleRing progress={dayNow / totalDays} size={84} stroke={8}>
                <span className="text-xl leading-none font-extrabold">{dayNow}</span>
                <span className="text-[10px] text-white/70">dari {totalDays}</span>
              </CycleRing>
            </div>
            <div className="rounded-2xl bg-white/[0.07] p-4">
              <p className="text-sm text-white/80">
                {free > 0
                  ? <>Rata-rata <strong className="text-gold">{rupiah(Math.floor(free / daysLeft))}</strong> per hari untuk {daysLeft} hari ke depan</>
                  : 'Tidak ada sisa untuk dibelanjakan bulan ini'}
              </p>
              <p className="mt-1 text-xs text-white/60">
                {unpaid
                  ? `Sudah dikurangi cicilan & pengeluaran rutin ${rupiah(unpaid)} (sampai akhir bulan ini)`
                  : 'Tidak ada cicilan atau pengeluaran rutin yang tertunda'}
              </p>
            </div>
            <section className="mt-auto flex flex-wrap items-baseline justify-between gap-2 border-t border-white/10 pt-4">
              <p className="text-sm text-white/70">Saldo tersedia</p>
              <p className={`text-2xl font-bold ${balance < 0 ? 'text-rose-100' : ''}`}><Money value={balance} /></p>
              {!hasOpening && <Link to="/profil" className="w-full text-xs text-gold underline">Atur saldo awal</Link>}
            </section>
          </div>
        </div>

        <Stat label="Pemasukan bulan ini" value={<Money value={total.pemasukan} />} accent={TYPE_COLOR.pemasukan} />
        <Stat label="Pengeluaran bulan ini" value={<Money value={total.pengeluaran} />} accent={TYPE_COLOR.pengeluaran} />
        <Stat label="Cicilan bulan ini" value={<Money value={total.cicilan} />} accent={TYPE_COLOR.cicilan} />

        <Link to="/tabungan" className="tile-link flex flex-col rounded-2xl border border-slate-200/80 bg-surface p-4 md:p-5">
          <p className="flex items-center gap-2 text-sm text-slate-500"><Icon name="target" className="h-4 w-4" />Tabungan</p>
          {goal ? (
            <>
              <p className="mt-1 truncate font-bold text-ink">{goal.name}</p>
              <p className="mt-auto pt-2 text-xl font-extrabold text-brand-600">{Math.min(100, Math.floor((goal.saved / goal.target) * 100))}%</p>
              <Progress value={goal.saved} max={goal.target} />
            </>
          ) : <p className="mt-auto pt-2 text-sm font-semibold text-brand-600">Buat target pertama</p>}
        </Link>

        <Card title="Arus harian" className="col-span-2 lg:col-span-3">
          <DailyChart data={daily} />
        </Card>

        <Card title="Anggaran" className="col-span-2 lg:col-span-1" action={<Link to="/anggaran" className="text-sm text-brand-600">Atur</Link>}>
          {!budgetUse.length && <Empty>Belum ada anggaran.</Empty>}
          <ul className="space-y-4">
            {budgetUse.slice(0, 4).map((b) => {
              const ratio = b.spent / b.limit_amount
              return (
                <li key={b.id}>
                  <div className="mb-1.5 flex justify-between gap-2 text-sm">
                    <span className="truncate font-semibold text-ink">{b.categories.name}</span>
                    <span className="text-slate-500">{Math.round(ratio * 100)}%</span>
                  </div>
                  <Progress value={b.spent} max={b.limit_amount} tone={ratio > 1 ? 'bg-rose-600' : ratio >= 0.8 ? 'bg-amber-500' : 'bg-emerald-600'} />
                </li>
              )
            })}
          </ul>
        </Card>

        <Card title="Tagihan terdekat" className="col-span-2">
          {!bills.length && <Empty>Tidak ada tagihan.</Empty>}
          <ul className="space-y-1">
            {bills.map((b) => (
              <li key={b.key}>
                <Link to={b.to} className="-mx-2 flex items-center gap-3 rounded-xl p-2 transition-colors hover:bg-slate-50">
                  <TypeIcon type={b.type} />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-semibold text-ink">{b.name}</p>
                    <p className={`text-xs ${b.date < todayStr ? 'font-semibold text-rose-600' : 'text-slate-500'}`}>{tanggal(b.date)}</p>
                  </div>
                  <p className="text-sm font-bold text-ink">{rupiah(b.amount)}</p>
                </Link>
              </li>
            ))}
          </ul>
        </Card>

        <Card title="Pengeluaran per kategori" className="col-span-2">
          {Object.keys(byCategory).length ? (
            <CategoryChart data={Object.entries(byCategory).map(([name, value]) => ({ name, value }))} />
          ) : (
            <Empty>Belum ada pengeluaran bulan ini.</Empty>
          )}
        </Card>

        <Card title="Kalender" className="col-span-2">
          <Calendar month={month} rows={rows} onSelect={(date) => navigate(`/kalender?tanggal=${date}`)} />
        </Card>

        <Card title="Transaksi terbaru" className="col-span-2" action={<Link to="/transaksi" className="text-sm text-brand-600">Lihat semua</Link>}>
          <TransactionList rows={recent} />
        </Card>
      </div>
    </>
  )
}
