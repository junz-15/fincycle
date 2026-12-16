import { useState } from 'react'
import { useSearchParams } from 'react-router'
import { supabase } from '../lib/supabase'
import { fetchAll, useLoad } from '../lib/data'
import { monthRange, rupiah, sumByType, tanggal, today, TYPE_COLOR } from '../lib/format'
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

  return (
    <>
      <PageHeader title="Kalender" />
      <Alert>{error}</Alert>
      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <Calendar
            month={month}
            rows={rows ?? []}
            selected={selected}
            onSelect={setSelected}
            onMonthChange={(m) => { setMonth(m); setSelected(`${m}-01`) }}
          />
        </Card>
        <Card title={tanggal(selected)}>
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
