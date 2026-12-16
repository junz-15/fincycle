import { useState } from 'react'
import { supabase } from '../lib/supabase'
import { fetchAll, unwrap, useAction, useLoad } from '../lib/data'
import { monthRange, rupiah, thisMonth } from '../lib/format'
import { Alert, Button, Card, Empty, Field, Loading, PageHeader, Progress } from '../components/ui'

export default function Budgets() {
  const [month, setMonth] = useState(thisMonth())
  const [form, setForm] = useState({ category_id: '', limit_amount: '' })
  const action = useAction()

  const { data, error, loading, reload } = useLoad(async () => {
    const { start, end } = monthRange(month)
    const [budgets, categories, spending] = await Promise.all([
      supabase.from('budgets').select('*, categories(name)').eq('month', start).order('id').then(unwrap),
      supabase.from('categories').select('*').eq('type', 'pengeluaran').order('name').then(unwrap),
      fetchAll(() => supabase.from('transactions').select('amount, category_id')
        .eq('type', 'pengeluaran').gte('transaction_date', start).lt('transaction_date', end).order('id')),
    ])
    return { budgets, categories, spending }
  }, [month])

  async function submit(e) {
    e.preventDefault()
    // upsert: kalau kategori itu sudah punya anggaran di bulan ini, nilainya diperbarui
    const ok = await action.run(async () =>
      unwrap(await supabase.from('budgets').upsert(
        { category_id: Number(form.category_id), month: `${month}-01`, limit_amount: Number(form.limit_amount) },
        { onConflict: 'user_id,category_id,month' },
      )))
    if (ok) {
      setForm({ category_id: '', limit_amount: '' })
      reload()
    }
  }

  async function remove(b) {
    if (!window.confirm(`Hapus anggaran "${b.categories.name}"?`)) return
    if (await action.run(async () => unwrap(await supabase.from('budgets').delete().eq('id', b.id)))) reload()
  }

  return (
    <>
      <PageHeader title="Anggaran">
        <input aria-label="Bulan" type="month" className="input w-auto!" value={month} onChange={(e) => e.target.value && setMonth(e.target.value)} />
      </PageHeader>
      <Alert>{error || action.error}</Alert>

      <Card title="Atur batas pengeluaran" className="mb-4">
        <form onSubmit={submit} className="grid items-end gap-3 sm:grid-cols-3">
          <Field label="Kategori">
            <select className="input" required value={form.category_id} onChange={(e) => setForm((f) => ({ ...f, category_id: e.target.value }))}>
              <option value="">Pilih kategori</option>
              {data?.categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
          </Field>
          <Field label="Batas (Rp)">
            <input className="input" type="number" required min="1" step="1" value={form.limit_amount} onChange={(e) => setForm((f) => ({ ...f, limit_amount: e.target.value }))} />
          </Field>
          <Button type="submit" disabled={action.busy}>Simpan</Button>
        </form>
      </Card>

      {loading && !data && <Loading />}
      {data && !data.budgets.length && <Card><Empty>Belum ada anggaran untuk bulan ini.</Empty></Card>}
      <div className="grid gap-4 sm:grid-cols-2">
        {data?.budgets.map((b) => {
          const spent = data.spending.filter((s) => s.category_id === b.category_id).reduce((t, s) => t + Number(s.amount), 0)
          const ratio = spent / b.limit_amount
          return (
            <Card key={b.id} title={b.categories.name} action={<Button variant="linkDanger" onClick={() => remove(b)}>Hapus</Button>}>
              <p className="mb-2 text-sm">{rupiah(spent)} dari {rupiah(b.limit_amount)} ({Math.round(ratio * 100)}%)</p>
              <Progress value={spent} max={b.limit_amount} tone={ratio > 1 ? 'bg-rose-600' : ratio >= 0.8 ? 'bg-amber-500' : 'bg-emerald-500'} />
              <p className="mt-2 text-xs text-slate-500">
                {ratio > 1 ? `Lewat ${rupiah(spent - b.limit_amount)}` : `Tersisa ${rupiah(b.limit_amount - spent)}`}
              </p>
            </Card>
          )
        })}
      </div>
    </>
  )
}
