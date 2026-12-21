import { useEffect, useMemo, useRef, useState } from 'react'
import { supabase } from '../lib/supabase'
import { unwrap, useAction, useLoad } from '../lib/data'
import { parseQuick } from '../lib/quick'
import { rupiah, tanggal, today, toDateString } from '../lib/format'
import Icon from './Icons'
import { Button } from './ui'

const CONTOH = ['beli jajan 5.000 pakai gopay', 'gajian 5jt', 'bensin 50rb kemarin']
// Contoh yang berganti di kolom kosong; sengaja berbeda dari tombol contoh di bawahnya
const GHOST = ['makan siang 25rb tunai', 'dapat bonus 2,5 juta tgl 10', 'bayar listrik 150rb pakai dana', 'kopi 18rb 3 hari lalu']

const TYPES = [
  ['pengeluaran', 'Pengeluaran', 'text-rose-600'],
  ['pemasukan', 'Pemasukan', 'text-emerald-600'],
]

const chip = (on) =>
  `shrink-0 cursor-pointer rounded-full border px-3 py-1.5 text-xs font-semibold transition active:scale-95 ${
    on
      ? 'border-brand-500 bg-brand-50 text-brand-700 shadow-[0_0_0_3px_color-mix(in_srgb,var(--color-brand-500)_14%,transparent)]'
      : 'border-slate-200 bg-surface text-slate-600 hover:border-slate-300 hover:text-slate-800'
  }`

// Kalimat asli dengan potongan yang dipahami disorot warna
function Sentence({ text, marks, type }) {
  const out = []
  let at = 0
  marks.forEach((m, i) => {
    if (m.start < at) return
    if (m.start > at) out.push(<span key={`t${i}`}>{text.slice(at, m.start)}</span>)
    const cls = m.kind === 'type' ? (type === 'pemasukan' ? 'qm-in' : 'qm-out') : `qm-${m.kind}`
    out.push(<mark key={`m${i}`} className={`qm ${cls}`}>{text.slice(m.start, m.end)}</mark>)
    at = m.end
  })
  if (at < text.length) out.push(<span key="end">{text.slice(at)}</span>)
  return <p className="text-sm leading-7 text-slate-500" data-testid="quick-sentence">{out}</p>
}

