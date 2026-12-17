import { useState } from 'react'
import { supabase } from '../lib/supabase'
import { fetchAll, unwrap, useAction, useLoad } from '../lib/data'
import { exportExcel, exportPdf } from '../lib/export'
import { sumByType, tanggal, today, TYPE_COLOR, TYPE_LABEL } from '../lib/format'
import { MonthlyChart, toMonthlyData } from '../components/Charts'
import TransactionList from '../components/TransactionList'
import Icon from '../components/Icons'
import Money from '../components/Money'
import { Alert, Button, Card, Field, Loading, PageHeader, Stat } from '../components/ui'

export default function Reports() {
  const [filter, setFilter] = useState({ from: `${today().slice(0, 4)}-01-01`, to: today(), type: '' })
  const action = useAction()

  const { data, error, loading } = useLoad(async () => {
    const [rows, monthly] = await Promise.all([
      fetchAll(() => {
        let query = supabase.from('transactions').select('*, categories(name)')
        if (filter.from) query = query.gte('transaction_date', filter.from)
        if (filter.to) query = query.lte('transaction_date', filter.to)
        if (filter.type) query = query.eq('type', filter.type)
        return query.order('transaction_date', { ascending: false }).order('id', { ascending: false })
      }),
      supabase.from('monthly_totals').select('*').then(unwrap),
    ])
    return { rows, monthly }
  }, [filter])

  const rows = data?.rows ?? []
  const total = sumByType(rows)
  const set = (key) => (e) => setFilter((f) => ({ ...f, [key]: e.target.value }))
  const periode = `${filter.from ? tanggal(filter.from) : 'awal'} - ${filter.to ? tanggal(filter.to) : 'sekarang'}`
    + (filter.type ? ` (${TYPE_LABEL[filter.type]})` : '')

  return (
    <>
      <PageHeader title="Laporan">
        <Button variant="secondary" disabled={!rows.length || action.busy} onClick={() => action.run(() => exportPdf({ rows, totals: total, periode }))} className="flex items-center gap-1.5"><Icon name="download" className="h-4 w-4" />Unduh PDF</Button>
        <Button variant="secondary" disabled={!rows.length || action.busy} onClick={() => action.run(() => exportExcel({ rows }))} className="flex items-center gap-1.5"><Icon name="download" className="h-4 w-4" />Unduh Excel</Button>
      </PageHeader>
      <Alert>{error || action.error}</Alert>

      <Card className="mb-4">
        <div className="grid gap-3 sm:grid-cols-3">
          <Field label="Dari"><input className="input" type="date" value={filter.from} onChange={set('from')} /></Field>
          <Field label="Sampai"><input className="input" type="date" value={filter.to} onChange={set('to')} /></Field>
          <Field label="Jenis">
            <select className="input" value={filter.type} onChange={set('type')}>
              <option value="">Semua</option>
              {Object.entries(TYPE_LABEL).map(([v, label]) => <option key={v} value={v}>{label}</option>)}
            </select>
          </Field>
        </div>
      </Card>

      <div className="grid gap-3 md:grid-cols-[1.3fr_2fr]">
        <div className="rounded-2xl bg-hero p-5 text-white aura">
          <p className="text-sm text-white/70">Selisih periode ini</p>
          <p className="mt-1 text-3xl font-extrabold"><Money value={total.pemasukan - total.pengeluaran - total.cicilan} /></p>
          <p className="mt-2 text-xs text-white/60">{periode}</p>
        </div>
        <div className="grid gap-3 sm:grid-cols-3">
          <Stat label="Pemasukan" value={<Money value={total.pemasukan} />} accent={TYPE_COLOR.pemasukan} />
          <Stat label="Pengeluaran" value={<Money value={total.pengeluaran} />} accent={TYPE_COLOR.pengeluaran} />
          <Stat label="Cicilan" value={<Money value={total.cicilan} />} accent={TYPE_COLOR.cicilan} />
        </div>
      </div>

      {data?.monthly.length > 0 && (
        <Card title="Riwayat 12 bulan" className="mt-4">
          <MonthlyChart data={toMonthlyData(data.monthly)} />
        </Card>
      )}

      <Card title={`${rows.length} transaksi`} className="mt-4">
        {loading && !data ? <Loading /> : <TransactionList rows={rows} grouped emptyText="Tidak ada data untuk filter ini." />}
      </Card>
    </>
  )
}
