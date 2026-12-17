import { useState } from 'react'
import { supabase } from '../lib/supabase'
import { fetchAll, unwrap, useAction, useLoad } from '../lib/data'
import { monthRange, rupiah, thisMonth } from '../lib/format'
import { CycleRing, HeroSeal } from '../components/Brand'
import Icon from '../components/Icons'
import Money from '../components/Money'
import { Alert, Button, Field, Loading, Modal, PageHeader, StatusChip } from '../components/ui'

export default function Budgets() {
  const [month, setMonth] = useState(thisMonth())
  const [form, setForm] = useState({ category_id: '', limit_amount: '' })
  const [editing, setEditing] = useState(false)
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
      setEditing(false)
      reload()
    }
  }

  async function remove(b) {
    if (!window.confirm(`Hapus anggaran "${b.categories.name}"?`)) return
    if (await action.run(async () => unwrap(await supabase.from('budgets').delete().eq('id', b.id)))) reload()
  }

  const items = (data?.budgets ?? []).map((b) => {
    const spent = data.spending.filter((x) => x.category_id === b.category_id).reduce((t, x) => t + Number(x.amount), 0)
    return { ...b, spent, ratio: spent / b.limit_amount }
  })
  const totalLimit = items.reduce((t, b) => t + Number(b.limit_amount), 0)
  const totalSpent = items.reduce((t, b) => t + b.spent, 0)
  const tone = (r) => (r > 1 ? 'bad' : r >= 0.8 ? 'warn' : 'good')
  const COLOR = { bad: 'var(--color-rose-600)', warn: '#f59e0b', good: 'var(--color-emerald-600)' }
  const LABEL = { bad: 'Terlewati', warn: 'Hampir habis', good: 'Aman' }

  return (
    <>
      <PageHeader title="Anggaran">
        <input aria-label="Bulan" type="month" className="input w-auto!" value={month} onChange={(e) => e.target.value && setMonth(e.target.value)} />
        <Button onClick={() => setEditing(true)} className="flex items-center gap-1.5"><Icon name="plus" className="h-4 w-4" />Atur anggaran</Button>
      </PageHeader>
      <Alert>{error || action.error}</Alert>
      {loading && !data && <Loading />}

      {items.length > 0 && (
        <div className="page-in relative mb-5 grid items-center gap-5 overflow-hidden rounded-[2rem] bg-hero p-5 text-white sm:grid-cols-[auto_1fr] md:p-7 aura">
          <div aria-hidden="true" className="glow absolute -right-16 -bottom-24 h-64 w-64 rounded-full bg-brand-500/40 blur-3xl" />
          <HeroSeal />
          <div className="justify-self-center">
            <CycleRing progress={totalSpent / totalLimit} size={128} stroke={12} color={COLOR[tone(totalSpent / totalLimit)]}>
              <span className="text-2xl font-extrabold">{Math.round((totalSpent / totalLimit) * 100)}%</span>
              <span className="text-[11px] text-white/60">terpakai</span>
            </CycleRing>
          </div>
          <div className="relative">
            <p className="text-sm text-white/70">Sisa anggaran bulan ini</p>
            <p className={`text-3xl font-extrabold ${totalSpent > totalLimit ? 'text-rose-300' : ''}`}><Money value={totalLimit - totalSpent} /></p>
            <p className="mt-1 text-sm text-white/60">Terpakai {rupiah(totalSpent)} dari {rupiah(totalLimit)}</p>
            <div className="mt-4 flex flex-wrap gap-2 text-xs font-semibold">
              {['good', 'warn', 'bad'].map((k) => (
                <span key={k} className="flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1.5">
                  <span aria-hidden="true" className="h-2 w-2 rounded-full" style={{ backgroundColor: COLOR[k] }} />
                  {items.filter((b) => tone(b.ratio) === k).length} {LABEL[k].toLowerCase()}
                </span>
              ))}
            </div>
          </div>
        </div>
      )}

      {data && !items.length && (
        <div className="page-in flex flex-col items-center rounded-[2rem] border-2 border-dashed border-slate-200 bg-surface px-6 py-12 text-center">
          <span className="flex h-16 w-16 items-center justify-center rounded-3xl bg-orange-50 text-orange-600"><Icon name="gauge" className="h-8 w-8" /></span>
          <p className="mt-4 text-lg font-bold text-ink">Belum ada anggaran untuk bulan ini.</p>
          <p className="mt-1 max-w-xs text-sm text-slate-500">Tentukan batas pengeluaran per kategori, nanti kamu diingatkan kalau hampir habis.</p>
          <Button className="mt-5" onClick={() => setEditing(true)}>Atur anggaran</Button>
        </div>
      )}

      <div className="stagger grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {items.map((b) => {
          const t = tone(b.ratio)
          return (
            <article key={b.id} className="rounded-3xl border border-slate-200/80 bg-surface p-5">
              <div className="flex items-start gap-4">
                <CycleRing progress={b.ratio} size={72} stroke={8} track="rgb(255 255 255 / 0.08)" color={COLOR[t]}>
                  <span className="text-sm font-extrabold text-ink">{Math.round(b.ratio * 100)}%</span>
                </CycleRing>
                <div className="min-w-0 flex-1">
                  <div className="flex items-start justify-between gap-2">
                    <h2 className="truncate font-bold text-ink">{b.categories.name}</h2>
                    <button type="button" aria-label="Hapus" onClick={() => remove(b)} className="-mt-1 -mr-1 flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-lg text-slate-400 transition hover:bg-rose-50 hover:text-rose-600">
                      <Icon name="trash" className="h-4 w-4" />
                    </button>
                  </div>
                  <p className="text-sm text-slate-500">{rupiah(b.spent)} dari {rupiah(b.limit_amount)} ({Math.round(b.ratio * 100)}%)</p>
                  <div className="mt-2"><StatusChip tone={t}>{LABEL[t]}</StatusChip></div>
                </div>
              </div>
              <p className="mt-4 rounded-2xl bg-slate-50 px-3.5 py-2.5 text-sm font-semibold text-ink">
                {b.ratio > 1 ? `Lewat ${rupiah(b.spent - b.limit_amount)}` : `Tersisa ${rupiah(b.limit_amount - b.spent)}`}
              </p>
            </article>
          )
        })}
      </div>

      {editing && (
        <Modal title="Atur anggaran" onClose={() => setEditing(false)}>
          <form onSubmit={submit} className="space-y-3">
            <p className="text-sm text-slate-500">Kalau kategori itu sudah punya anggaran di bulan ini, batasnya diperbarui.</p>
            <Field label="Kategori">
              <select className="input" required value={form.category_id} onChange={(e) => setForm((f) => ({ ...f, category_id: e.target.value }))}>
                <option value="">Pilih kategori</option>
                {data?.categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
              </select>
            </Field>
            <Field label="Batas (Rp)">
              <input className="input" type="number" required min="1" step="1" value={form.limit_amount} onChange={(e) => setForm((f) => ({ ...f, limit_amount: e.target.value }))} />
            </Field>
            <Button type="submit" className="w-full" disabled={action.busy}>Simpan</Button>
          </form>
        </Modal>
      )}
    </>
  )
}
