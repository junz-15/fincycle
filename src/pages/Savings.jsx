import { useState } from 'react'
import { Link } from 'react-router'
import { useAuth } from '../auth'
import { supabase } from '../lib/supabase'
import { unwrap, useAction, useLoad } from '../lib/data'
import { estimateSaving, rupiah, today } from '../lib/format'
import { Alert, Button, Card, Empty, Field, Loading, Modal, PageHeader, Progress } from '../components/ui'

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
        <Button onClick={() => setAdding(true)}>+ Tambah</Button>
      </PageHeader>
      <Alert>{error}</Alert>
      {loading && !data && <Loading />}
      {data && !data.length && <Card><Empty>Belum ada tabungan.</Empty></Card>}

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {data?.map((g) => (
          <Card key={g.id}>
            {g.image_url && <img src={g.image_url} alt={g.name} className="mb-3 h-36 w-full rounded-lg object-cover" />}
            <h2 className="font-semibold">{g.name}</h2>
            <p className="text-sm text-slate-500">{rupiah(g.saved)} dari {rupiah(g.target)}</p>
            <div className="my-2"><Progress value={g.saved} max={g.target} /></div>
            <p className="text-xs text-slate-500">{estimateSaving(g).text}</p>
            <Link to={`/tabungan/${g.id}`} className="mt-3 inline-block text-sm font-medium text-indigo-600">Lihat detail →</Link>
          </Card>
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
