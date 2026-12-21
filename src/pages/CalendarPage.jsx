import { useState } from 'react'
import { useSearchParams } from 'react-router'
import { supabase } from '../lib/supabase'
import { fetchAll, useLoad } from '../lib/data'
import { monthRange, namaBulan, parseDate, ringkas, rupiah, sumByType, tanggal, today, TYPE_COLOR } from '../lib/format'
import Calendar from '../components/Calendar'
import TransactionList from '../components/TransactionList'
import { Alert, Card, PageHeader } from '../components/ui'

export default function CalendarPage() {
  const [params] = useSearchParams()
  const [selected, setSelected] = useState(params.get('tanggal') || today())
  const [month, setMonth] = useState(selected.slice(0, 7))

  const { data: rows, error } = useLoad(() => {
    const { start, end } = monthRange(month)
    return fetchAll(() => supabase.from('transactions').select('*, categories(name)')
      .gte('transaction_date', start).lt('transaction_date', end).order('id'))
  }, [month])

  const ofDay = (rows ?? []).filter((r) => r.transaction_date === selected)
  const total = sumByType(ofDay)
  const monthTotal = sumByType(rows ?? [])
  const net = monthTotal.pemasukan - monthTotal.pengeluaran - monthTotal.cicilan
  const weekday = parseDate(selected).toLocaleDateString('id-ID', { weekday: 'long' })

  return (
    <>
      <PageHeader title="Kalender" />
      <Alert>{error}</Alert>
      <div className="mb-4 grid grid-cols-3 gap-2 md:gap-3">
        {[
          ['Masuk', monthTotal.pemasukan, '', TYPE_COLOR.pemasukan],
          ['Keluar', monthTotal.pengeluaran + monthTotal.cicilan, '', TYPE_COLOR.pengeluaran],
          ['Selisih', Math.abs(net), net < 0 ? '−' : net > 0 ? '+' : '', null],
        ].map(([label, value, sign, color]) => (
          <div key={label} className="rounded-2xl border border-slate-200/80 bg-surface px-3.5 py-3">
            <p className="flex items-center gap-1.5 text-xs text-slate-500">
              {color && <span aria-hidden="true" className="h-2 w-2 rounded-full" style={{ backgroundColor: color }} />}{label} {namaBulan(month).split(' ')[0].toLowerCase()}
            </p>
            <p className="mt-0.5 truncate text-sm font-bold text-ink tabular-nums md:text-base">
              {/* Di HP dipadatkan (7,4 jt) supaya tidak terpotong; layar lebar memakai angka penuh */}
              <span className="sm:hidden">{sign}Rp {ringkas(value)}</span>
              <span className="hidden sm:inline">{sign}{rupiah(value)}</span>
            </p>
          </div>
        ))}
      </div>
      <div className="grid gap-4 lg:grid-cols-[1.35fr_1fr]">
        <Card>
          <Calendar
            month={month}
            rows={rows ?? []}
            selected={selected}
            onSelect={setSelected}
            onMonthChange={(m) => { setMonth(m); setSelected(`${m}-01`) }}
          />
        </Card>
        <Card title={`${weekday}, ${tanggal(selected)}`}>
          <div className="mb-2 grid grid-cols-2 gap-3 text-sm">
            <div className="rounded-xl bg-slate-50 p-3">
              <p className="flex items-center gap-2 text-slate-500"><span aria-hidden="true" className="h-2 w-2 rounded-full" style={{ backgroundColor: TYPE_COLOR.pemasukan }} />Masuk</p>
              <p className="font-bold text-ink">{rupiah(total.pemasukan)}</p>
            </div>
            <div className="rounded-xl bg-slate-50 p-3">
              <p className="flex items-center gap-2 text-slate-500"><span aria-hidden="true" className="h-2 w-2 rounded-full" style={{ backgroundColor: TYPE_COLOR.pengeluaran }} />Keluar</p>
              <p className="font-bold text-ink">{rupiah(total.pengeluaran + total.cicilan)}</p>
            </div>
          </div>
          <TransactionList rows={ofDay} emptyText="Tidak ada transaksi di tanggal ini." />
        </Card>
      </div>
    </>
  )
}
