import { useState } from 'react'
import { supabase } from '../lib/supabase'
import { unwrap, useAction, useLoad } from '../lib/data'
import { TYPE_LABEL } from '../lib/format'
import { Alert, Button, Card, Field, PageHeader } from '../components/ui'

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

      <div className="grid gap-4 sm:grid-cols-2">
        {['pengeluaran', 'pemasukan'].map((type) => (
          <Card key={type} title={TYPE_LABEL[type]}>
            <ul className="divide-y divide-slate-100">
              {data?.filter((c) => c.type === type).map((c) => (
                <li key={c.id} className="flex items-center justify-between py-2 text-sm">
                  {c.name}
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
