import { useState } from 'react'
import { supabase } from '../lib/supabase'
import { unwrap, useAction, useLoad } from '../lib/data'
import { tanggal, toDateString } from '../lib/format'
import Icon from '../components/Icons'
import { exportUsersExcel, exportUsersPdf } from '../lib/export'
import { Alert, Avatar, Button, Card, Empty, Field, Loading, PageHeader, StatusChip } from '../components/ui'

export default function AdminUsers() {
  const action = useAction()
  const [search, setSearch] = useState('')
  const [status, setStatus] = useState('')
  const { data: users, error, loading, reload } = useLoad(async () =>
    unwrap(await supabase.rpc('admin_list_users')))

  async function toggle(u) {
    const ok = await action.run(async () =>
      unwrap(await supabase.rpc('admin_set_active', { p_user: u.id, p_active: !u.is_active })))
    if (ok) reload()
  }

  async function remove(u) {
    if (!window.confirm(`Hapus permanen ${u.email} beserta semua datanya?`)) return
    const ok = await action.run(async () => {
      const files = unwrap(await supabase.storage.from('savings').list(u.id, { limit: 1000 }))
      if (files.length) {
        unwrap(await supabase.storage.from('savings').remove(files.map((f) => `${u.id}/${f.name}`)))
      }
      unwrap(await supabase.rpc('admin_delete_user', { p_user: u.id }))
    })
    if (ok) reload()
  }

  if (error) return <Alert>{error}</Alert>
  if (loading && !users) return <Loading />

  const q = search.trim().toLowerCase()
  const shown = users.filter((u) =>
    (!q || `${u.name} ${u.email}`.toLowerCase().includes(q)) &&
    (!status || u.is_active === (status === 'aktif')))

  return (
    <>
      <PageHeader title="Kelola User">
        <Button variant="secondary" disabled={!shown.length || action.busy} onClick={() => action.run(() => exportUsersPdf(shown))} className="flex items-center gap-1.5"><Icon name="download" className="h-4 w-4" />Unduh PDF</Button>
        <Button variant="secondary" disabled={!shown.length || action.busy} onClick={() => action.run(() => exportUsersExcel(shown))} className="flex items-center gap-1.5"><Icon name="download" className="h-4 w-4" />Unduh Excel</Button>
      </PageHeader>
      <Alert>{action.error}</Alert>

      <Card>
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Cari nama atau email"><input className="input" type="search" value={search} onChange={(e) => setSearch(e.target.value)} /></Field>
          <Field label="Status">
            <select className="input" value={status} onChange={(e) => setStatus(e.target.value)}>
              <option value="">Semua</option>
              <option value="aktif">Aktif</option>
              <option value="nonaktif">Nonaktif</option>
            </select>
          </Field>
        </div>
      </Card>

      <Card className="mt-4">
        {!shown.length && <Empty>{users.length ? 'Tidak ada user yang cocok.' : 'Belum ada user biasa.'}</Empty>}
        <ul className="divide-y divide-slate-100">
          {shown.map((u) => (
            <li key={u.id} className="flex flex-wrap items-center gap-3 py-3 text-sm">
              <Avatar name={u.name || u.email} />
              <div className="min-w-0 flex-1">
                <p className="font-semibold text-ink">{u.name || '(tanpa nama)'}</p>
                <p className="truncate text-slate-500">{u.email} · daftar {tanggal(toDateString(new Date(u.created_at)))}</p>
              </div>
              <StatusChip tone={u.is_active ? 'good' : 'idle'}>{u.is_active ? 'Aktif' : 'Nonaktif'}</StatusChip>
              <Button variant="secondary" disabled={action.busy} onClick={() => toggle(u)}>
                {u.is_active ? 'Nonaktifkan' : 'Aktifkan'}
              </Button>
              <Button variant="danger" disabled={action.busy || u.is_active} title={u.is_active ? 'Nonaktifkan dulu' : ''} onClick={() => remove(u)}>
                Hapus
              </Button>
            </li>
          ))}
        </ul>
      </Card>
    </>
  )
}
