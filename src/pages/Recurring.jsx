import { useState } from 'react'
import { supabase } from '../lib/supabase'
import { unwrap, useAction, useLoad } from '../lib/data'
import { rupiah, tanggal, thisMonth, today } from '../lib/format'
import { Alert, Button, Card, Empty, Field, Loading, Modal, PageHeader, TypeBadge } from '../components/ui'

function RecurringForm({ initial, onSaved }) {
  const [form, setForm] = useState({
    title: initial?.title ?? '',
    type: initial?.type ?? 'pengeluaran',
    amount: initial?.amount ?? '',
    category_id: initial?.category_id ?? '',
    start_date: initial?.start_date ?? today(),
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
      title: form.title.trim(),
      amount: Number(form.amount),
      category_id: form.category_id ? Number(form.category_id) : null,
    }
    const ok = await run(async () => {
      const table = supabase.from('recurring')
      // Jenis dan tanggal tidak bisa diubah, supaya riwayat jadwal tidak kacau
      unwrap(await (initial
        ? table.update(row).eq('id', initial.id)
        : table.insert({ ...row, type: form.type, start_date: form.start_date })))
    })
    if (ok) onSaved()
  }

  return (
    <form onSubmit={submit} className="space-y-3">
      <Alert>{error}</Alert>
      {!initial && (
        <Field label="Jenis">
          <select className="input" value={form.type} onChange={set('type')}>
            <option value="pengeluaran">Pengeluaran</option>
            <option value="pemasukan">Pemasukan</option>
          </select>
        </Field>
      )}
      <Field label="Judul">
        <input className="input" required maxLength={255} placeholder="Gaji, Kos, Netflix" value={form.title} onChange={set('title')} />
      </Field>
      <Field label="Jumlah (Rp)">
        <input className="input" type="number" required min="1" step="1" value={form.amount} onChange={set('amount')} />
      </Field>
      <Field label="Kategori">
        <select className="input" value={form.category_id} onChange={set('category_id')}>
          <option value="">Tanpa kategori</option>
          {categories?.filter((c) => c.type === form.type).map((c) => (
            <option key={c.id} value={c.id}>{c.name}</option>
          ))}
        </select>
      </Field>
      {!initial && (
        <Field label="Tanggal pertama (berulang tiap bulan)">
          <input className="input" type="date" required min={`${thisMonth()}-01`} value={form.start_date} onChange={set('start_date')} />
        </Field>
      )}
      <Button type="submit" className="w-full" disabled={busy}>Simpan</Button>
    </form>
  )
}

export default function Recurring() {
  const [form, setForm] = useState(null) // null | {} (baru) | baris yang diubah
  const action = useAction()
  const { data, error, loading, reload } = useLoad(async () =>
    unwrap(await supabase.from('recurring_status').select('*').order('next_date')))

  async function handle(item, skip) {
    if (skip && !window.confirm(`Lewati "${item.title}" tanggal ${tanggal(item.next_date)} tanpa mencatatnya?`)) return
    await action.run(async () =>
      unwrap(await supabase.rpc('post_recurring', { p_id: item.id, p_date: item.next_date, p_skip: skip })))
    reload()
  }

  async function remove(item) {
    if (!window.confirm(`Hapus jadwal "${item.title}"? Transaksi yang sudah dicatat tetap ada.`)) return
    if (await action.run(async () => unwrap(await supabase.from('recurring').delete().eq('id', item.id)))) reload()
  }

  return (
    <>
      <PageHeader title="Transaksi Rutin">
        <Button onClick={() => setForm({})}>+ Tambah</Button>
      </PageHeader>
      <Alert>{error || action.error}</Alert>

      {loading && !data ? <Loading /> : (
        <>
          {!data?.length && <Card><Empty>Belum ada jadwal. Tambahkan gaji, kos, atau langganan bulanan.</Empty></Card>}
          <div className="grid gap-4 sm:grid-cols-2">
            {data?.map((r) => {
              const due = r.next_date <= today()
              return (
                <Card
                  key={r.id}
                  title={r.title}
                  action={(
                    <span className="flex gap-3">
                      <Button variant="link" onClick={() => setForm(r)}>Ubah</Button>
                      <Button variant="linkDanger" onClick={() => remove(r)}>Hapus</Button>
                    </span>
                  )}
                >
                  <div className="flex items-center gap-2">
                    <TypeBadge type={r.type} />
                    <strong>{rupiah(r.amount)}</strong>
                    <span className="text-sm text-slate-500">per bulan</span>
                  </div>
                  <p className={`mt-2 text-sm ${due ? 'font-medium text-rose-600' : 'text-slate-500'}`}>
                    {due ? 'Perlu dicatat' : 'Berikutnya'}: {tanggal(r.next_date)}
                  </p>
                  {due && (
                    <div className="mt-3 flex gap-2">
                      <Button disabled={action.busy} onClick={() => handle(r, false)}>Catat</Button>
                      <Button variant="secondary" disabled={action.busy} onClick={() => handle(r, true)}>Lewati</Button>
                    </div>
                  )}
                </Card>
              )
            })}
          </div>
        </>
      )}

      {form && (
        <Modal title={form.id ? 'Ubah jadwal' : 'Jadwal baru'} onClose={() => setForm(null)}>
          <RecurringForm initial={form.id ? form : null} onSaved={() => { setForm(null); reload() }} />
        </Modal>
      )}
    </>
  )
}
