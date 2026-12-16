import { useRef, useState } from 'react'
import { useAuth } from '../auth'
import { supabase } from '../lib/supabase'
import { removeAvatar, uploadAvatar } from '../lib/avatar'
import { unwrap, useAction, useLoad } from '../lib/data'
import { tanggal, toDateString } from '../lib/format'
import Icon from '../components/Icons'
import OpeningBalance from '../components/OpeningBalance'
import { Alert, Avatar, Button, Card, Field, PageHeader } from '../components/ui'

export default function Profile() {
  const { user, profile, refreshProfile, avatarUrl, refreshAvatar } = useAuth()
  const [name, setName] = useState(profile.name)
  const [email, setEmail] = useState(user.email)
  const [password, setPassword] = useState({ current: '', next: '' })
  const [confirmDelete, setConfirmDelete] = useState('')
  const [notice, setNotice] = useState('')
  const info = useAction()
  const pass = useAction()
  const del = useAction()
  const photo = useAction()
  const fileInput = useRef(null)

  const { data: counts } = useLoad(async () => {
    if (profile.is_admin) return null
    const [tx, goals] = await Promise.all([
      supabase.from('transactions').select('id', { count: 'exact' }).range(0, 0),
      supabase.from('savings_goals').select('id', { count: 'exact' }).range(0, 0),
    ])
    return { tx: tx.count ?? 0, goals: goals.count ?? 0 }
  })

  function changePhoto(e) {
    const file = e.target.files[0]
    e.target.value = ''
    if (!file) return
    setNotice('')
    photo.run(async () => {
      await uploadAvatar(user.id, file)
      await refreshAvatar()
      setNotice('Foto profil diganti.')
    })
  }

  function deletePhoto() {
    if (!window.confirm('Hapus foto profil?')) return
    setNotice('')
    photo.run(async () => {
      await removeAvatar(user.id)
      await refreshAvatar()
      setNotice('Foto profil dihapus.')
    })
  }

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

  const joined = tanggal(toDateString(new Date(profile.created_at)))

  return (
    <>
      <PageHeader title="Profil" />
      <Alert type="success">{notice}</Alert>
      <Alert>{photo.error}</Alert>

      <div className="stagger grid gap-3 md:gap-4 lg:grid-cols-3">
        {/* Kartu identitas */}
        <div className="relative overflow-hidden rounded-3xl bg-ink p-5 text-white md:p-7 lg:col-span-3">
          <div aria-hidden="true" className="glow pointer-events-none absolute -top-24 -right-16 h-72 w-72 rounded-full bg-brand-500/40 blur-3xl" />
          <div className="relative flex flex-col items-center gap-5 text-center sm:flex-row sm:text-left">
            <div className="relative">
              <Avatar
                name={profile.name || user.email}
                src={avatarUrl}
                className={`h-28 w-28 bg-gold! text-3xl text-ink! ring-4 ring-white/15 transition-opacity ${photo.busy ? 'opacity-50' : ''}`}
              />
              <button
                type="button"
                onClick={() => fileInput.current.click()}
                disabled={photo.busy}
                aria-label="Ganti foto profil"
                className="absolute -right-1 -bottom-1 flex h-10 w-10 cursor-pointer items-center justify-center rounded-full bg-gold text-ink shadow-lg ring-4 ring-ink transition hover:scale-105 active:scale-95 disabled:cursor-wait"
              >
                <Icon name={photo.busy ? 'clock' : 'camera'} className="h-5 w-5" />
              </button>
              <input ref={fileInput} type="file" accept="image/*" className="hidden" onChange={changePhoto} aria-label="Pilih foto profil" />
            </div>
            <div className="min-w-0 flex-1">
              <span className="inline-block rounded-full bg-white/10 px-3 py-1 text-xs font-semibold">{profile.is_admin ? 'Admin' : 'Pengguna'}</span>
              <p className="mt-2 truncate text-2xl font-extrabold md:text-3xl">{profile.name || 'Tanpa nama'}</p>
              <p className="truncate text-white/70">{user.email}</p>
              <p className="mt-1 text-sm text-white/60">Bergabung sejak {joined}</p>
              {avatarUrl && (
                <button type="button" onClick={deletePhoto} disabled={photo.busy} className="mt-2 cursor-pointer text-sm text-white/70 underline hover:text-white">
                  Hapus foto
                </button>
              )}
            </div>
            {counts && (
              <dl className="grid w-full grid-cols-2 gap-3 sm:w-auto">
                <div className="rounded-2xl bg-white/[0.07] px-5 py-3">
                  <dt className="text-xs text-white/60">Transaksi</dt>
                  <dd className="text-2xl font-extrabold">{counts.tx}</dd>
                </div>
                <div className="rounded-2xl bg-white/[0.07] px-5 py-3">
                  <dt className="text-xs text-white/60">Tabungan</dt>
                  <dd className="text-2xl font-extrabold">{counts.goals}</dd>
                </div>
              </dl>
            )}
          </div>
        </div>

        <Card title="Informasi akun" className={profile.is_admin ? 'lg:col-span-3' : 'lg:col-span-2'}>
          <form onSubmit={saveInfo} className="space-y-3">
            <Alert>{info.error}</Alert>
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label="Nama"><input className="input" required value={name} onChange={(e) => setName(e.target.value)} /></Field>
              <Field label="Email"><input className="input" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} /></Field>
            </div>
            <Button type="submit" disabled={info.busy}>Simpan</Button>
          </form>
        </Card>

        {!profile.is_admin && <OpeningBalance />}

        <Card title="Ganti password" className={profile.is_admin ? 'lg:col-span-3' : 'lg:col-span-2'}>
          <form onSubmit={savePassword} className="space-y-3">
            <Alert>{pass.error}</Alert>
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label="Password saat ini"><input className="input" type="password" required autoComplete="current-password" value={password.current} onChange={(e) => setPassword((p) => ({ ...p, current: e.target.value }))} /></Field>
              <Field label="Password baru"><input className="input" type="password" required minLength={8} autoComplete="new-password" value={password.next} onChange={(e) => setPassword((p) => ({ ...p, next: e.target.value }))} /></Field>
            </div>
            <Button type="submit" disabled={pass.busy}>Ganti</Button>
          </form>
        </Card>

        {/* Admin tidak bisa menghapus dirinya supaya web tidak kehilangan pengelola */}
        {!profile.is_admin && (
          <Card title="Hapus akun" className="border-rose-200 bg-rose-50/40">
            <p className="mb-3 text-sm text-slate-600">Semua transaksi, cicilan, tabungan, dan foto ikut terhapus permanen.</p>
            <form onSubmit={deleteAccount} className="space-y-3">
              <Alert>{del.error}</Alert>
              <Field label="Masukkan password untuk konfirmasi"><input className="input" type="password" required value={confirmDelete} onChange={(e) => setConfirmDelete(e.target.value)} /></Field>
              <Button type="submit" variant="danger" disabled={del.busy}>Hapus akun saya</Button>
            </form>
          </Card>
        )}
      </div>
    </>
  )
}
