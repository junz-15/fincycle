import { useState } from 'react'
import { Link } from 'react-router'
import { useAuth } from '../auth'
import { supabase } from '../lib/supabase'
import { unwrap, useAction, useLoad } from '../lib/data'
import { estimateSaving, rupiah, today } from '../lib/format'
import Icon from '../components/Icons'
import { Alert, Button, Card, Empty, Field, Loading, Modal, PageHeader, Progress, StatusChip } from '../components/ui'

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

  return (
    <>
      <PageHeader title="Tabungan">
        <Button onClick={() => setAdding(true)} className="flex items-center gap-1.5"><Icon name="plus" className="h-4 w-4" />Tambah</Button>
      </PageHeader>
      <Alert>{error}</Alert>
      {loading && !data && <Loading />}
      {data && !data.length && <Card><Empty>Belum ada tabungan.</Empty></Card>}

      <div className="stagger grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {data?.map((g) => (
          <Link key={g.id} to={`/tabungan/${g.id}`} className="tile-link group block overflow-hidden rounded-2xl border border-slate-200/80 bg-white">
            {g.image_url
              ? <img src={g.image_url} alt={g.name} className="h-36 w-full object-cover" />
              : <div className="flex h-36 items-center justify-center bg-brand-50 text-brand-300"><Icon name="target" className="h-12 w-12" /></div>}
            <div className="p-4">
              <div className="flex items-start justify-between gap-2">
                <h2 className="font-bold text-ink">{g.name}</h2>
                <span className="text-lg font-extrabold text-brand-600">{Math.min(100, Math.floor((g.saved / g.target) * 100))}%</span>
              </div>
              <p className="text-sm text-slate-500">{rupiah(g.saved)} dari {rupiah(g.target)}</p>
              <div className="my-3"><Progress value={g.saved} max={g.target} tone={g.saved >= g.target ? 'bg-emerald-600' : 'bg-brand-600'} /></div>
              <div className="flex items-center justify-between gap-2">
                {estimateSaving(g).done
                  ? <StatusChip tone="good">Target tercapai</StatusChip>
                  : <span className="text-xs text-slate-500">{estimateSaving(g).text}</span>}
                <span className="text-sm font-semibold text-brand-600 group-hover:underline">Lihat detail</span>
              </div>
            </div>
          </Link>
        ))}
      </div>

      {adding && (
        <Modal title="Tabungan baru" onClose={() => setAdding(false)}>
          <AddForm onSaved={() => { setAdding(false); reload() }} />
        </Modal>
      )}
    </>
  )
}
