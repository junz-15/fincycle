import { useState } from 'react'
import { useSearchParams } from 'react-router'
import { supabase } from '../lib/supabase'
import { fetchAll, useLoad } from '../lib/data'
import { monthRange, rupiah, sumByType, tanggal, today } from '../lib/format'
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
          <p className="text-sm text-slate-500">
            Masuk {rupiah(total.pemasukan)} · Keluar {rupiah(total.pengeluaran + total.cicilan)}
          </p>
          <TransactionList rows={ofDay} emptyText="Tidak ada transaksi di tanggal ini." />
        </Card>
      </div>
    </>
  )
}
