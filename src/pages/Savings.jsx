import { useState } from 'react'
import { Link } from 'react-router'
import { useAuth } from '../auth'
import { supabase } from '../lib/supabase'
import { unwrap, useAction, useLoad } from '../lib/data'
import { estimateSaving, rupiah, today } from '../lib/format'
import Icon from '../components/Icons'
import { CycleRing, HeroSeal } from '../components/Brand'
import Money from '../components/Money'
import { Alert, Button, Field, Loading, Modal, PageHeader, Progress } from '../components/ui'

const MAX_IMAGE = 2 * 1024 * 1024
const IMAGE_TYPES = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp' }

// Bucket privat, jadi gambar ditampilkan lewat URL sementara (1 jam)
export async function withImageUrls(goals) {
  const paths = goals.map((g) => g.image_path).filter(Boolean)
  if (!paths.length) return goals
  const signed = unwrap(await supabase.storage.from('savings').createSignedUrls(paths, 3600))
  const urls = new Map(signed.map((s) => [s.path, s.signedUrl]))
  return goals.map((g) => ({ ...g, image_url: urls.get(g.image_path) }))
}

function AddForm({ onSaved }) {
  const { user } = useAuth()
  const [form, setForm] = useState({
    name: '', target: '', frequency: 'bulanan', amount_per_period: '', start_date: today(),
  })
  const [file, setFile] = useState(null)
  const { busy, error, run } = useAction()
  const set = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.value }))

  async function submit(e) {
    e.preventDefault()
    const ok = await run(async () => {
      let image_path = null
      if (file) {
        if (!IMAGE_TYPES[file.type]) throw new Error('Gambar harus JPG, PNG, atau WEBP.')
        if (file.size > MAX_IMAGE) throw new Error('Ukuran gambar maksimal 2 MB.')
        image_path = `${user.id}/${Date.now()}.${IMAGE_TYPES[file.type]}`
        unwrap(await supabase.storage.from('savings').upload(image_path, file))
      }
      const { error: insertError } = await supabase.from('savings_goals').insert({
        ...form,
        name: form.name.trim(),
        target: Number(form.target),
        amount_per_period: Number(form.amount_per_period),
        image_path,
      })
      if (insertError) {
        if (image_path) await supabase.storage.from('savings').remove([image_path])
        throw insertError
      }
    })
    if (ok) onSaved()
  }

  return (
    <form onSubmit={submit} className="space-y-3">
      <Alert>{error}</Alert>
      <Field label="Nama tabungan">
        <input className="input" required maxLength={255} value={form.name} onChange={set('name')} />
      </Field>
      <Field label="Target (Rp)">
        <input className="input" type="number" required min="1" step="1" value={form.target} onChange={set('target')} />
      </Field>
      <Field label="Rencana menabung">
        <select className="input" value={form.frequency} onChange={set('frequency')}>
          <option value="harian">Harian</option>
          <option value="mingguan">Mingguan</option>
          <option value="bulanan">Bulanan</option>
        </select>
      </Field>
      <Field label="Nominal per periode (Rp)">
        <input className="input" type="number" required min="1" step="1" value={form.amount_per_period} onChange={set('amount_per_period')} />
      </Field>
      <Field label="Tanggal mulai">
        <input className="input" type="date" required value={form.start_date} onChange={set('start_date')} />
      </Field>
      <Field label="Gambar (opsional, maks 2 MB)">
        <input className="input" type="file" accept={Object.keys(IMAGE_TYPES).join(',')} onChange={(e) => setFile(e.target.files[0] ?? null)} />
      </Field>
      <Button type="submit" className="w-full" disabled={busy}>Simpan</Button>
    </form>
  )
}

