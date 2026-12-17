import { useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router'
import { supabase } from '../lib/supabase'
import { unwrap, useAction, useLoad } from '../lib/data'
import { estimateSaving, parseDate, rupiah, tanggal, toDateString } from '../lib/format'
import { CycleRing } from '../components/Brand'
import Icon from '../components/Icons'
import Money from '../components/Money'
import { Alert, Button, Empty, Field, Loading, Modal, Progress } from '../components/ui'
import { withImageUrls } from './Savings'

const QUICK = [50000, 100000, 250000, 500000]
const ringkas = (n) => (n >= 1000000 ? `${n / 1000000} jt` : `${n / 1000} rb`)

// Popup catat tabungan
function EntryForm({ goal, onSaved }) {
  const [form, setForm] = useState({ type: 'tambah', amount: '', note: '' })
  const { busy, error, run } = useAction()
  const left = Math.max(0, goal.target - goal.saved)
  const set = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.value }))

  async function submit(e) {
    e.preventDefault()
    const ok = await run(async () =>
      unwrap(await supabase.from('saving_entries').insert({
        goal_id: goal.id,
        type: form.type,
        amount: Number(form.amount),
        note: form.note.trim() || null,
      })))
    if (ok) onSaved(form.type)
  }

  return (
    <form onSubmit={submit} className="space-y-4">
      <Alert>{error}</Alert>
      <div role="radiogroup" aria-label="Jenis" className="grid grid-cols-2 gap-1 rounded-2xl bg-slate-100 p-1">
        {[['tambah', 'Menabung', 'in'], ['kurang', 'Tarik', 'out']].map(([value, label, icon]) => (
          <label key={value} className={`flex cursor-pointer items-center justify-center gap-1.5 rounded-xl py-2.5 text-sm font-semibold transition ${form.type === value ? `bg-surface shadow-sm ${value === 'tambah' ? 'text-emerald-700' : 'text-rose-700'}` : 'text-slate-500'}`}>
            <input type="radio" name="jenis" value={value} checked={form.type === value} onChange={set('type')} className="sr-only" />
            <Icon name={icon} className="h-4 w-4" />
            {label}
          </label>
        ))}
      </div>
      <Field label="Nominal (Rp)">
        <div className="relative">
          <span className="pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 text-lg font-bold text-slate-400">Rp</span>
          <input className="input py-3! pl-11! text-xl! font-extrabold text-ink" type="number" inputMode="numeric" required min="1" step="1" placeholder="0" autoFocus value={form.amount} onChange={set('amount')} />
        </div>
      </Field>
      <div className="flex flex-wrap gap-2">
        {QUICK.map((n) => (
          <button key={n} type="button" onClick={() => setForm((f) => ({ ...f, amount: String(n) }))} className="cursor-pointer rounded-full bg-slate-100 px-3 py-1.5 text-xs font-semibold text-slate-600 transition hover:bg-brand-50 hover:text-brand-700 active:scale-95">
            {ringkas(n)}
          </button>
        ))}
        {form.type === 'tambah' && left > 0 && (
          <button type="button" onClick={() => setForm((f) => ({ ...f, amount: String(left) }))} className="cursor-pointer rounded-full bg-gold/25 px-3 py-1.5 text-xs font-semibold text-amber-800 transition hover:bg-gold/40 active:scale-95">
            Lunasi {rupiah(left)}
          </button>
        )}
      </div>
      <Field label="Keterangan (opsional)">
        <input className="input" placeholder="mis. sisa uang jajan" value={form.note} onChange={set('note')} />
      </Field>
      <Button type="submit" className="w-full py-3!" disabled={busy}>{busy ? 'Menyimpan...' : 'Simpan'}</Button>
    </form>
  )
}

