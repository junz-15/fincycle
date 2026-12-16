import { useEffect, useState } from 'react'
import { useSearchParams } from 'react-router'
import { supabase } from '../lib/supabase'
import { unwrap, useAction, useLoad } from '../lib/data'
import { TYPE_LABEL } from '../lib/format'
import { MonthlyChart, toMonthlyData } from '../components/Charts'
import TransactionForm from '../components/TransactionForm'
import TransactionList from '../components/TransactionList'
import Icon from '../components/Icons'
import { Alert, Button, Card, Field, Loading, Modal, PageHeader } from '../components/ui'

const PAGE_SIZE = 10

export default function Transactions() {
  const [filter, setFilter] = useState({ type: '', q: '', from: '', to: '' })
  const [page, setPage] = useState(0)
  const [editing, setEditing] = useState(null) // null = tertutup, {} = baru, objek = ubah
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

  const set = (key) => (e) => {
    setFilter((f) => ({ ...f, [key]: e.target.value }))
    setPage(0)
  }

  async function remove(t) {
    const note = t.type === 'cicilan' ? ' Sisa cicilan akan bertambah kembali.' : ''
    if (!window.confirm(`Hapus transaksi "${t.title}"?${note}`)) return
    const ok = await action.run(async () => unwrap(await supabase.from('transactions').delete().eq('id', t.id)))
    if (!ok) return
    if (data.rows.length === 1 && page > 0) setPage(page - 1)
    else reload()
  }

  const pages = Math.max(1, Math.ceil((data?.count ?? 0) / PAGE_SIZE))

  return (
    <>
      <PageHeader title="Transaksi">
        <Button onClick={() => setEditing({})} className="flex items-center gap-1.5"><Icon name="plus" className="h-4 w-4" />Tambah</Button>
      </PageHeader>
      <Alert>{error || action.error}</Alert>

      <Card className="mb-4">
        <div className="grid gap-3 sm:grid-cols-4">
          <Field label="Jenis">
            <select className="input" value={filter.type} onChange={set('type')}>
              <option value="">Semua jenis</option>
              {Object.entries(TYPE_LABEL).map(([v, label]) => <option key={v} value={v}>{label}</option>)}
            </select>
          </Field>
          <Field label="Cari judul">
            <input className="input" placeholder="mis. gaji" value={filter.q} onChange={set('q')} />
          </Field>
          <Field label="Dari tanggal">
            <input className="input" type="date" value={filter.from} onChange={set('from')} />
          </Field>
          <Field label="Sampai tanggal">
            <input className="input" type="date" value={filter.to} onChange={set('to')} />
          </Field>
        </div>
      </Card>

      {filter.type && data?.monthly.length > 0 && (
        <Card title={`${TYPE_LABEL[filter.type]} per bulan`} className="mb-4">
          <MonthlyChart data={toMonthlyData(data.monthly)} types={[filter.type]} />
        </Card>
      )}

      <Card>
        {loading && !data ? <Loading /> : <TransactionList rows={data?.rows ?? []} onEdit={setEditing} onDelete={remove} />}
        <div className="mt-3 flex items-center justify-between border-t border-slate-100 pt-3 text-sm">
          <Button variant="secondary" disabled={page === 0} onClick={() => setPage(page - 1)}>Sebelumnya</Button>
          <span className="text-slate-500">Halaman {page + 1} dari {pages} · {data?.count ?? 0} transaksi</span>
          <Button variant="secondary" disabled={page + 1 >= pages} onClick={() => setPage(page + 1)}>Berikutnya</Button>
        </div>
      </Card>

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
