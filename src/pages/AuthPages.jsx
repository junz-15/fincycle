import { useState } from 'react'
import { Link, Navigate, useNavigate } from 'react-router'
import { useAuth } from '../auth'
import { CycleRing, Logo, SealRing, Splash } from '../components/Brand'
import Icon from '../components/Icons'
import { supabase } from '../lib/supabase'
import { unwrap, useAction } from '../lib/data'
import { Alert, Button, Field, IconInput, Loading, PasswordInput } from '../components/ui'

// Kartu contoh yang melayang di panel kiri
const FLOATERS = [
  ['in', 'Gaji masuk', '+Rp 4.500.000', 'top-[14%] left-[8%]', '0s', 'text-emerald-300'],
  ['card', 'Cicilan HP', '4 dari 6 lunas', 'top-[22%] right-[6%]', '1.2s', ''],
  ['target', 'Tabungan laptop', '62% terkumpul', 'bottom-[20%] left-[10%]', '2.1s', 'text-gold'],
]

function AuthShell({ title, subtitle, children, footer }) {
  return (
    <div className="min-h-screen bg-paper lg:grid lg:grid-cols-[1.05fr_1fr]">
      {/* Panel visual: layar besar di kiri, di HP jadi banner atas */}
      <div className="relative flex h-60 flex-col overflow-hidden bg-hero text-white lg:sticky lg:top-0 lg:h-screen">
        <div aria-hidden="true" className="glow absolute -top-32 -left-24 h-96 w-96 rounded-full bg-brand-500/40 blur-3xl" />
        <div aria-hidden="true" className="glow absolute -right-24 -bottom-40 h-96 w-96 rounded-full bg-gold/15 blur-3xl" style={{ animationDelay: '-6s' }} />
        <Link to="/" className="relative z-10 flex items-center gap-2.5 p-5 font-display text-xl lg:p-8">
          <Logo />
          FinCycle
        </Link>
        <div className="relative hidden flex-1 lg:block">
          <div className="speed-lines absolute inset-0" aria-hidden="true" />
          <div className="absolute inset-0 flex items-center justify-center">
            <SealRing size={440} className="absolute text-brand-300 opacity-30" />
            <CycleRing progress={0.72} size={260} stroke={20}>
              <span className="text-sm text-white/70">Aman dibelanjakan</span>
              <span className="mt-1 text-3xl font-extrabold">Rp 1.850.000</span>
              <span className="mt-1 text-sm text-white/60">hari ke-22 dari 31</span>
            </CycleRing>
          </div>
          {FLOATERS.map(([icon, label, value, pos, delay, tone]) => (
            <div key={label} className={`float absolute ${pos} flex items-center gap-3 rounded-2xl border border-white/10 bg-white/[0.08] px-4 py-3 shadow-2xl backdrop-blur-md`} style={{ animationDelay: delay }}>
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-white/10"><Icon name={icon} className="h-[18px] w-[18px]" /></span>
              <span>
                <span className="block text-xs text-white/60">{label}</span>
                <span className={`block text-sm font-bold ${tone}`}>{value}</span>
              </span>
            </div>
          ))}
        </div>
        <p className="relative z-10 px-5 text-lg leading-snug font-bold lg:p-8 lg:text-2xl">
          Tahu uangmu ke mana,<br className="hidden lg:block" /> sebelum akhir bulan datang.
        </p>
      </div>

      <div className="relative z-10 -mt-8 flex justify-center rounded-t-[2rem] bg-paper px-5 pt-8 pb-10 lg:mt-0 lg:min-h-screen lg:items-center lg:rounded-none lg:py-10">
        <div className="page-in w-full max-w-sm">
          <h1 className="font-display text-[2rem] leading-tight text-ink">{title}</h1>
          {subtitle && <p className="mt-1.5 text-slate-500">{subtitle}</p>}
          <div className="mt-7">{children}</div>
          {footer && <div className="mt-8 border-t border-slate-200 pt-6 text-center text-sm text-slate-600">{footer}</div>}
        </div>
      </div>
    </div>
  )
}

const SubmitButton = ({ busy, children }) => (
  <Button type="submit" disabled={busy} className="group flex w-full items-center justify-center gap-2 py-3! text-base">
    {busy ? 'Memproses...' : children}
    {!busy && <Icon name="arrowRight" className="h-5 w-5 transition-transform group-hover:translate-x-1" />}
  </Button>
)

// Kekuatan password sederhana: panjang, huruf, angka, simbol
function strength(pw) {
  if (!pw) return 0
  return [pw.length >= 8, /[a-z]/i.test(pw) && /\d/.test(pw), pw.length >= 12, /[^a-z0-9]/i.test(pw)].filter(Boolean).length
}
const STRENGTH = [['', ''], ['Lemah', 'bg-rose-500'], ['Cukup', 'bg-amber-500'], ['Kuat', 'bg-emerald-500'], ['Sangat kuat', 'bg-emerald-600']]

