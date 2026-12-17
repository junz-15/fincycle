import { useState } from 'react'
import { supabase } from '../lib/supabase'
import { unwrap, useAction, useLoad } from '../lib/data'
import { rupiah, tanggal, today } from '../lib/format'
import { HeroSeal } from '../components/Brand'
import Icon from '../components/Icons'
import Money from '../components/Money'
import { Alert, Button, Field, Loading, Modal, PageHeader } from '../components/ui'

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
      <p className="text-3xl font-extrabold text-ink">{rupiah(amount)}</p>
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
        <Button onClick={() => setAdding(true)} className="flex items-center gap-1.5"><Icon name="plus" className="h-4 w-4" />Tambah</Button>
      </PageHeader>
      <Alert>{error || action.error}</Alert>

      {loading && !data ? <Loading /> : (
        <>
          {data?.length > 0 && (() => {
            const total = data.reduce((t, c) => t + Number(c.price), 0)
            const paid = data.reduce((t, c) => t + Number(c.paid), 0)
            return (
              <div className="page-in relative mb-5 overflow-hidden rounded-[2rem] bg-hero p-5 text-white md:p-7 aura">
                <div aria-hidden="true" className="glow absolute -top-24 -right-16 h-64 w-64 rounded-full bg-brand-500/40 blur-3xl" />
          <HeroSeal />
                <div className="relative flex flex-wrap items-end justify-between gap-4">
                  <div>
                    <p className="text-sm text-white/70">Total sisa cicilan</p>
                    <p className="mt-1 text-3xl font-extrabold md:text-4xl"><Money value={data.reduce((t, c) => t + Number(c.remaining), 0)} /></p>
                  </div>
                  <div className="flex gap-2 text-xs font-semibold">
                    <span className="rounded-full bg-white/10 px-3 py-1.5">{data.filter((c) => c.remaining > 0).length} berjalan</span>
                    <span className="rounded-full bg-emerald-500/25 px-3 py-1.5 text-emerald-300">{data.filter((c) => c.remaining <= 0).length} lunas</span>
                  </div>
                </div>
                <div className="relative mt-5 h-2.5 overflow-hidden rounded-full bg-white/10">
                  <div className="grow-x h-full rounded-full bg-gold" style={{ width: `${(paid / total) * 100}%` }} />
                </div>
                <p className="relative mt-2 text-xs text-white/60">{rupiah(paid)} sudah dibayar dari {rupiah(total)}</p>
              </div>
            )
          })()}

          {!data?.length && (
            <div className="page-in flex flex-col items-center rounded-[2rem] border-2 border-dashed border-slate-200 bg-surface px-6 py-12 text-center">
              <span className="flex h-16 w-16 items-center justify-center rounded-3xl bg-indigo-50 text-indigo-600"><Icon name="card" className="h-8 w-8" /></span>
              <p className="mt-4 text-lg font-bold text-ink">Belum ada cicilan.</p>
              <p className="mt-1 max-w-xs text-sm text-slate-500">Tambahkan barang yang sedang kamu cicil supaya jatuh temponya terpantau.</p>
            </div>
          )}

          <div className="stagger grid gap-4 md:grid-cols-2">
            {data?.map((c) => {
              const lunas = c.remaining <= 0
              const late = !lunas && c.next_due_date < today()
              return (
                <article key={c.id} className={`relative overflow-hidden rounded-[1.75rem] p-5 text-white shadow-lg ${lunas ? 'bg-linear-to-br from-[#0d5a48] to-[#0a3a3c] shadow-emerald-900/30' : 'aura bg-linear-to-br from-[var(--hero-a)] via-[var(--hero-b)] to-[var(--hero-c)] shadow-brand-900/20'}`}>
                  <div aria-hidden="true" className="absolute -right-10 -bottom-16 h-48 w-48 rounded-full border-[18px] border-white/[0.06]" />
                  <div aria-hidden="true" className="absolute -top-8 right-16 h-24 w-24 rounded-full border-[10px] border-white/[0.05]" />
                  <div className="relative flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-xs text-white/60">Cicilan</p>
                      <h2 className="truncate text-xl font-extrabold">{c.item_name}</h2>
                    </div>
                    <button type="button" aria-label="Hapus" onClick={() => remove(c)} className="flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-xl bg-white/10 text-white/80 transition hover:bg-rose-600 hover:text-white">
                      <Icon name="trash" className="h-4 w-4" />
                    </button>
                  </div>

                  <p className="relative mt-4 text-xs text-white/60">Sisa</p>
                  <p className="relative text-2xl font-extrabold tracking-tight">{rupiah(c.remaining)}</p>

                  {/* Satu ruas per bulan cicilan */}
                  <div className="relative mt-4 flex gap-1" aria-hidden="true">
                    {c.tenor <= 36
                      ? Array.from({ length: c.tenor }, (_, i) => (
                        <span key={i} className={`h-1.5 flex-1 rounded-full ${i < c.paid_count ? 'bg-gold' : 'bg-white/15'}`} style={{ transition: `background-color 0.3s ${i * 0.04}s` }} />
                      ))
                      : <span className="h-1.5 flex-1 overflow-hidden rounded-full bg-white/15"><span className="block h-full rounded-full bg-gold" style={{ width: `${(c.paid / c.price) * 100}%` }} /></span>}
                  </div>
                  <p className="relative mt-2 text-xs text-white/70">
                    Harga {rupiah(c.price)} · {c.tenor} bulan · sudah {c.paid_count}x bayar
                  </p>

                  <div className="relative mt-4 flex items-center justify-between gap-3 border-t border-white/10 pt-4">
                    {lunas ? (
                      <span className="flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1.5 text-sm font-bold">
                        <Icon name="check" className="h-4 w-4" />
                        <span>Lunas</span>
                      </span>
                    ) : (
                      <span className={`flex items-center gap-1.5 text-sm ${late ? 'font-bold text-rose-100' : 'text-white/80'}`}>
                        <Icon name={late ? 'alert' : 'clock'} className="h-4 w-4" />
                        {late ? 'Terlambat' : 'Jatuh tempo'} {tanggal(c.next_due_date)}
                      </span>
                    )}
                    {!lunas && (
                      <Button onClick={() => setPaying(c)} className="bg-gold! text-night! hover:brightness-105">Bayar</Button>
                    )}
                  </div>
                </article>
              )
            })}
          </div>
        </>
      )}

      {adding && <Modal title="Cicilan baru" onClose={() => setAdding(false)}><AddForm onSaved={done} /></Modal>}
      {paying && <Modal title="Bayar cicilan" onClose={() => setPaying(null)}><PayForm item={paying} onSaved={done} /></Modal>}
    </>
  )
}
