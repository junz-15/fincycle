import { useState } from 'react'
import { supabase } from '../lib/supabase'
import { unwrap, useAction, useLoad } from '../lib/data'
import { TYPE_COLOR, TYPE_LABEL } from '../lib/format'
import { Alert, Button, Card, Field, PageHeader, TypeIcon } from '../components/ui'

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

  return (
    <>
      <PageHeader title="Kategori" />
      <Alert>{error || action.error}</Alert>

      <Card className="mb-4">
        <form onSubmit={add} className="grid items-end gap-3 sm:grid-cols-3">
          <Field label="Nama kategori">
            <input className="input" required maxLength={50} value={form.name} onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))} />
          </Field>
          <Field label="Jenis">
            <select className="input" value={form.type} onChange={(e) => setForm((f) => ({ ...f, type: e.target.value }))}>
              <option value="pengeluaran">Pengeluaran</option>
              <option value="pemasukan">Pemasukan</option>
            </select>
          </Field>
          <Button type="submit" disabled={action.busy}>Tambah</Button>
        </form>
      </Card>

      <div className="stagger grid gap-4 sm:grid-cols-2">
        {['pengeluaran', 'pemasukan'].map((type) => (
          <Card key={type}>
            <div className="mb-2 flex items-center gap-3">
              <TypeIcon type={type} />
              <h2 className="font-bold text-ink">{TYPE_LABEL[type]}</h2>
              <span className="ml-auto text-sm text-slate-500">{data?.filter((c) => c.type === type).length ?? 0} kategori</span>
            </div>
            <ul className="divide-y divide-slate-100">
              {data?.filter((c) => c.type === type).map((c) => (
                <li key={c.id} className="flex items-center justify-between py-2.5 text-sm">
                  <span className="flex items-center gap-2.5 font-medium">
                    <span aria-hidden="true" className="h-2 w-2 rounded-full" style={{ backgroundColor: TYPE_COLOR[type] }} />
                    {c.name}
                  </span>
                  <span className="flex gap-3">
                    <Button variant="link" onClick={() => rename(c)}>Ubah</Button>
                    <Button variant="linkDanger" onClick={() => remove(c)}>Hapus</Button>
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
