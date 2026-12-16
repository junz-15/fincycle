import { useState } from 'react'
import { Link, Navigate, useNavigate } from 'react-router'
import { useAuth } from '../auth'
import { CycleRing, Logo } from '../components/Brand'
import { supabase } from '../lib/supabase'
import { unwrap, useAction } from '../lib/data'
import { Alert, Button, Field, Loading } from '../components/ui'

function AuthShell({ title, children }) {
  return (
    <div className="min-h-screen md:grid md:grid-cols-2">
      <div className="hidden flex-col items-center justify-center gap-8 bg-ink p-10 text-center text-white md:flex">
        <CycleRing progress={0.72} size={220} stroke={18}>
          <Logo className="h-24 w-24 text-white" />
        </CycleRing>
        <p className="max-w-xs text-xl leading-snug font-bold">Tahu uangmu ke mana, sebelum akhir bulan datang.</p>
      </div>
      <div className="flex min-h-screen items-center justify-center p-5">
        <div className="page-in w-full max-w-sm">
          <Link to="/" className="text-sm font-semibold text-brand-600">← FinCycle</Link>
          <h1 className="mt-3 mb-5 text-3xl font-extrabold text-ink">{title}</h1>
          {children}
        </div>
      </div>
    </div>
  )
}

// Yang sudah login tidak perlu melihat halaman masuk/daftar lagi
function useRedirectIfSignedIn() {
  const { session, profile, profileError } = useAuth()
  if (!session) return null
  if (profileError) return <Navigate to="/dashboard" replace />
  if (!profile) return <Loading />
  return <Navigate to={profile.is_admin ? '/admin' : '/dashboard'} replace />
}

export function Login() {
  const redirect = useRedirectIfSignedIn()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const { busy, error, run } = useAction()
  if (redirect) return redirect

  function submit(e) {
    e.preventDefault()
    run(async () => unwrap(await supabase.auth.signInWithPassword({ email, password })))
  }

  return (
    <AuthShell title="Masuk">
      <form onSubmit={submit} className="space-y-3">
        <Alert>{error}</Alert>
        <Field label="Email">
          <input className="input" type="email" required autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} />
        </Field>
        <Field label="Password">
          <input className="input" type="password" required autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} />
        </Field>
        <Button type="submit" className="w-full" disabled={busy}>Masuk</Button>
      </form>
      <div className="mt-4 flex justify-between text-sm text-brand-600">
        <Link to="/register">Daftar akun</Link>
        <Link to="/lupa-password">Lupa password?</Link>
      </div>
    </AuthShell>
  )
}

export function Register() {
  const redirect = useRedirectIfSignedIn()
  const [form, setForm] = useState({ name: '', email: '', password: '', confirm: '' })
  const [sent, setSent] = useState(false)
  const { busy, error, setError, run } = useAction()
  if (redirect) return redirect
  const set = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.value }))

  function submit(e) {
    e.preventDefault()
    if (form.password !== form.confirm) return setError('Konfirmasi password tidak sama.')
    run(async () => {
      const data = unwrap(await supabase.auth.signUp({
        email: form.email,
        password: form.password,
        options: { data: { name: form.name.trim() }, emailRedirectTo: window.location.origin },
      }))
      if (!data.session) setSent(true) // konfirmasi email aktif
    })
  }

  return (
    <AuthShell title="Daftar">
      {sent ? (
        <Alert type="success">Cek email kamu untuk mengonfirmasi akun, lalu masuk.</Alert>
      ) : (
        <form onSubmit={submit} className="space-y-3">
          <Alert>{error}</Alert>
          <Field label="Nama">
            <input className="input" required maxLength={255} value={form.name} onChange={set('name')} />
          </Field>
          <Field label="Email">
            <input className="input" type="email" required value={form.email} onChange={set('email')} />
          </Field>
          <Field label="Password (minimal 8 karakter)">
            <input className="input" type="password" required minLength={8} autoComplete="new-password" value={form.password} onChange={set('password')} />
          </Field>
          <Field label="Ulangi password">
            <input className="input" type="password" required autoComplete="new-password" value={form.confirm} onChange={set('confirm')} />
          </Field>
          <Button type="submit" className="w-full" disabled={busy}>Daftar</Button>
        </form>
      )}
      <p className="mt-4 text-sm">Sudah punya akun? <Link to="/login" className="text-brand-600">Masuk</Link></p>
    </AuthShell>
  )
}

export function ForgotPassword() {
  const [email, setEmail] = useState('')
  const [sent, setSent] = useState(false)
  const { busy, error, run } = useAction()

  function submit(e) {
    e.preventDefault()
    run(async () => {
      unwrap(await supabase.auth.resetPasswordForEmail(email, {
        redirectTo: `${window.location.origin}/reset-password`,
      }))
      setSent(true)
    })
  }

  return (
    <AuthShell title="Lupa password">
      {sent ? (
        <Alert type="success">Kalau email terdaftar, link reset password sudah dikirim.</Alert>
      ) : (
        <form onSubmit={submit} className="space-y-3">
          <Alert>{error}</Alert>
          <Field label="Email">
            <input className="input" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
          </Field>
          <Button type="submit" className="w-full" disabled={busy}>Kirim link reset</Button>
        </form>
      )}
      <p className="mt-4 text-sm"><Link to="/login" className="text-brand-600">Kembali ke halaman masuk</Link></p>
    </AuthShell>
  )
}

export function ResetPassword() {
  const { session } = useAuth()
  const navigate = useNavigate()
  const [password, setPassword] = useState('')
  const { busy, error, run } = useAction()

  function submit(e) {
    e.preventDefault()
    run(async () => {
      unwrap(await supabase.auth.updateUser({ password }))
      navigate('/dashboard', { replace: true })
    })
  }

  return (
    <AuthShell title="Password baru">
      {session === undefined ? (
        <Loading />
      ) : !session ? (
        <Alert>Link tidak valid atau sudah kedaluwarsa. Minta link baru dari halaman lupa password.</Alert>
      ) : (
        <form onSubmit={submit} className="space-y-3">
          <Alert>{error}</Alert>
          <Field label="Password baru (minimal 8 karakter)">
            <input className="input" type="password" required minLength={8} value={password} onChange={(e) => setPassword(e.target.value)} />
          </Field>
          <Button type="submit" className="w-full" disabled={busy}>Simpan</Button>
        </form>
      )}
    </AuthShell>
  )
}
