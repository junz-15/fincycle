import { useState } from 'react'
import { supabase } from '../lib/supabase'
import { unwrap, useAction, useLoad } from '../lib/data'
import { ringkas, rupiah, tanggal, thisMonth, today, TYPE_COLOR } from '../lib/format'
import Icon from '../components/Icons'
import { Alert, Button, Card, Empty, Field, Loading, Modal, PageHeader, StatusChip, TypeIcon } from '../components/ui'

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

  const sumBy = (type) => (data ?? []).filter((r) => r.type === type).reduce((n, r) => n + Number(r.amount), 0)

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
        <Button onClick={() => setForm({})} className="flex items-center gap-1.5"><Icon name="plus" className="h-4 w-4" />Tambah</Button>
      </PageHeader>
      <Alert>{error || action.error}</Alert>

      {loading && !data ? <Loading /> : (
        <>
          {!data?.length && <Card><Empty>Belum ada jadwal. Tambahkan gaji, kos, atau langganan bulanan.</Empty></Card>}
          {data?.length > 0 && (
            <div className="mb-4 grid grid-cols-3 gap-2 md:gap-3">
              {[
                ['Keluar tiap bulan', sumBy('pengeluaran'), TYPE_COLOR.pengeluaran],
                ['Masuk tiap bulan', sumBy('pemasukan'), TYPE_COLOR.pemasukan],
                ['Menunggu dicatat', null, null],
              ].map(([label, value, color]) => (
                <div key={label} className="rounded-2xl border border-slate-200/80 bg-surface px-3.5 py-3">
                  <p className="flex items-center gap-1.5 text-xs text-slate-500">
                    {color && <span aria-hidden="true" className="h-2 w-2 rounded-full" style={{ backgroundColor: color }} />}{label}
                  </p>
                  <p className="mt-0.5 truncate text-sm font-bold text-ink tabular-nums md:text-base">
                    {value === null ? `${data.filter((r) => r.next_date <= today()).length} jadwal` : (
                      <>
                        <span className="sm:hidden">Rp {ringkas(value)}</span>
                        <span className="hidden sm:inline">{rupiah(value)}</span>
                      </>
                    )}
                  </p>
                </div>
              ))}
            </div>
          )}
          <div className="stagger grid gap-4 sm:grid-cols-2">
            {data?.map((r) => {
              const due = r.next_date <= today()
              return (
                <Card key={r.id}>
                  <div className="flex items-start gap-3">
                    <TypeIcon type={r.type} />
                    <div className="min-w-0 flex-1">
                      <h2 className="truncate font-bold text-ink">{r.title}</h2>
                      <p className="text-sm text-slate-500"><strong className="text-base text-ink tabular-nums">{rupiah(r.amount)}</strong> tiap bulan</p>
                    </div>
                    <span className="flex gap-3">
                      <Button variant="link" onClick={() => setForm(r)}>Ubah</Button>
                      <Button variant="linkDanger" onClick={() => remove(r)}>Hapus</Button>
                    </span>
                  </div>
                  <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3">
                    <StatusChip tone={due ? 'warn' : 'idle'}>{due ? 'Perlu dicatat' : 'Berikutnya'}: {tanggal(r.next_date)}</StatusChip>
                    {due && (
                      <span className="flex gap-2">
                        <Button variant="secondary" disabled={action.busy} onClick={() => handle(r, true)}>Lewati</Button>
                        <Button disabled={action.busy} onClick={() => handle(r, false)}>Catat</Button>
                      </span>
                    )}
                  </div>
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