export default function SavingDetail() {
  const { id } = useParams()
  const navigate = useNavigate()
  const [adding, setAdding] = useState(false)
  const [notice, setNotice] = useState('')
  const action = useAction()

  const { data, error, loading, reload } = useLoad(async () => {
    const [goal, entries] = await Promise.all([
      supabase.from('savings_status').select('*').eq('id', id).maybeSingle().then(unwrap),
      supabase.from('saving_entries').select('*').eq('goal_id', id).order('id', { ascending: false }).then(unwrap),
    ])
    return { goal: goal && (await withImageUrls([goal]))[0], entries }
  }, [id])

  if (error) return <Alert>{error}</Alert>
  if (loading && !data) return <Loading />
  if (!data.goal) return <Alert>Tabungan tidak ditemukan.</Alert>

  const { goal, entries } = data
  const percent = Math.min(100, Math.floor((goal.saved / goal.target) * 100))
  const done = goal.saved >= goal.target
  const totalIn = entries.filter((e) => e.type === 'tambah').reduce((s, e) => s + Number(e.amount), 0)
  const totalOut = entries.filter((e) => e.type !== 'tambah').reduce((s, e) => s + Number(e.amount), 0)

  // Riwayat dikelompokkan per tanggal
  const days = []
  for (const e of entries) {
    const date = toDateString(new Date(e.created_at))
    if (days.at(-1)?.date === date) days.at(-1).rows.push(e)
    else days.push({ date, rows: [e] })
  }

  async function remove() {
    if (!window.confirm(`Hapus tabungan "${goal.name}"? Uang yang terkumpul kembali ke saldo.`)) return
    const ok = await action.run(async () => {
      unwrap(await supabase.from('savings_goals').delete().eq('id', goal.id))
      if (goal.image_path) await supabase.storage.from('savings').remove([goal.image_path])
    })
    if (ok) navigate('/tabungan')
  }

  return (
    <>
      <Alert>{action.error}</Alert>
      <Alert type="success">{notice}</Alert>

      {/* Sampul */}
      <div className="page-in relative h-56 overflow-hidden rounded-[2rem] bg-hero md:h-64 aura">
        {goal.image_url
          ? <img src={goal.image_url} alt={goal.name} className="absolute inset-0 h-full w-full object-cover" />
          : <div aria-hidden="true" className="glow absolute -top-20 -right-10 h-72 w-72 rounded-full bg-brand-500/50 blur-3xl" />}
        <div aria-hidden="true" className="absolute inset-0 bg-linear-to-t from-hero via-hero/40 to-hero/10" />
        <div className="absolute inset-x-0 top-0 flex justify-between p-4">
          <Link to="/tabungan" aria-label="Kembali" className="flex h-10 w-10 items-center justify-center rounded-xl bg-white/15 text-white backdrop-blur-md transition hover:bg-white/25">
            <Icon name="chevronLeft" />
          </Link>
          <button type="button" onClick={remove} disabled={action.busy} aria-label="Hapus tabungan" className="flex h-10 w-10 cursor-pointer items-center justify-center rounded-xl bg-white/15 text-white backdrop-blur-md transition hover:bg-rose-600">
            <Icon name="trash" className="h-5 w-5" />
          </button>
        </div>
        <div className="absolute inset-x-0 bottom-0 p-5 text-white md:p-6">
          <p className="text-sm text-white/70">Tabungan</p>
          <h1 className="text-3xl font-extrabold md:text-4xl">{goal.name}</h1>
        </div>
      </div>

      <div className="stagger mt-4 grid gap-4 lg:grid-cols-[1fr_1.2fr]">
        {/* Progres */}
        <div className="space-y-4">
          <div className="rounded-3xl border border-slate-200/80 bg-surface p-5">
            <div className="flex items-center gap-5">
              <CycleRing progress={goal.saved / goal.target} size={112} stroke={11} track="rgb(21 19 43 / 0.08)" color={done ? 'var(--color-emerald-600)' : 'var(--color-brand-600)'}>
                <span className="text-2xl font-extrabold text-ink">{percent}%</span>
              </CycleRing>
              <div className="min-w-0">
                <p className="text-sm text-slate-500">Terkumpul</p>
                <p className="text-2xl font-extrabold text-ink"><Money value={goal.saved} /></p>
                <p className="text-sm text-slate-500">dari {rupiah(goal.target)}</p>
              </div>
            </div>
            <div className="mt-4"><Progress value={goal.saved} max={goal.target} tone={done ? 'bg-emerald-600' : 'bg-brand-600'} /></div>
            <p className="mt-2 text-sm font-semibold text-ink">
              {done ? 'Target tercapai' : `Kurang ${rupiah(goal.target - goal.saved)}`}
            </p>
          </div>
          <dl className="grid grid-cols-2 gap-3 text-sm">
            {[
              ['Rencana', `${rupiah(goal.amount_per_period)} / ${goal.frequency}`, 'repeat'],
              ['Perkiraan', estimateSaving(goal).text, 'clock'],
              ['Total masuk', rupiah(totalIn), 'in'],
              ['Total ditarik', rupiah(totalOut), 'out'],
            ].map(([k, v, icon]) => (
              <div key={k} className="rounded-2xl border border-slate-200/80 bg-surface p-3.5">
                <dt className="flex items-center gap-1.5 text-slate-500"><Icon name={icon} className="h-4 w-4" />{k}</dt>
                <dd className="mt-1 font-bold text-ink">{v}</dd>
              </div>
            ))}
          </dl>
        </div>

        {/* Riwayat */}
        <section className="rounded-3xl border border-slate-200/80 bg-surface p-5">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="font-bold text-ink">Riwayat</h2>
            <span className="text-sm text-slate-500">{entries.length} catatan · mulai {tanggal(goal.start_date)}</span>
          </div>
          {!entries.length && <Empty>Belum ada riwayat. Tekan tombol + untuk mulai menabung.</Empty>}
          <div className="space-y-5">
            {days.map((d) => (
              <div key={d.date}>
                <p className="mb-2 text-xs font-semibold text-slate-500 first-letter:uppercase">
                  {parseDate(d.date).toLocaleDateString('id-ID', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}
                </p>
                <ol className="relative space-y-3 border-l-2 border-slate-100 pl-5">
                  {d.rows.map((e) => {
                    const plus = e.type === 'tambah'
                    return (
                      <li key={e.id} className="relative">
                        <span aria-hidden="true" className={`absolute top-3 -left-[27px] h-3 w-3 rounded-full ring-4 ring-surface ${plus ? 'bg-emerald-500' : 'bg-rose-500'}`} />
                        <div className="flex items-center gap-3 rounded-2xl bg-slate-50 px-3.5 py-3">
                          <div className="min-w-0 flex-1">
                            <p className="truncate font-semibold text-ink">{e.note || (plus ? 'Menabung' : 'Penarikan')}</p>
                            <p className="text-xs text-slate-500">
                              {new Date(e.created_at).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' })}
                            </p>
                          </div>
                          <p className={`font-bold ${plus ? 'text-emerald-600' : 'text-rose-600'}`}>
                            {plus ? '+' : '-'}{rupiah(e.amount)}
                          </p>
                        </div>
                      </li>
                    )
                  })}
                </ol>
              </div>
            ))}
          </div>
        </section>
      </div>

      {/* Tombol bulat untuk mencatat tabungan */}
      <button
        type="button"
        onClick={() => { setNotice(''); setAdding(true) }}
        aria-label="Catat tabungan"
        className="bubble-in group fixed right-5 bottom-28 z-30 flex h-16 cursor-pointer items-center gap-2 rounded-full bg-brand-600 px-5 text-white shadow-xl shadow-brand-600/40 transition hover:bg-brand-700 active:scale-95 md:right-10 md:bottom-10"
      >
        <span aria-hidden="true" className="ping-soft absolute inset-0 rounded-full bg-brand-500" />
        <Icon name="plus" className="relative h-7 w-7 transition-transform duration-300 group-hover:rotate-90" />
        <span className="relative hidden pr-1 font-bold md:inline">Catat tabungan</span>
      </button>

      {adding && (
        <Modal title="Catat tabungan" onClose={() => setAdding(false)}>
          <EntryForm
            goal={goal}
            onSaved={(type) => {
              setAdding(false)
              setNotice(type === 'tambah' ? 'Tabungan dicatat.' : 'Penarikan dicatat.')
              reload()
            }}
          />
        </Modal>
      )}
    </>
  )
}