// Ketik satu kalimat -> jenis, jumlah, kategori, tanggal terbaca otomatis -> Simpan.
// Hasil bacaan SELALU ditampilkan dulu dan bisa dikoreksi; tidak ada yang tersimpan tanpa klik Simpan.
export default function QuickEntry({ onSaved }) {
  const [text, setText] = useState('')
  const [fix, setFix] = useState({}) // koreksi manual; dikosongkan setiap kalimat berubah
  const [saved, setSaved] = useState(null)
  const [ghost, setGhost] = useState(0)
  const input = useRef(null)
  const { busy, error, setError, run } = useAction()
  const { data: categories } = useLoad(
    async () => unwrap(await supabase.from('categories').select('*').order('name')),
  )

  // Contoh di kolom kosong berganti pelan supaya kelihatan apa saja yang bisa diketik
  useEffect(() => {
    if (text) return undefined
    const id = setInterval(() => setGhost((g) => (g + 1) % GHOST.length), 3200)
    return () => clearInterval(id)
  }, [text])

  const read = useMemo(() => (text.trim() ? parseQuick(text, { categories: categories ?? [] }) : null), [text, categories])

  const type = fix.type ?? read?.type
  const amount = fix.amount ?? read?.amount
  // Kalau jenis dikoreksi, kategori hasil tebakan untuk jenis lama tidak ikut terbawa
  const category = fix.category !== undefined
    ? (categories ?? []).find((c) => String(c.id) === fix.category) ?? null
    : (read && read.category?.type === type ? read.category : null)
  const date = fix.date || read?.date
  const options = (categories ?? []).filter((c) => c.type === type)
  const todayStr = today()
  const yesterdayStr = toDateString(new Date(new Date().setDate(new Date().getDate() - 1)))

  const change = (value) => { setText(value); setFix({}); setSaved(null); setError('') }
  const canSave = Boolean(read && amount > 0 && date && !busy)
  const income = type === 'pemasukan'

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
      const created = unwrap(await supabase.from('transactions').insert(row).select('id').single())
      setSaved({ ...row, id: created.id, categoryName: category?.name })
      setText('')
      setFix({})
      onSaved?.()
      input.current?.focus()
    })
  }

  const undo = () => run(async () => {
    unwrap(await supabase.from('transactions').delete().eq('id', saved.id))
    setSaved(null)
    onSaved?.()
    input.current?.focus()
  })

  return (
    <section className="quick relative isolate mb-5 rounded-3xl border border-slate-200/80 bg-surface p-4 transition-shadow md:p-5">
      <form onSubmit={save} noValidate>
        <div className="mb-3 flex items-center gap-3">
          <span aria-hidden="true" className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-brand-600 text-white shadow-[0_8px_18px_-8px_var(--color-aura)]">
            <Icon name="bolt" className="h-[18px] w-[18px]" />
          </span>
          <div className="min-w-0 leading-tight">
            <label htmlFor="catat-cepat" className="block font-bold text-ink">Catat cepat</label>
            <p className="truncate text-xs text-slate-500">Ketik seperti chat, sisanya terbaca sendiri.</p>
          </div>
        </div>

        <div className="quick-field relative flex items-center gap-2 rounded-2xl border border-slate-300 bg-paper p-1.5 pl-4 transition-colors">
          <div className="relative min-w-0 flex-1">
            <input
              id="catat-cepat"
              ref={input}
              className="w-full bg-transparent py-2.5 text-[0.95rem] font-medium text-ink outline-none"
              value={text}
              onChange={(e) => change(e.target.value)}
              autoComplete="off"
              autoCapitalize="none"
              enterKeyHint="done"
            />
            {!text && (
              <span key={ghost} aria-hidden="true" className="ghost-in pointer-events-none absolute inset-y-0 left-0 flex items-center truncate text-[0.95rem] text-slate-400">
                {GHOST[ghost]}
              </span>
            )}
          </div>
          <Button type="submit" disabled={!canSave} className="flex shrink-0 items-center gap-1.5 rounded-xl! px-4! py-2.5!">
            {busy ? 'Menyimpan…' : <>Simpan<Icon name="check" className="h-4 w-4" /></>}
          </Button>
        </div>

        {!read && !saved && (
          <div className="no-scrollbar -mx-1 mt-3 flex gap-1.5 overflow-x-auto px-1 pb-0.5 sm:flex-wrap">
            {CONTOH.map((c) => (
              <button key={c} type="button" className={chip(false)} onClick={() => { change(c); input.current?.focus() }}>{c}</button>
            ))}
          </div>
        )}

        {read && (
          <div className="page-in mt-3" data-testid="quick-preview">
            <Sentence text={read.text} marks={read.marks} type={type} />

            <div className="mt-2.5 grid grid-cols-[minmax(0,1fr)] overflow-hidden rounded-2xl border border-slate-200 bg-slate-50 sm:grid-cols-[minmax(0,15rem)_minmax(0,1fr)]">
              {/* Sisi kiri: seperti nota, jumlah paling besar */}
              <div className="p-4">
                <p className="text-xs font-semibold text-slate-500">{income ? 'Uang masuk' : 'Uang keluar'}</p>
                {amount ? (
                  <p className={`font-display mt-1 leading-none tabular-nums ${rupiah(amount).length > 13 ? 'text-[1.1rem]' : rupiah(amount).length > 11 ? 'text-[1.4rem]' : 'text-[1.75rem]'} ${income ? 'text-emerald-600' : 'text-rose-600'}`}>
                    {income ? '+' : '−'}{rupiah(amount)}
                  </p>
                ) : (
                  <p className="font-display mt-1 text-[1.75rem] leading-none text-slate-300">Rp —</p>
                )}
                {!amount && read.amountOptions.length > 1 && (
                  <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
                    <span className="text-xs text-slate-600">Pilih jumlahnya:</span>
                    {read.amountOptions.map((a) => (
                      <button key={a} type="button" className={`${chip(false)} tabular-nums`} onClick={() => setFix((f) => ({ ...f, amount: a }))}>{rupiah(a)}</button>
                    ))}
                  </div>
                )}
                {!amount && read.amountOptions.length <= 1 && (
                  <p className="mt-2.5 text-xs font-medium text-amber-700">Belum ada jumlah, tambahkan angkanya, mis. 5rb.</p>
                )}
                <p className="mt-3 truncate font-semibold text-ink">{read.title}</p>
                {read.description && <p className="mt-0.5 truncate text-xs text-slate-500">{read.description}</p>}
              </div>

              {/* Sisi kanan: koreksi dengan satu klik */}
              <div className="min-w-0 space-y-3 border-t border-dashed border-slate-300 p-4 sm:border-t-0 sm:border-l">
                <div role="radiogroup" aria-label="Jenis" className="relative grid grid-cols-2 rounded-xl bg-slate-200/70 p-1">
                  <span aria-hidden="true" className={`absolute inset-y-1 left-1 w-[calc(50%-0.25rem)] rounded-lg bg-surface shadow-sm transition-transform duration-300 ease-out ${income ? 'translate-x-full' : ''}`} />
                  {TYPES.map(([value, label, tone]) => (
                    <button
                      key={value}
                      type="button"
                      role="radio"
                      aria-checked={type === value}
                      onClick={() => setFix((f) => ({ ...f, type: value, category: undefined }))}
                      className={`relative cursor-pointer rounded-lg py-1.5 text-xs font-bold transition-colors ${type === value ? tone : 'text-slate-500 hover:text-slate-700'}`}
                    >
                      {label}
                    </button>
                  ))}
                </div>

                <div>
                  <p className="mb-1.5 text-xs font-semibold text-slate-500">Kategori</p>
                  <div role="group" aria-label="Kategori" className="no-scrollbar -mx-1 flex gap-1.5 overflow-x-auto px-1 pb-0.5 sm:flex-wrap">
                    {options.map((c) => (
                      <button
                        key={c.id}
                        type="button"
                        aria-pressed={category?.id === c.id}
                        className={chip(category?.id === c.id)}
                        onClick={() => setFix((f) => ({ ...f, category: category?.id === c.id ? '' : String(c.id) }))}
                      >
                        {c.name}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <p className="mb-1.5 text-xs font-semibold text-slate-500">Tanggal</p>
                  <div role="group" aria-label="Tanggal" className="flex flex-wrap items-center gap-1.5">
                    <button type="button" aria-pressed={date === todayStr} className={chip(date === todayStr)} onClick={() => setFix((f) => ({ ...f, date: todayStr }))}>Hari ini</button>
                    <button type="button" aria-pressed={date === yesterdayStr} className={chip(date === yesterdayStr)} onClick={() => setFix((f) => ({ ...f, date: yesterdayStr }))}>Kemarin</button>
                    <label className={`${chip(date !== todayStr && date !== yesterdayStr)} flex items-center gap-1.5`}>
                      <Icon name="calendar" className="h-3.5 w-3.5" />
                      <span className="sr-only">Tanggal lain</span>
                      <input
                        type="date"
                        max={todayStr}
                        value={date}
                        onChange={(e) => e.target.value && setFix((f) => ({ ...f, date: e.target.value }))}
                        className="w-[6.6rem] bg-transparent text-xs font-semibold outline-none"
                      />
                    </label>
                    {read.dateWord && !fix.date && <span className="text-xs text-slate-500">dibaca dari “{read.dateWord}”</span>}
                  </div>
                </div>
              </div>
            </div>
            {!read.typeWord && !fix.type && (
              <p className="mt-2 text-xs text-slate-500">Tidak ada kata penanda jenis, jadi dianggap pengeluaran. Ganti di kotak Jenis kalau salah.</p>
            )}
          </div>
        )}
      </form>

      {error && (
        <p role="alert" className="page-in mt-3 flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-sm text-rose-700">
          <Icon name="alert" className="mt-0.5 h-4 w-4 shrink-0" />{error}
        </p>
      )}

      {saved && (
        <div role="status" className="pop-in mt-3 flex items-center gap-3 rounded-2xl border border-emerald-200 bg-emerald-50 p-3">
          <span aria-hidden="true" className="stamp-in flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-emerald-600 text-white">
            <Icon name="check" className="h-5 w-5" />
          </span>
          <div className="min-w-0 flex-1 text-sm">
            <p className="truncate font-semibold text-emerald-800">Tersimpan: {saved.title}</p>
            <p className="truncate text-xs text-emerald-700">
              {saved.type === 'pemasukan' ? '+' : '−'}{rupiah(saved.amount)} · {saved.type === 'pemasukan' ? 'Pemasukan' : 'Pengeluaran'}
              {saved.categoryName ? ` · ${saved.categoryName}` : ''} · {tanggal(saved.transaction_date)}
            </p>
          </div>
          <button type="button" onClick={undo} disabled={busy} className="flex shrink-0 cursor-pointer items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-bold text-emerald-800 transition hover:bg-emerald-100 disabled:opacity-50">
            <Icon name="undo" className="h-3.5 w-3.5" />Urungkan
          </button>
        </div>
      )}
    </section>
  )
}
