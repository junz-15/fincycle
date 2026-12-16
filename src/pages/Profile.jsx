import { useState } from 'react'
import { useAuth } from '../auth'
import { supabase } from '../lib/supabase'
import { unwrap, useAction } from '../lib/data'
import OpeningBalance from '../components/OpeningBalance'
import { Alert, Avatar, Button, Card, Field, PageHeader } from '../components/ui'

export default function Profile() {
  const { user, profile, refreshProfile } = useAuth()
  const [name, setName] = useState(profile.name)
  const [email, setEmail] = useState(user.email)
  const [password, setPassword] = useState({ current: '', next: '' })
  const [confirmDelete, setConfirmDelete] = useState('')
  const [notice, setNotice] = useState('')
  const info = useAction()
  const pass = useAction()
  const del = useAction()

  // Pastikan yang memakai akun memang pemiliknya
  const checkPassword = async (value) => {
    const { error } = await supabase.auth.signInWithPassword({ email: user.email, password: value })
    if (error) throw new Error('Password saat ini salah.')
  }

  function saveInfo(e) {
    e.preventDefault()
    setNotice('')
    info.run(async () => {
      unwrap(await supabase.from('profiles').update({ name: name.trim() }).eq('id', user.id))
      let message = 'Profil disimpan.'
      if (email !== user.email) {
        unwrap(await supabase.auth.updateUser({ email }))
        message = 'Profil disimpan. Perubahan email mungkin perlu dikonfirmasi lewat email.'
      }
      await refreshProfile()
      setNotice(message)
    })
  }

  function savePassword(e) {
    e.preventDefault()
    setNotice('')
    pass.run(async () => {
      await checkPassword(password.current)
      unwrap(await supabase.auth.updateUser({ password: password.next }))
      setPassword({ current: '', next: '' })
      setNotice('Password diganti.')
    })
  }

  function deleteAccount(e) {
    e.preventDefault()
    if (!window.confirm('Akun dan semua datanya akan dihapus permanen. Lanjutkan?')) return
    del.run(async () => {
      await checkPassword(confirmDelete)
      // Gambar di Storage harus dihapus dulu, baru akunnya
      const files = unwrap(await supabase.storage.from('savings').list(user.id, { limit: 1000 }))
      if (files.length) {
        unwrap(await supabase.storage.from('savings').remove(files.map((f) => `${user.id}/${f.name}`)))
      }
      unwrap(await supabase.rpc('delete_my_account'))
      await supabase.auth.signOut({ scope: 'local' })
    })
  }

  return (
    <>
      <PageHeader title="Profil" />
      <div className="mb-4 flex items-center gap-4 rounded-3xl bg-ink p-5 text-white">
        <Avatar name={profile.name || user.email} className="h-14 w-14 bg-gold! text-lg text-ink!" />
        <div className="min-w-0">
          <p className="truncate text-xl font-extrabold">{profile.name || '(tanpa nama)'}</p>
          <p className="truncate text-sm text-white/70">{user.email}</p>
        </div>
        <span className="ml-auto rounded-full bg-white/10 px-3 py-1 text-xs font-semibold">{profile.is_admin ? 'Admin' : 'Pengguna'}</span>
      </div>
      <Alert type="success">{notice}</Alert>
      <div className="grid gap-4 lg:grid-cols-2">
        <Card title="Informasi akun">
          <form onSubmit={saveInfo} className="space-y-3">
            <Alert>{info.error}</Alert>
            <Field label="Nama"><input className="input" required value={name} onChange={(e) => setName(e.target.value)} /></Field>
            <Field label="Email"><input className="input" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} /></Field>
            <Button type="submit" disabled={info.busy}>Simpan</Button>
          </form>
        </Card>
        <Card title="Ganti password">
          <form onSubmit={savePassword} className="space-y-3">
            <Alert>{pass.error}</Alert>
            <Field label="Password saat ini"><input className="input" type="password" required value={password.current} onChange={(e) => setPassword((p) => ({ ...p, current: e.target.value }))} /></Field>
            <Field label="Password baru"><input className="input" type="password" required minLength={8} value={password.next} onChange={(e) => setPassword((p) => ({ ...p, next: e.target.value }))} /></Field>
            <Button type="submit" disabled={pass.busy}>Ganti</Button>
          </form>
        </Card>
        {!profile.is_admin && <OpeningBalance />}
        {/* Admin tidak bisa menghapus dirinya supaya web tidak kehilangan pengelola */}
        {!profile.is_admin && <Card title="Hapus akun" className="border-rose-200 lg:col-span-2">
          <p className="mb-3 text-sm text-slate-500">Semua transaksi, cicilan, tabungan, dan gambar ikut terhapus permanen.</p>
          <form onSubmit={deleteAccount} className="max-w-sm space-y-3">
            <Alert>{del.error}</Alert>
            <Field label="Masukkan password untuk konfirmasi"><input className="input" type="password" required value={confirmDelete} onChange={(e) => setConfirmDelete(e.target.value)} /></Field>
            <Button type="submit" variant="danger" disabled={del.busy}>Hapus akun saya</Button>
          </form>
        </Card>}
      </div>
    </>
  )
}
