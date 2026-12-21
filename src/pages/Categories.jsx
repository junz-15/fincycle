import { useState } from 'react'
import { supabase } from '../lib/supabase'
import { unwrap, useAction, useLoad } from '../lib/data'
import { TYPE_COLOR, TYPE_LABEL } from '../lib/format'
import Icon from '../components/Icons'
import { Alert, Button, Card, PageHeader, TypeIcon } from '../components/ui'

export default function Categories() {
  const [form, setForm] = useState({ name: '', type: 'pengeluaran' })
  const action = useAction()
  const { data, error, reload } = useLoad(async () =>
    unwrap(await supabase.from('categories').select('*').order('name')))

  async function change(query) {
    const ok = await action.run(async () => unwrap(await query))
    if (ok) reload()
    return ok
  }

  async function add(e) {
    e.preventDefault()
    if (await change(supabase.from('categories').insert({ name: form.name.trim(), type: form.type }))) {
      setForm((f) => ({ ...f, name: '' }))
    }
  }

  function rename(c) {
    const name = window.prompt('Nama kategori', c.name)?.trim()
    if (name && name !== c.name) change(supabase.from('categories').update({ name }).eq('id', c.id))
  }

  function remove(c) {
    if (window.confirm(`Hapus kategori "${c.name}"? Transaksinya jadi tanpa kategori dan anggarannya ikut terhapus.`)) {
      change(supabase.from('categories').delete().eq('id', c.id))
    }
  }

  const count = (type) => data?.filter((c) => c.type === type).length ?? 0

  return (
    <>
      <PageHeader title="Kategori" />
      <Alert>{error || action.error}</Alert>

      <form onSubmit={add} className="mb-5 flex flex-col gap-2 rounded-3xl border border-slate-200/80 bg-surface p-2 sm:flex-row sm:items-center">
        <input
          aria-label="Nama kategori"
          className="min-w-0 flex-1 rounded-2xl bg-transparent px-4 py-3 text-[0.95rem] font-medium text-ink outline-none placeholder:text-slate-400 focus-visible:outline-none"
          placeholder="Nama kategori baru, mis. Pendidikan"
          required
          maxLength={50}
          value={form.name}
          onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
        />
        <div role="radiogroup" aria-label="Jenis kategori" className="relative grid grid-cols-2 rounded-xl bg-slate-200/70 p-1 sm:w-64">
          <span aria-hidden="true" className={`absolute inset-y-1 left-1 w-[calc(50%-0.25rem)] rounded-lg bg-surface shadow-sm transition-transform duration-300 ease-out ${form.type === 'pemasukan' ? 'translate-x-full' : ''}`} />
          {['pengeluaran', 'pemasukan'].map((t) => (
            <button
              key={t}
              type="button"
              role="radio"
              aria-checked={form.type === t}
              onClick={() => setForm((f) => ({ ...f, type: t }))}
              className={`relative cursor-pointer rounded-lg py-2 text-xs font-bold transition-colors ${form.type === t ? (t === 'pemasukan' ? 'text-emerald-600' : 'text-rose-600') : 'text-slate-500 hover:text-slate-700'}`}
            >
              {TYPE_LABEL[t]}
            </button>
          ))}
        </div>
        <Button type="submit" disabled={action.busy} className="flex items-center justify-center gap-1.5 rounded-xl! px-5! py-3!">
          <Icon name="plus" className="h-4 w-4" />Tambah
        </Button>
      </form>

      <div className="stagger grid gap-4 sm:grid-cols-2">
        {['pengeluaran', 'pemasukan'].map((type) => (
          <Card key={type}>
            <div className="mb-3 flex items-center gap-3">
              <TypeIcon type={type} />
              <h2 className="font-bold text-ink">{TYPE_LABEL[type]}</h2>
              <span className="ml-auto rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-semibold text-slate-600">{count(type)}</span>
            </div>
            <ul className="space-y-1">
              {data?.filter((c) => c.type === type).map((c) => (
                <li key={c.id} className="group -mx-2 flex items-center gap-3 rounded-xl px-2 py-2 text-sm transition-colors hover:bg-slate-50">
                  <span
                    aria-hidden="true"
                    className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-xs font-extrabold"
                    style={{ backgroundColor: `color-mix(in srgb, ${TYPE_COLOR[type]} 14%, transparent)`, color: TYPE_COLOR[type] }}
                  >
                    {c.name.slice(0, 1).toUpperCase()}
                  </span>
                  <span className="min-w-0 flex-1 truncate font-semibold text-ink">{c.name}</span>
                  <span className="flex gap-0.5 opacity-60 transition-opacity group-focus-within:opacity-100 group-hover:opacity-100">
                    <button type="button" aria-label="Ubah" title="Ubah nama" onClick={() => rename(c)} className="cursor-pointer rounded-lg p-1.5 text-slate-500 hover:bg-slate-200/60 hover:text-brand-600"><Icon name="edit" className="h-4 w-4" /></button>
                    <button type="button" aria-label="Hapus" title="Hapus" onClick={() => remove(c)} className="cursor-pointer rounded-lg p-1.5 text-slate-500 hover:bg-rose-50 hover:text-rose-600"><Icon name="trash" className="h-4 w-4" /></button>
                  </span>
                </li>
              ))}
            </ul>
          </Card>
        ))}
      </div>
    </>
  )
}
