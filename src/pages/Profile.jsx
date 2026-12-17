import { useEffect, useRef, useState } from 'react'
import { useAuth } from '../auth'
import { supabase } from '../lib/supabase'
import { removeAvatar, uploadAvatar } from '../lib/avatar'
import { unwrap, useAction, useLoad } from '../lib/data'
import { rupiah, tanggal, toDateString } from '../lib/format'
import { HeroSeal } from '../components/Brand'
import Icon from '../components/Icons'
import OpeningBalance from '../components/OpeningBalance'
import { ThemeDialog } from '../components/ThemePicker'
import { ACCENTS, MODES, useTheme } from '../lib/theme'
import { Alert, Avatar, Button, Field, Modal, PageHeader, PasswordInput } from '../components/ui'

export default function Profile() {
  const { user, profile, refreshProfile, avatarUrl, refreshAvatar, signOut } = useAuth()
  const [dialog, setDialog] = useState(null) // info | saldo | password | hapus
  const [viewing, setViewing] = useState(false)
  const theme = useTheme()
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

  const { data: counts, reload: reloadCounts } = useLoad(async () => {
    if (profile.is_admin) return null
    const [tx, goals, inst, opening] = await Promise.all([
      supabase.from('transactions').select('id', { count: 'exact' }).range(0, 0),
      supabase.from('savings_goals').select('id', { count: 'exact' }).range(0, 0),
      supabase.from('installments').select('id', { count: 'exact' }).range(0, 0),
      supabase.from('opening_balances').select('amount').maybeSingle(),
    ])
    return { tx: tx.count ?? 0, goals: goals.count ?? 0, inst: inst.count ?? 0, opening: opening.data?.amount ?? null }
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
      setDialog(null)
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
      setDialog(null)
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
      await signOut({ scope: 'local' })
    })
  }

  const joined = tanggal(toDateString(new Date(profile.created_at)))
  const close = () => setDialog(null)

  return (
    <>
      <PageHeader title="Profil" />
      <Alert type="success">{notice}</Alert>
      <Alert>{photo.error}</Alert>

      <div className="grid items-start gap-4 lg:grid-cols-[360px_1fr]">
        {/* Kartu identitas */}
        <div className="page-in relative overflow-hidden rounded-[2rem] bg-hero text-white lg:sticky lg:top-8 aura">
          <div aria-hidden="true" className="h-28 bg-[radial-gradient(circle_at_20%_20%,var(--color-brand-500),transparent_60%),radial-gradient(circle_at_90%_10%,rgb(242_184_75/0.45),transparent_50%)]" />
          <div aria-hidden="true" className="glow absolute top-24 -left-20 h-56 w-56 rounded-full bg-brand-500/25 blur-3xl" />
          <HeroSeal />
          <div className="relative -mt-14 flex flex-col items-center px-5 pb-6 text-center">
            <div className="relative">
              <button
                type="button"
                onClick={() => avatarUrl && setViewing(true)}
                disabled={!avatarUrl}
                aria-label="Lihat foto profil"
                className="block cursor-zoom-in rounded-full transition hover:scale-[1.03] disabled:cursor-default disabled:hover:scale-100"
              >
                <Avatar
                  name={profile.name || user.email}
                  src={avatarUrl}
                  className={`h-28 w-28 bg-gold! text-3xl text-night! ring-[6px] ring-hero transition-opacity ${photo.busy ? 'opacity-50' : ''}`}
                />
              </button>
              <button
                type="button"
                onClick={() => fileInput.current.click()}
                disabled={photo.busy}
                aria-label="Ganti foto profil"
                className="absolute right-0 bottom-0 flex h-10 w-10 cursor-pointer items-center justify-center rounded-full bg-gold text-night shadow-lg ring-4 ring-hero transition hover:scale-110 active:scale-95 disabled:cursor-wait"
              >
                <Icon name={photo.busy ? 'clock' : 'camera'} className="h-5 w-5" />
              </button>
              <input ref={fileInput} type="file" accept="image/*" className="hidden" onChange={changePhoto} aria-label="Pilih foto profil" />
            </div>
            <p className="mt-3 max-w-full truncate text-2xl font-extrabold">{profile.name || 'Tanpa nama'}</p>
            <p className="max-w-full truncate text-sm text-white/65">{user.email}</p>
            <div className="mt-3 flex flex-wrap justify-center gap-2 text-xs font-semibold">
              <span className="rounded-full bg-gold px-3 py-1 text-night">{profile.is_admin ? 'Admin' : 'Pengguna'}</span>
              <span className="rounded-full bg-white/10 px-3 py-1">Sejak {joined}</span>
            </div>
            {counts && (
              <dl className="mt-5 grid w-full grid-cols-3 divide-x divide-white/10 rounded-2xl bg-white/[0.07] py-3">
                {[['Transaksi', counts.tx], ['Tabungan', counts.goals], ['Cicilan', counts.inst]].map(([label, n]) => (
                  <div key={label}>
                    <dd className="text-xl font-extrabold">{n}</dd>
                    <dt className="text-[11px] text-white/60">{label}</dt>
                  </div>
                ))}
              </dl>
            )}
          </div>
        </div>

        {/* Daftar pengaturan */}
        <div className="stagger space-y-4">
          <Group title="Akun">
            <Row icon="user" tint="bg-brand-50 text-brand-600" label="Nama & email" value={profile.name || user.email} onClick={() => setDialog('info')} />
            <Row icon="camera" tint="bg-violet-50 text-violet-600" label="Foto profil" value={avatarUrl ? 'Ganti foto' : 'Belum ada foto'} onClick={() => fileInput.current.click()} />
            {avatarUrl && <Row icon="trash" tint="bg-slate-100 text-slate-500" label="Hapus foto" onClick={deletePhoto} />}
          </Group>

          {!profile.is_admin && (
            <Group title="Keuangan">
              <Row icon="wallet" tint="bg-emerald-50 text-emerald-700" label="Saldo awal" value={counts?.opening != null ? rupiah(counts.opening) : 'Belum diatur'} onClick={() => setDialog('saldo')} />
            </Group>
          )}

          <Group title="Tampilan">
            <Row icon={theme.mode === 'gelap' ? 'moon' : theme.mode === 'sistem' ? 'monitor' : 'sun'} tint="bg-sky-50 text-sky-600" label="Mode" value={MODES.find(([m]) => m === theme.mode)[1]} onClick={() => setDialog('tampilan')} />
            <Row icon="palette" tint="bg-pink-50 text-pink-600" label="Warna" value={ACCENTS.find(([a]) => a === theme.accent)[1]} onClick={() => setDialog('tampilan')} />
          </Group>

          <Group title="Keamanan">
            <Row icon="lock" tint="bg-amber-50 text-amber-600" label="Ganti password" onClick={() => setDialog('password')} />
          </Group>

          <Group title="Lainnya">
            <Row icon="logout" tint="bg-slate-100 text-slate-600" label="Keluar" onClick={() => signOut()} />
            {/* Admin tidak bisa menghapus dirinya supaya web tidak kehilangan pengelola */}
            {!profile.is_admin && <Row icon="trash" tint="bg-rose-50 text-rose-600" label="Hapus akun" danger onClick={() => setDialog('hapus')} />}
          </Group>
        </div>
      </div>

      {viewing && avatarUrl && (
        <PhotoViewer
          src={avatarUrl}
          name={profile.name || user.email}
          onClose={() => setViewing(false)}
          onChange={() => { setViewing(false); fileInput.current.click() }}
          onDelete={() => { setViewing(false); deletePhoto() }}
        />
      )}

      {dialog === 'info' && (
        <Modal title="Nama & email" onClose={close}>
          <form onSubmit={saveInfo} className="space-y-3">
            <Alert>{info.error}</Alert>
            <Field label="Nama"><input className="input" required value={name} onChange={(e) => setName(e.target.value)} /></Field>
            <Field label="Email"><input className="input" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} /></Field>
            <Button type="submit" className="w-full" disabled={info.busy}>Simpan</Button>
          </form>
        </Modal>
      )}

      {dialog === 'tampilan' && <ThemeDialog onClose={close} />}

      {dialog === 'saldo' && (
        <Modal title="Saldo awal" onClose={close}>
          <OpeningBalance onSaved={reloadCounts} />
        </Modal>
      )}

      {dialog === 'password' && (
        <Modal title="Ganti password" onClose={close}>
          <form onSubmit={savePassword} className="space-y-3">
            <Alert>{pass.error}</Alert>
            <Field label="Password saat ini"><PasswordInput required autoComplete="current-password" value={password.current} onChange={(e) => setPassword((p) => ({ ...p, current: e.target.value }))} /></Field>
            <Field label="Password baru"><PasswordInput required minLength={8} autoComplete="new-password" value={password.next} onChange={(e) => setPassword((p) => ({ ...p, next: e.target.value }))} /></Field>
            <Button type="submit" className="w-full" disabled={pass.busy}>Ganti</Button>
          </form>
        </Modal>
      )}

      {dialog === 'hapus' && (
        <Modal title="Hapus akun" onClose={close}>
          <div className="mb-4 flex gap-3 rounded-2xl bg-rose-50 p-3.5 text-sm text-rose-800">
            <Icon name="alert" className="mt-0.5 h-5 w-5" />
            Semua transaksi, cicilan, tabungan, dan foto ikut terhapus permanen. Ini tidak bisa dibatalkan.
          </div>
          <form onSubmit={deleteAccount} className="space-y-3">
            <Alert>{del.error}</Alert>
            <Field label="Masukkan password untuk konfirmasi"><PasswordInput required value={confirmDelete} onChange={(e) => setConfirmDelete(e.target.value)} /></Field>
            <Button type="submit" variant="danger" className="w-full" disabled={del.busy}>Hapus akun saya</Button>
          </form>
        </Modal>
      )}
    </>
  )
}