// Yang sudah login tidak perlu melihat halaman masuk/daftar lagi
function useRedirectIfSignedIn() {
  const { session, profile, profileError } = useAuth()
  if (!session) return null
  if (profileError) return <Navigate to="/dashboard" replace />
  if (!profile) return <Splash />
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
    <AuthShell
      title="Selamat datang kembali"
      subtitle="Masuk untuk melihat keuanganmu hari ini."
      footer={<>Belum punya akun? <Link to="/register" className="font-semibold text-brand-600 hover:underline">Daftar gratis</Link></>}
    >
      <form onSubmit={submit} className="space-y-4">
        <Alert>{error}</Alert>
        <Field label="Email">
          <IconInput icon="mail">
            <input className="input py-3! pl-10!" type="email" required autoComplete="email" placeholder="nama@email.com" value={email} onChange={(e) => setEmail(e.target.value)} />
          </IconInput>
        </Field>
        <div>
          <Field label="Password">
            <PasswordInput required autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} />
          </Field>
          <Link to="/lupa-password" className="mt-2 inline-block text-sm font-semibold text-brand-600 hover:underline">Lupa password?</Link>
        </div>
        <SubmitButton busy={busy}>Masuk</SubmitButton>
      </form>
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

  const level = strength(form.password)
  const matches = form.confirm && form.confirm === form.password

  return (
    <AuthShell
      title="Buat akun"
      subtitle="Gratis, cukup satu menit."
      footer={<>Sudah punya akun? <Link to="/login" className="font-semibold text-brand-600 hover:underline">Masuk</Link></>}
    >
      {sent ? (
        <Alert type="success">Cek email kamu untuk mengonfirmasi akun, lalu masuk.</Alert>
      ) : (
        <form onSubmit={submit} className="space-y-4">
          <Alert>{error}</Alert>
          <Field label="Nama">
            <IconInput icon="user">
              <input className="input py-3! pl-10!" required maxLength={255} autoComplete="name" placeholder="Nama lengkap" value={form.name} onChange={set('name')} />
            </IconInput>
          </Field>
          <Field label="Email">
            <IconInput icon="mail">
              <input className="input py-3! pl-10!" type="email" required autoComplete="email" placeholder="nama@email.com" value={form.email} onChange={set('email')} />
            </IconInput>
          </Field>
          <div>
            <Field label="Password (minimal 8 karakter)">
              <PasswordInput required minLength={8} autoComplete="new-password" value={form.password} onChange={set('password')} />
            </Field>
            {form.password && (
              <div className="fade-in mt-2 flex items-center gap-3">
                <div className="flex flex-1 gap-1">
                  {[1, 2, 3, 4].map((n) => (
                    <span key={n} className={`h-1.5 flex-1 rounded-full transition-colors duration-300 ${n <= level ? STRENGTH[level][1] : 'bg-slate-200'}`} />
                  ))}
                </div>
                <span className="w-20 text-right text-xs font-semibold text-slate-500">{STRENGTH[level][0]}</span>
              </div>
            )}
          </div>
          <div>
            <Field label="Ulangi password">
              <PasswordInput required autoComplete="new-password" value={form.confirm} onChange={set('confirm')} />
            </Field>
            {form.confirm && (
              <p className={`fade-in mt-1.5 flex items-center gap-1.5 text-xs font-semibold ${matches ? 'text-emerald-700' : 'text-rose-600'}`}>
                <Icon name={matches ? 'check' : 'alert'} className="h-3.5 w-3.5" />
                {matches ? 'Password cocok' : 'Belum sama dengan password'}
              </p>
            )}
          </div>
          <SubmitButton busy={busy}>Daftar</SubmitButton>
        </form>
      )}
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
    <AuthShell
      title="Lupa password"
      subtitle="Kami kirim link untuk membuat password baru."
      footer={<Link to="/login" className="font-semibold text-brand-600 hover:underline">Kembali ke halaman masuk</Link>}
    >
      {sent ? (
        <Alert type="success">Kalau email terdaftar, link reset password sudah dikirim.</Alert>
      ) : (
        <form onSubmit={submit} className="space-y-3">
          <Alert>{error}</Alert>
          <Field label="Email">
            <IconInput icon="mail">
              <input className="input py-3! pl-10!" type="email" required placeholder="nama@email.com" value={email} onChange={(e) => setEmail(e.target.value)} />
            </IconInput>
          </Field>
          <SubmitButton busy={busy}>Kirim link reset</SubmitButton>
        </form>
      )}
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
    <AuthShell title="Password baru" subtitle="Buat password baru untuk akunmu.">
      {session === undefined ? (
        <Loading />
      ) : !session ? (
        <Alert>Link tidak valid atau sudah kedaluwarsa. Minta link baru dari halaman lupa password.</Alert>
      ) : (
        <form onSubmit={submit} className="space-y-3">
          <Alert>{error}</Alert>
          <Field label="Password baru (minimal 8 karakter)">
            <PasswordInput required minLength={8} autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} />
          </Field>
          <SubmitButton busy={busy}>Simpan</SubmitButton>
        </form>
      )}
    </AuthShell>
  )
}
