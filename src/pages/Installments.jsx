import { useState } from 'react'
import { supabase } from '../lib/supabase'
import { unwrap, useAction, useLoad } from '../lib/data'
import { rupiah, tanggal, today } from '../lib/format'
import { Alert, Button, Card, Empty, Field, Loading, Modal, PageHeader, Progress, Stat } from '../components/ui'

function AddForm({ onSaved }) {
  const [form, setForm] = useState({
    item_name: '', price: '', tenor: 12, first_due_date: today(), payNow: true,
  })
  const { busy, error, run } = useAction()
  const set = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.value }))
  const monthly = Math.floor(Number(form.price) / Number(form.tenor)) || 0

  async function submit(e) {
    e.preventDefault()
    const ok = await run(async () => {
      const row = unwrap(await supabase.from('installments').insert({
        item_name: form.item_name.trim(),
        price: Number(form.price),
        tenor: Number(form.tenor),
        first_due_date: form.first_due_date,
      }).select('id').single())
      if (form.payNow) {
        const { error: payError } = await supabase.rpc('pay_installment', { p_installment_id: row.id, p_date: today() })
        if (payError) {
          // batalkan supaya tidak tersimpan setengah jadi
          await supabase.from('installments').delete().eq('id', row.id)
          throw payError
        }
      }
    })
    if (ok) onSaved()
  }

  return (
    <form onSubmit={submit} className="space-y-3">
      <Alert>{error}</Alert>
      <Field label="Nama barang">
        <input className="input" required maxLength={255} value={form.item_name} onChange={set('item_name')} />
      </Field>
      <Field label="Harga total (Rp)">
        <input className="input" type="number" required min={form.tenor || 1} step="1" value={form.price} onChange={set('price')} />
      </Field>
      <Field label="Lama cicilan (bulan)">
        <input className="input" type="number" required min="1" max="120" value={form.tenor} onChange={set('tenor')} />
      </Field>
      <Field label="Jatuh tempo pertama">
        <input className="input" type="date" required value={form.first_due_date} onChange={set('first_due_date')} />
      </Field>
      <label className="flex items-center gap-2 text-sm">
        <input type="checkbox" checked={form.payNow} onChange={(e) => setForm((f) => ({ ...f, payNow: e.target.checked }))} />
        Cicilan pertama sudah dibayar hari ini
      </label>
      <p className="text-sm text-slate-500">Per bulan sekitar {rupiah(monthly)}</p>
      <Button type="submit" className="w-full" disabled={busy}>Simpan</Button>
    </form>
  )
}

function PayForm({ item, onSaved }) {
  const [date, setDate] = useState(today())
  const { busy, error, run } = useAction()
  // Pembayaran terakhir menyerap sisa pembulatan (sama dengan fungsi di database)
  const amount = item.paid_count >= item.tenor - 1
    ? item.remaining
    : Math.min(Math.floor(item.price / item.tenor), item.remaining)

  async function submit(e) {
    e.preventDefault()
    const ok = await run(async () =>
      unwrap(await supabase.rpc('pay_installment', { p_installment_id: item.id, p_date: date })))
    if (ok) onSaved()
  }

  return (
    <form onSubmit={submit} className="space-y-3">
      <Alert>{error}</Alert>
      <p className="text-sm">Pembayaran ke-{item.paid_count + 1} untuk <strong>{item.item_name}</strong></p>
      <p className="text-2xl font-bold">{rupiah(amount)}</p>
      <Field label="Tanggal bayar">
        <input className="input" type="date" required value={date} onChange={(e) => setDate(e.target.value)} />
      </Field>
      <Button type="submit" className="w-full" disabled={busy}>Bayar</Button>
    </form>
  )
}

export default function Installments() {
  const [adding, setAdding] = useState(false)
  const [paying, setPaying] = useState(null)
  const action = useAction()
  const { data, error, loading, reload } = useLoad(async () =>
    unwrap(await supabase.from('installment_status').select('*').order('created_at', { ascending: false })))

  async function remove(item) {
    if (!window.confirm(`Hapus cicilan "${item.item_name}"? Riwayat pembayarannya tetap ada di Transaksi.`)) return
    if (await action.run(async () => unwrap(await supabase.from('installments').delete().eq('id', item.id)))) reload()
  }

  const done = () => { setAdding(false); setPaying(null); reload() }

  return (
    <>
      <PageHeader title="Cicilan">
        <Button onClick={() => setAdding(true)}>+ Tambah</Button>
      </PageHeader>
      <Alert>{error || action.error}</Alert>

      {loading && !data ? <Loading /> : (
        <>
          <div className="mb-4">
            <Stat label="Total sisa cicilan" value={rupiah(data?.reduce((s, c) => s + Number(c.remaining), 0))} />
          </div>
          {!data?.length && <Card><Empty>Belum ada cicilan.</Empty></Card>}
          <div className="grid gap-4 sm:grid-cols-2">
            {data?.map((c) => (
              <Card
                key={c.id}
                title={c.item_name}
                action={<Button variant="linkDanger" onClick={() => remove(c)}>Hapus</Button>}
              >
                <p className="text-sm text-slate-500">
                  Harga {rupiah(c.price)} · {c.tenor} bulan · sudah {c.paid_count}x bayar
                </p>
                <div className="my-3"><Progress value={c.paid} max={c.price} tone="bg-emerald-500" /></div>
                <div className="flex items-end justify-between gap-3">
                  <div>
                    <p className="text-sm">Sisa <strong>{rupiah(c.remaining)}</strong></p>
                    <p className="text-xs text-slate-500">
                      {c.next_due_date ? `Jatuh tempo ${tanggal(c.next_due_date)}` : 'Tidak ada tagihan lagi'}
                    </p>
                  </div>
                  {c.remaining > 0 ? (
                    <Button onClick={() => setPaying(c)}>Bayar</Button>
                  ) : (
                    <span className="rounded-full bg-emerald-100 px-3 py-1 text-sm font-medium text-emerald-700">Lunas</span>
                  )}
                </div>
              </Card>
            ))}
          </div>
        </>
      )}

      {adding && <Modal title="Cicilan baru" onClose={() => setAdding(false)}><AddForm onSaved={done} /></Modal>}
      {paying && <Modal title="Bayar cicilan" onClose={() => setPaying(null)}><PayForm item={paying} onSaved={done} /></Modal>}
    </>
  )
}
