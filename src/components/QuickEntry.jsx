import { useMemo, useState } from 'react'
import { supabase } from '../lib/supabase'
import { unwrap, useAction, useLoad } from '../lib/data'
import { parseQuick } from '../lib/quick'
import { rupiah, tanggal } from '../lib/format'
import Icon from './Icons'
import { Alert, Button } from './ui'

const CONTOH = ['beli jajan 5.000 pakai gopay', 'gajian 5jt', 'bensin 50rb kemarin']

// Ketik satu kalimat -> jenis, jumlah, kategori, tanggal terbaca otomatis -> Simpan.
// Hasil bacaan SELALU ditampilkan dulu dan bisa dikoreksi; tidak ada yang tersimpan tanpa klik Simpan.
export default function QuickEntry({ onSaved }) {
  const [text, setText] = useState('')
  const [fix, setFix] = useState({}) // koreksi manual; dikosongkan setiap kalimat berubah
  const [saved, setSaved] = useState(null)
  const { busy, error, setError, run } = useAction()
  const { data: categories } = useLoad(
    async () => unwrap(await supabase.from('categories').select('*').order('name')),
  )

  const read = useMemo(() => (text.trim() ? parseQuick(text, { categories: categories ?? [] }) : null), [text, categories])

  const type = fix.type ?? read?.type
  const amount = fix.amount ?? read?.amount
  // Kalau jenis dikoreksi, kategori hasil tebakan untuk jenis lama tidak ikut terbawa
  const category = fix.category !== undefined
    ? (categories ?? []).find((c) => String(c.id) === fix.category) ?? null
    : (read && read.category?.type === type ? read.category : null)
  const date = fix.date || read?.date
  const options = (categories ?? []).filter((c) => c.type === type)

  const change = (value) => { setText(value); setFix({}); setSaved(null); setError('') }
  const canSave = Boolean(read && amount > 0 && date && !busy)

  const save = (e) => {
    e.preventDefault()
    if (!canSave) return
    const row = {
      title: read.title,
      description: read.description,
      type,
      amount,
      transaction_date: date,
      category_id: category?.id ?? null,
    }
    run(async () => {
      unwrap(await supabase.from('transactions').insert(row))
      setSaved({ ...row, categoryName: category?.name })
      setText('')
      setFix({})
      onSaved?.()
    })
  }

  const income = type === 'pemasukan'

  return (
    <section className="mb-5 rounded-2xl border border-slate-200/80 bg-surface p-4 md:p-5">
      <form onSubmit={save} noValidate>
        <label htmlFor="catat-cepat" className="mb-2 flex items-center gap-2 text-sm font-semibold text-slate-800">
          <Icon name="bolt" className="h-4 w-4 text-brand-600" />
          Catat cepat
        </label>
        <div className="flex gap-2">
          <input
            id="catat-cepat"
            className="input min-w-0 flex-1 rounded-2xl! py-3!"
            placeholder="Ketik saja, mis. beli jajan 5.000 pakai gopay"
            value={text}
            onChange={(e) => change(e.target.value)}
            autoComplete="off"
            enterKeyHint="done"
          />
          <Button type="submit" disabled={!canSave} className="shrink-0">{busy ? 'Menyimpan…' : 'Simpan'}</Button>
        </div>

        {!read && !saved && (
          <p className="mt-2 text-xs text-slate-500">
            Contoh:{' '}
            {CONTOH.map((c, i) => (
              <span key={c}>
                {i > 0 && ', '}
                <button type="button" className="underline decoration-dotted underline-offset-2 hover:text-slate-800" onClick={() => change(c)}>{c}</button>
              </span>
            ))}
          </p>
        )}

        {read && (
          <div className="page-in mt-3 space-y-2.5 rounded-2xl border border-slate-200 bg-slate-50 p-3" data-testid="quick-preview">
            <div className="flex flex-wrap items-center gap-2 text-sm">
              <button
                type="button"
                aria-label={`Jenis: ${income ? 'pemasukan' : 'pengeluaran'}. Klik untuk mengganti`}
                onClick={() => setFix((f) => ({ ...f, type: income ? 'pengeluaran' : 'pemasukan', category: undefined }))}
                className={`rounded-full px-3 py-1 text-xs font-bold ${income ? 'border border-emerald-200 bg-emerald-50 text-emerald-700' : 'border border-rose-200 bg-rose-50 text-rose-700'}`}
              >
                {income ? 'Pemasukan' : 'Pengeluaran'} ⇄
              </button>
              {amount ? (
                <span className="font-bold tabular-nums text-slate-900">{rupiah(amount)}</span>
              ) : read.amountOptions.length > 1 ? (
                <span className="flex flex-wrap items-center gap-1.5">
                  <span className="text-slate-600">Pilih jumlahnya:</span>
                  {read.amountOptions.map((a) => (
                    <button key={a} type="button" className="rounded-full border border-slate-300 bg-surface px-2.5 py-1 text-xs font-semibold tabular-nums hover:border-brand-500" onClick={() => setFix((f) => ({ ...f, amount: a }))}>{rupiah(a)}</button>
                  ))}
                </span>
              ) : (
                <span className="text-amber-700">Belum ada jumlah, tambahkan angkanya.</span>
              )}
            </div>

            <p className="text-sm text-slate-800">
              <strong>{read.title}</strong>
              {read.description && <span className="text-slate-500"> · {read.description}</span>}
            </p>

            <div className="grid grid-cols-2 gap-2">
              <label className="block text-xs text-slate-500">
                Kategori
                <select
                  className="input mt-1 py-2!"
                  value={category ? String(category.id) : ''}
                  onChange={(e) => setFix((f) => ({ ...f, category: e.target.value }))}
                >
                  <option value="">Tanpa kategori</option>
                  {options.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                </select>
              </label>
              <label className="block text-xs text-slate-500">
                Tanggal
                <input
                  type="date"
                  className="input mt-1 py-2!"
                  value={date}
                  onChange={(e) => setFix((f) => ({ ...f, date: e.target.value }))}
                />
              </label>
            </div>
            {read.dateWord && !fix.date && <p className="text-xs text-slate-500">Tanggal dibaca dari “{read.dateWord}”: {tanggal(date)}.</p>}
            {!read.typeWord && !fix.type && <p className="text-xs text-slate-500">Tidak ada kata penanda jenis, jadi dianggap pengeluaran. Klik tombol jenis kalau salah.</p>}
          </div>
        )}
      </form>

      <Alert>{error}</Alert>
      {saved && (
        <div className="mt-3">
          <Alert type="success">
            Tersimpan: <strong>{saved.title}</strong> {rupiah(saved.amount)} sebagai {saved.type}
            {saved.categoryName ? `, kategori ${saved.categoryName}` : ''}.
          </Alert>
        </div>
      )}
    </section>
  )
}