export default function Savings() {
  const [adding, setAdding] = useState(false)
  const { data, error, loading, reload } = useLoad(async () =>
    withImageUrls(unwrap(await supabase.from('savings_status').select('*').order('created_at', { ascending: false }))))

  const saved = data?.reduce((s, g) => s + Number(g.saved), 0) ?? 0
  const target = data?.reduce((s, g) => s + Number(g.target), 0) ?? 0
  const reached = data?.filter((g) => g.saved >= g.target).length ?? 0

  return (
    <>
      <PageHeader title="Tabungan">
        <Button onClick={() => setAdding(true)} className="flex items-center gap-1.5"><Icon name="plus" className="h-4 w-4" />Tambah</Button>
      </PageHeader>
      <Alert>{error}</Alert>
      {loading && !data && <Loading />}

      {data?.length > 0 && (
        <div className="page-in relative mb-5 flex items-center gap-5 overflow-hidden rounded-[2rem] bg-hero p-5 text-white md:p-7 aura">
          <div aria-hidden="true" className="glow absolute -top-20 -right-16 h-64 w-64 rounded-full bg-gold/25 blur-3xl" />
          <HeroSeal />
          <CycleRing progress={saved / target} size={104} stroke={10}>
            <span className="text-xl font-extrabold">{Math.min(100, Math.floor((saved / target) * 100))}%</span>
          </CycleRing>
          <div className="relative min-w-0">
            <p className="text-sm text-white/70">Total terkumpul</p>
            <p className="text-3xl font-extrabold"><Money value={saved} /></p>
            <p className="mt-1 text-sm text-white/60">dari {rupiah(target)} · {reached} dari {data.length} tercapai</p>
          </div>
        </div>
      )}

      {data && !data.length && (
        <div className="page-in flex flex-col items-center rounded-[2rem] border-2 border-dashed border-slate-200 bg-surface px-6 py-12 text-center">
          <span className="flex h-16 w-16 items-center justify-center rounded-3xl bg-gold/20 text-amber-600"><Icon name="target" className="h-8 w-8" /></span>
          <p className="mt-4 text-lg font-bold text-ink">Belum ada tabungan.</p>
          <p className="mt-1 max-w-xs text-sm text-slate-500">Buat target pertama, misalnya laptop baru atau dana darurat.</p>
          <Button className="mt-5" onClick={() => setAdding(true)}>Buat tabungan</Button>
        </div>
      )}

      <div className="stagger grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {data?.map((g) => {
          const percent = Math.min(100, Math.floor((g.saved / g.target) * 100))
          const done = g.saved >= g.target
          return (
            <Link key={g.id} to={`/tabungan/${g.id}`} className="tile-link group block overflow-hidden rounded-3xl border border-slate-200/80 bg-surface">
              <div className="relative h-40 overflow-hidden bg-hero">
                {g.image_url
                  ? <img src={g.image_url} alt={g.name} className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105" />
                  : <div aria-hidden="true" className="flex h-full items-center justify-center bg-[radial-gradient(circle_at_30%_20%,var(--color-brand-500),transparent_65%)] text-white/30"><Icon name="target" className="h-14 w-14" /></div>}
                <div aria-hidden="true" className="absolute inset-0 bg-linear-to-t from-hero/85 via-hero/10 to-transparent" />
                <span className={`absolute top-3 right-3 rounded-full px-2.5 py-1 text-xs font-bold backdrop-blur-md ${done ? 'bg-emerald-500 text-white' : 'bg-black/55 text-white'}`}>
                  {done ? 'Tercapai' : `${percent}%`}
                </span>
                <h2 className="absolute right-4 bottom-3 left-4 truncate text-lg font-extrabold text-white">{g.name}</h2>
              </div>
              <div className="p-4">
                <div className="flex items-baseline justify-between gap-2 text-sm">
                  <span className="font-bold text-ink">{rupiah(g.saved)}</span>
                  <span className="text-slate-500">dari {rupiah(g.target)}</span>
                </div>
                <div className="my-3"><Progress value={g.saved} max={g.target} tone={done ? 'bg-emerald-600' : 'bg-brand-600'} /></div>
                <div className="flex items-center justify-between gap-2">
                  <span className="flex min-w-0 items-center gap-1.5 truncate text-xs text-slate-500">
                    <Icon name="clock" className="h-3.5 w-3.5 shrink-0" />
                    {estimateSaving(g).text}
                  </span>
                  <span className="flex shrink-0 items-center gap-1 text-sm font-semibold text-brand-600">
                    Lihat detail
                    <Icon name="chevronRight" className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
                  </span>
                </div>
              </div>
            </Link>
          )
        })}
      </div>

      {adding && (
        <Modal title="Tabungan baru" onClose={() => setAdding(false)}>
          <AddForm onSaved={() => { setAdding(false); reload() }} />
        </Modal>
      )}
    </>
  )
}
