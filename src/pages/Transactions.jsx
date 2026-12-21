import { useEffect, useState } from 'react'
import { useSearchParams } from 'react-router'
import { supabase } from '../lib/supabase'
import { unwrap, useAction, useLoad } from '../lib/data'
import { TYPE_LABEL } from '../lib/format'
import { MonthlyChart, toMonthlyData } from '../components/Charts'
import QuickEntry from '../components/QuickEntry'
import TransactionForm from '../components/TransactionForm'
import TransactionList, { TransactionDetail } from '../components/TransactionList'
import Icon from '../components/Icons'
import Money from '../components/Money'
import { Alert, Button, Card, Field, Loading, Modal, PageHeader } from '../components/ui'

const PAGE_SIZE = 10
const TYPES = [['', 'Semua'], ...Object.entries(TYPE_LABEL)]

export default function Transactions() {
  const [filter, setFilter] = useState({ type: '', q: '', from: '', to: '' })
  const [showDates, setShowDates] = useState(false)
  const [page, setPage] = useState(0)
  const [editing, setEditing] = useState(null) // null = tertutup, {} = baru, objek = ubah
  const [detail, setDetail] = useState(null)
  const [params, setParams] = useSearchParams()
  useEffect(() => {
    if (params.get('tambah')) {
      setEditing({})
      setParams({}, { replace: true })
    }
  }, [params, setParams])
  const action = useAction()

  const { data, error, loading, reload } = useLoad(async () => {
    let query = supabase.from('transactions').select('*, categories(name)', { count: 'exact' })
    if (filter.type) query = query.eq('type', filter.type)
    if (filter.q) query = query.ilike('title', `%${filter.q}%`)
    if (filter.from) query = query.gte('transaction_date', filter.from)
    if (filter.to) query = query.lte('transaction_date', filter.to)

    const [list, monthly] = await Promise.all([
      query
        .order('transaction_date', { ascending: false })
        .order('id', { ascending: false })
        .range(page * PAGE_SIZE, page * PAGE_SIZE + PAGE_SIZE - 1),
      filter.type ? supabase.from('monthly_totals').select('*').eq('type', filter.type) : { data: [] },
    ])
    return { rows: unwrap(list), count: list.count, monthly: unwrap(monthly) }
  }, [filter, page])

  const update = (key, value) => {
    setFilter((f) => ({ ...f, [key]: value }))
    setPage(0)
  }

  async function remove(t) {
    const note = t.type === 'cicilan' ? ' Sisa cicilan akan bertambah kembali.' : ''
    if (!window.confirm(`Hapus transaksi "${t.title}"?${note}`)) return
    const ok = await action.run(async () => unwrap(await supabase.from('transactions').delete().eq('id', t.id)))
    if (!ok) return
    setDetail(null)
    if (data.rows.length === 1 && page > 0) setPage(page - 1)
    else reload()
  }

  const pages = Math.max(1, Math.ceil((data?.count ?? 0) / PAGE_SIZE))
  const rows = data?.rows ?? []
  const inPage = rows.reduce((s, t) => ({ ...s, [t.type === 'pemasukan' ? 'in' : 'out']: s[t.type === 'pemasukan' ? 'in' : 'out'] + Number(t.amount) }), { in: 0, out: 0 })
  const dated = filter.from || filter.to

  return (
    <>
      <PageHeader title="Transaksi">
        <Button onClick={() => setEditing({})} className="flex items-center gap-1.5"><Icon name="plus" className="h-4 w-4" />Tambah</Button>
      </PageHeader>
      <QuickEntry onSaved={reload} />
      <Alert>{error || action.error}</Alert>

      {/* Pencarian dan filter */}
      <div className="mb-4 space-y-3">
        <div className="flex gap-2">
          <div className="relative flex-1">
            <Icon name="search" className="pointer-events-none absolute top-1/2 left-3.5 h-[18px] w-[18px] -translate-y-1/2 text-slate-400" />
            <input aria-label="Cari judul" className="input rounded-2xl! py-3! pl-10!" placeholder="Cari transaksi, mis. gaji" value={filter.q} onChange={(e) => update('q', e.target.value)} />
          </div>
          <button
            type="button"
            aria-pressed={showDates}
            onClick={() => setShowDates(!showDates)}
            className={`flex shrink-0 cursor-pointer items-center gap-2 rounded-2xl border px-3.5 text-sm font-semibold transition ${showDates || dated ? 'border-brand-600 bg-brand-50 text-brand-700' : 'border-slate-300 bg-surface text-slate-600 hover:bg-slate-50'}`}
          >
            <Icon name="calendar" className="h-[18px] w-[18px]" />
            <span className="hidden sm:inline">Tanggal</span>
          </button>
        </div>
        <div role="group" aria-label="Jenis" className="flex gap-2 overflow-x-auto pb-1">
          {TYPES.map(([value, label]) => (
            <button
              key={value}
              type="button"
              aria-pressed={filter.type === value}
              onClick={() => update('type', value)}
              className={`shrink-0 cursor-pointer rounded-full px-4 py-2 text-sm font-semibold transition active:scale-95 ${filter.type === value ? 'bg-hero text-white shadow-md shadow-black/20' : 'bg-surface text-slate-600 ring-1 ring-slate-200 hover:ring-slate-300'}`}
            >
              {label}
            </button>
          ))}
        </div>
        {showDates && (
          <div className="page-in grid grid-cols-2 gap-3 rounded-2xl border border-slate-200/80 bg-surface p-3">
            <Field label="Dari tanggal"><input className="input" type="date" value={filter.from} onChange={(e) => update('from', e.target.value)} /></Field>
            <Field label="Sampai tanggal"><input className="input" type="date" value={filter.to} onChange={(e) => update('to', e.target.value)} /></Field>
            {dated && <button type="button" onClick={() => { update('from', ''); update('to', '') }} className="col-span-2 cursor-pointer text-left text-sm font-semibold text-brand-600">Hapus filter tanggal</button>}
          </div>
        )}
      </div>

      {rows.length > 0 && (
        <div className="stagger mb-4 grid grid-cols-2 gap-3">
          <div className="rounded-2xl bg-emerald-50 p-4">
            <p className="flex items-center gap-1.5 text-xs font-semibold text-emerald-800"><Icon name="in" className="h-4 w-4" />Masuk di halaman ini</p>
            <p className="mt-1 text-lg font-extrabold text-emerald-700"><Money value={inPage.in} /></p>
          </div>
          <div className="rounded-2xl bg-rose-50 p-4">
            <p className="flex items-center gap-1.5 text-xs font-semibold text-rose-800"><Icon name="out" className="h-4 w-4" />Keluar di halaman ini</p>
            <p className="mt-1 text-lg font-extrabold text-rose-700"><Money value={inPage.out} /></p>
          </div>
        </div>
      )}

      {filter.type && data?.monthly.length > 0 && (
        <Card title={`${TYPE_LABEL[filter.type]} per bulan`} className="mb-4">
          <MonthlyChart data={toMonthlyData(data.monthly)} types={[filter.type]} />
        </Card>
      )}

      <Card>
        {loading && !data ? <Loading /> : <TransactionList rows={rows} grouped onOpen={setDetail} />}
        {data && <div className="mt-4 flex items-center justify-between gap-2 border-t border-slate-100 pt-3 text-sm">
          <Button variant="secondary" disabled={page === 0} onClick={() => setPage(page - 1)} aria-label="Sebelumnya"><Icon name="chevronLeft" className="h-4 w-4" /></Button>
          <span className="text-center text-slate-500">Halaman {page + 1} dari {pages} · {data?.count ?? 0} transaksi</span>
          <Button variant="secondary" disabled={page + 1 >= pages} onClick={() => setPage(page + 1)} aria-label="Berikutnya"><Icon name="chevronRight" className="h-4 w-4" /></Button>
        </div>}
      </Card>

      {detail && (
        <Modal title="Detail transaksi" onClose={() => setDetail(null)}>
          <TransactionDetail
            t={detail}
            busy={action.busy}
            onEdit={(t) => { setDetail(null); setEditing(t) }}
            onDelete={remove}
          />
        </Modal>
      )}

      {editing && (
        <Modal title={editing.id ? 'Ubah transaksi' : 'Tambah transaksi'} onClose={() => setEditing(null)}>
          <TransactionForm
            initial={editing.id ? editing : null}
            defaultType={filter.type === 'pemasukan' ? 'pemasukan' : 'pengeluaran'}
            onSaved={() => { setEditing(null); reload() }}
          />
        </Modal>
      )}
    </>
  )
}
