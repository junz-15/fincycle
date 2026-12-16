import { useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router'
import { supabase } from '../lib/supabase'
import { unwrap, useAction, useLoad } from '../lib/data'
import { estimateSaving, rupiah, tanggal, toDateString } from '../lib/format'
import { CycleRing } from '../components/Brand'
import Money from '../components/Money'
import { Alert, Button, Card, Empty, Field, Loading, PageHeader, TypeIcon } from '../components/ui'
import { withImageUrls } from './Savings'

export default function SavingDetail() {
  const { id } = useParams()
  const navigate = useNavigate()
  const [form, setForm] = useState({ type: 'tambah', amount: '', note: '' })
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
  const set = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.value }))

  async function submit(e) {
    e.preventDefault()
    const ok = await action.run(async () =>
      unwrap(await supabase.from('saving_entries').insert({
        goal_id: goal.id,
        type: form.type,
        amount: Number(form.amount),
        note: form.note.trim() || null,
      })))
    if (ok) {
      setForm({ type: 'tambah', amount: '', note: '' })
      reload()
    }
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
      <PageHeader title={goal.name}>
        <Link to="/tabungan" className="text-sm text-brand-600">← Kembali</Link>
        <Button variant="danger" onClick={remove} disabled={action.busy}>Hapus</Button>
      </PageHeader>
      <Alert>{action.error}</Alert>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          {goal.image_url && <img src={goal.image_url} alt={goal.name} className="mb-4 h-44 w-full rounded-xl object-cover" />}
          <div className="flex items-center gap-5">
            <CycleRing progress={goal.saved / goal.target} size={116} stroke={11} track="#e8edf3" color="var(--color-brand-600)">
              <span className="text-2xl font-extrabold text-ink">{Math.min(100, Math.floor((goal.saved / goal.target) * 100))}%</span>
            </CycleRing>
            <div>
              <p className="text-sm text-slate-500">Terkumpul</p>
              <p className="text-2xl font-extrabold text-ink"><Money value={goal.saved} /></p>
              <p className="text-sm text-slate-500">dari target {rupiah(goal.target)}</p>
            </div>
          </div>
          <dl className="mt-5 grid grid-cols-2 gap-3 text-sm">
            <div className="rounded-xl bg-slate-50 p-3"><dt className="text-slate-500">Kekurangan</dt><dd className="font-bold text-ink">{rupiah(Math.max(0, goal.target - goal.saved))}</dd></div>
            <div className="rounded-xl bg-slate-50 p-3"><dt className="text-slate-500">Rencana</dt><dd className="font-bold text-ink">{rupiah(goal.amount_per_period)} / {goal.frequency}</dd></div>
            <div className="rounded-xl bg-slate-50 p-3"><dt className="text-slate-500">Perkiraan</dt><dd className="font-bold text-ink">{estimateSaving(goal).text}</dd></div>
            <div className="rounded-xl bg-slate-50 p-3"><dt className="text-slate-500">Mulai</dt><dd className="font-bold text-ink">{tanggal(goal.start_date)}</dd></div>
          </dl>
        </Card>

        <Card title="Catat tabungan">
          <form onSubmit={submit} className="space-y-3">
            <Field label="Jenis">
              <select className="input" value={form.type} onChange={set('type')}>
                <option value="tambah">Tambah</option>
                <option value="kurang">Kurangi</option>
              </select>
            </Field>
            <Field label="Nominal (Rp)">
              <input className="input" type="number" required min="1" step="1" value={form.amount} onChange={set('amount')} />
            </Field>
            <Field label="Keterangan (opsional)">
              <input className="input" value={form.note} onChange={set('note')} />
            </Field>
            <Button type="submit" className="w-full" disabled={action.busy}>Simpan</Button>
          </form>
        </Card>

        <Card title="Riwayat" className="lg:col-span-2">
          {!entries.length && <Empty>Belum ada riwayat.</Empty>}
          <ul className="divide-y divide-slate-100">
            {entries.map((e) => (
              <li key={e.id} className="flex items-center gap-3 py-2.5 text-sm">
                <TypeIcon type={e.type === 'tambah' ? 'pemasukan' : 'pengeluaran'} />
                <div className="min-w-0 flex-1">
                  <p className="font-semibold text-ink">{e.note || (e.type === 'tambah' ? 'Menabung' : 'Penarikan')}</p>
                  <p className="text-xs text-slate-500">{tanggal(toDateString(new Date(e.created_at)))}</p>
                </div>
                <p className={`font-bold ${e.type === 'tambah' ? 'text-emerald-600' : 'text-rose-600'}`}>
                  {e.type === 'tambah' ? '+' : '-'}{rupiah(e.amount)}
                </p>
              </li>
            ))}
          </ul>
        </Card>
      </div>
    </>
  )
}
