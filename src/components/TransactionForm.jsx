import { useState } from 'react'
import { supabase } from '../lib/supabase'
import { unwrap, useAction, useLoad } from '../lib/data'
import { today } from '../lib/format'
import Icon from './Icons'
import { Alert, Button, Field } from './ui'

// Tambah atau ubah pemasukan/pengeluaran. Cicilan dikelola di halaman Cicilan.
export default function TransactionForm({ initial, defaultType = 'pengeluaran', onSaved }) {
  const [form, setForm] = useState({
    title: initial?.title ?? '',
    description: initial?.description ?? '',
    type: initial?.type ?? defaultType,
    amount: initial?.amount ?? '',
    transaction_date: initial?.transaction_date ?? today(),
    category_id: initial?.category_id ?? '',
  })
  const { data: categories } = useLoad(
    async () => unwrap(await supabase.from('categories').select('*').order('name')),
  )
  const { busy, error, run } = useAction()

  const set = (key) => (e) =>
    setForm((f) => ({ ...f, [key]: e.target.value, ...(key === 'type' && { category_id: '' }) }))

  async function submit(e) {
    e.preventDefault()
    const row = {
      ...form,
      title: form.title.trim(),
      description: form.description.trim() || null,
      amount: Number(form.amount),
      category_id: form.category_id ? Number(form.category_id) : null,
    }
    const ok = await run(async () => {
      const table = supabase.from('transactions')
      unwrap(await (initial ? table.update(row).eq('id', initial.id) : table.insert(row)))
    })
    if (ok) onSaved()
  }

  return (
    <form onSubmit={submit} className="space-y-3">
      <Alert>{error}</Alert>
      <div role="radiogroup" aria-label="Jenis" className="grid grid-cols-2 gap-1 rounded-2xl bg-slate-100 p-1">
        {[['pengeluaran', 'Pengeluaran', 'out'], ['pemasukan', 'Pemasukan', 'in']].map(([value, label, icon]) => (
          <label key={value} className={`flex cursor-pointer items-center justify-center gap-1.5 rounded-xl py-2.5 text-sm font-semibold transition ${form.type === value ? (value === 'pemasukan' ? 'bg-surface text-emerald-700 shadow-sm' : 'bg-surface text-rose-700 shadow-sm') : 'text-slate-500 hover:text-slate-700'}`}>
            <input type="radio" name="jenis" value={value} checked={form.type === value} onChange={set('type')} className="sr-only" />
            <Icon name={icon} className="h-4 w-4" />
            {label}
          </label>
        ))}
      </div>
      <Field label="Judul">
        <input className="input" required maxLength={255} value={form.title} onChange={set('title')} />
      </Field>
      <Field label="Jumlah (Rp)">
        <div className="relative">
          <span className="pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 text-lg font-bold text-slate-400">Rp</span>
          <input className="input py-3! pl-11! text-xl! font-extrabold text-ink" type="number" inputMode="numeric" required min="1" step="1" placeholder="0" value={form.amount} onChange={set('amount')} />
        </div>
      </Field>
      <Field label="Kategori">
        <select className="input" value={form.category_id} onChange={set('category_id')}>
          <option value="">Tanpa kategori</option>
          {categories?.filter((c) => c.type === form.type).map((c) => (
            <option key={c.id} value={c.id}>{c.name}</option>
          ))}
        </select>
      </Field>
      <Field label="Tanggal">
        <input className="input" type="date" required value={form.transaction_date} onChange={set('transaction_date')} />
      </Field>
      <Field label="Deskripsi (opsional)">
        <textarea className="input" rows="2" value={form.description} onChange={set('description')} />
      </Field>
      <Button type="submit" className="w-full" disabled={busy}>
        {busy ? 'Menyimpan...' : 'Simpan'}
      </Button>
    </form>
  )
}