// Foto profil dibuka besar di atas layar gelap
function PhotoViewer({ src, name, onClose, onChange, onDelete }) {
  useEffect(() => {
    const onKey = (e) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', onKey)
    document.body.style.overflow = 'hidden'
    return () => {
      window.removeEventListener('keydown', onKey)
      document.body.style.overflow = ''
    }
  }, [onClose])

  return (
    <div role="dialog" aria-modal="true" aria-label="Foto profil" className="fade-in fixed inset-0 z-[70] flex flex-col items-center justify-center gap-6 p-5">
      <button type="button" aria-label="Tutup latar" tabIndex={-1} onClick={onClose} className="absolute inset-0 h-full w-full cursor-zoom-out bg-black/85 backdrop-blur-md" />
      <button type="button" aria-label="Tutup" onClick={onClose} className="absolute top-4 right-4 flex h-11 w-11 cursor-pointer items-center justify-center rounded-full bg-white/10 text-white transition hover:bg-white/20">
        <Icon name="close" />
      </button>
      <img src={src} alt={`Foto profil ${name}`} className="pop-in relative aspect-square w-full max-w-md rounded-[2rem] object-cover shadow-2xl ring-1 ring-white/15" />
      <p className="relative font-display text-xl text-white">{name}</p>
      <div className="relative flex gap-3">
        <button type="button" onClick={onChange} className="flex cursor-pointer items-center gap-2 rounded-full bg-white px-5 py-2.5 text-sm font-semibold text-ink transition hover:bg-slate-100 active:scale-95">
          <Icon name="camera" className="h-4 w-4" />Ganti foto
        </button>
        <button type="button" onClick={onDelete} className="flex cursor-pointer items-center gap-2 rounded-full bg-white/10 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-rose-600 active:scale-95">
          <Icon name="trash" className="h-4 w-4" />Hapus
        </button>
      </div>
    </div>
  )
}

const Group = ({ title, children }) => (
  <section>
    <h2 className="mb-2 px-1 text-sm font-semibold text-slate-500">{title}</h2>
    <div className="divide-y divide-slate-100 overflow-hidden rounded-2xl border border-slate-200/80 bg-surface">{children}</div>
  </section>
)

const Row = ({ icon, tint, label, value, danger, onClick }) => (
  <button type="button" onClick={onClick} className="group flex w-full cursor-pointer items-center gap-3.5 px-4 py-3.5 text-left transition-colors hover:bg-slate-50 active:bg-slate-100">
    <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${tint}`}><Icon name={icon} /></span>
    <span className={`flex-1 font-semibold ${danger ? 'text-rose-600' : 'text-ink'}`}>{label}</span>
    {value && <span className="max-w-[45%] truncate text-sm text-slate-500">{value}</span>}
    <Icon name="chevronRight" className="h-4 w-4 text-slate-300 transition-transform group-hover:translate-x-0.5" />
  </button>
)
