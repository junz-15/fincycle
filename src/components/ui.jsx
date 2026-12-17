import { useEffect, useState } from 'react'
import { TYPE_COLOR, TYPE_LABEL } from '../lib/format'
import { useLocation } from 'react-router'
import { LogoLoader, Stamp } from './Brand'
import Icon from './Icons'

export function Button({ variant = 'primary', className = '', type = 'button', ...props }) {
  const style = {
    primary: 'bg-brand-600 text-white shadow-[0_8px_24px_-10px_rgb(124_92_255/0.9)] hover:bg-brand-700 hover:shadow-[0_10px_30px_-8px_rgb(124_92_255/0.95)]',
    secondary: 'border border-slate-300 bg-surface text-slate-700 hover:border-slate-400 hover:bg-slate-50',
    danger: 'bg-rose-600 text-white shadow-[0_8px_24px_-10px_rgb(242_80_111/0.9)] hover:brightness-110',
    link: 'px-0! py-0! text-brand-600 hover:underline',
    linkDanger: 'px-0! py-0! text-rose-600 hover:underline',
  }[variant]
  return (
    <button
      type={type}
      className={`cursor-pointer rounded-[10px] px-4 py-2 text-sm font-semibold transition duration-150 active:scale-[0.97] disabled:cursor-not-allowed disabled:opacity-50 disabled:active:scale-100 ${style} ${className}`}
      {...props}
    />
  )
}

export const Card = ({ title, action, className = '', children }) => (
  <section className={`rounded-2xl border border-slate-200/80 bg-surface p-4 md:p-5 ${className}`}>
    {(title || action) && (
      <div className="mb-3 flex items-center justify-between gap-3">
        <h2 className="font-bold text-ink">{title}</h2>
        {action}
      </div>
    )}
    {children}
  </section>
)

const STAMPS = {
  '/dashboard': ['金', 'uang'], '/transaksi': ['流', 'arus'], '/kalender': ['暦', 'kalender'],
  '/cicilan': ['返', 'membayar kembali'], '/rutin': ['環', 'siklus'], '/tabungan': ['貯', 'menabung'],
  '/anggaran': ['算', 'menghitung'], '/kategori': ['類', 'jenis'], '/laporan': ['報', 'laporan'],
  '/profil': ['我', 'diri sendiri'], '/admin': ['管', 'mengelola'],
}

export function PageHeader({ title, children }) {
  const { pathname } = useLocation()
  const stamp = STAMPS[`/${pathname.split('/')[1]}`]
  return (
    <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
      <div className="flex items-center gap-3.5">
        {stamp && <Stamp char={stamp[0]} label={stamp[1]} />}
        <h1 className="font-display text-[1.7rem] leading-tight text-ink md:text-[2rem]">{title}</h1>
      </div>
      <div className="flex flex-wrap items-center gap-2">{children}</div>
    </div>
  )
}

export const IconInput = ({ icon, children, end }) => (
  <div className="relative">
    <Icon name={icon} className="pointer-events-none absolute top-1/2 left-3.5 h-[18px] w-[18px] -translate-y-1/2 text-slate-400" />
    {children}
    {end && <div className="absolute top-1/2 right-2 -translate-y-1/2">{end}</div>}
  </div>
)

export function PasswordInput(props) {
  const [show, setShow] = useState(false)
  return (
    <IconInput
      icon="lock"
      end={(
        <button type="button" onClick={() => setShow(!show)} aria-label={show ? 'Sembunyikan sandi' : 'Tampilkan sandi'} className="cursor-pointer rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600">
          <Icon name={show ? 'eyeOff' : 'eye'} className="h-[18px] w-[18px]" />
        </button>
      )}
    >
      <input {...props} type={show ? 'text' : 'password'} className="input py-3! pr-11! pl-10!" />
    </IconInput>
  )
}

export const Field = ({ label, children }) => (
  <label className="block">
    <span className="mb-1 block text-sm font-medium text-slate-600">{label}</span>
    {children}
  </label>
)

export function Alert({ type = 'error', children }) {
  if (!children) return null
  const style = {
    error: 'border-rose-200 bg-rose-50 text-rose-700',
    success: 'border-emerald-200 bg-emerald-50 text-emerald-800',
    warning: 'border-amber-200 bg-amber-50 text-amber-900',
  }[type]
  return (
    <div role="alert" className={`page-in mb-3 flex items-start gap-2.5 rounded-xl border px-3.5 py-2.5 text-sm ${style}`}>
      <Icon name={type === 'success' ? 'check' : 'alert'} className="mt-0.5 h-4 w-4" />
      <div className="min-w-0">{children}</div>
    </div>
  )
}

export const Loading = () => <LogoLoader className="fade-in py-12" />

export const Empty = ({ children }) => (
  <div className="py-8 text-center text-sm text-slate-500">
    <span className="mx-auto mb-3 flex h-11 w-11 items-center justify-center rounded-2xl bg-slate-100 text-slate-400">
      <Icon name="wallet" />
    </span>
    <p>{children}</p>
  </div>
)

export const Stat = ({ label, value, tone = 'text-slate-900', note, accent, className = '' }) => (
  <Card className={className}>
    <p className="flex items-center gap-2 text-sm text-slate-500">
      {accent && <span aria-hidden="true" className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: accent }} />}
      {label}
    </p>
    <p className={`mt-1 text-lg font-extrabold md:text-xl ${tone}`}>{value}</p>
    {note && <p className="mt-1 text-xs text-slate-500">{note}</p>}
  </Card>
)

export const Progress = ({ value, max, tone = 'bg-brand-600' }) => (
  <div className="h-2 overflow-hidden rounded-full bg-slate-100">
    <div className={`grow-x h-full rounded-full transition-[width] duration-500 ${tone}`} style={{ width: `${Math.min(100, max > 0 ? (value / max) * 100 : 0)}%` }} />
  </div>
)

export const TypeBadge = ({ type }) => (
  <span
    className="rounded-full px-2 py-0.5 text-xs font-medium text-white"
    style={{ backgroundColor: TYPE_COLOR[type] }}
  >
    {TYPE_LABEL[type]}
  </span>
)

// Ikon bulat berwarna sesuai jenis transaksi
const TYPE_ICON = { pemasukan: 'in', pengeluaran: 'out', cicilan: 'card' }
export const TypeIcon = ({ type }) => (
  <span
    className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl"
    style={{ backgroundColor: `${TYPE_COLOR[type]}1a`, color: TYPE_COLOR[type] }}
    title={TYPE_LABEL[type]}
  >
    <Icon name={TYPE_ICON[type]} />
  </span>
)

// Inisial nama untuk avatar
export const Avatar = ({ name, src, className = 'h-10 w-10 text-sm' }) => {
  if (src) return <img src={src} alt="" className={`shrink-0 rounded-full object-cover ${className}`} />
  const initials = (name || '?').trim().split(/\s+/).slice(0, 2).map((w) => w[0]).join('').toUpperCase()
  return (
    <span aria-hidden="true" className={`flex shrink-0 items-center justify-center rounded-full bg-brand-100 font-bold text-brand-700 ${className}`}>
      {initials}
    </span>
  )
}

// Label status dengan ikon, supaya tidak hanya mengandalkan warna
export const StatusChip = ({ tone, children }) => {
  const style = {
    good: ['bg-emerald-50 text-emerald-800', 'check'],
    warn: ['bg-amber-50 text-amber-900', 'alert'],
    bad: ['bg-rose-50 text-rose-700', 'alert'],
    idle: ['bg-slate-100 text-slate-600', 'clock'],
  }[tone]
  return (
    <span className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-semibold ${style[0]}`}>
      <Icon name={style[1]} className="h-3.5 w-3.5" />
      {children}
    </span>
  )
}

export function Modal({ title, onClose, children }) {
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
    <div className="fade-in fixed inset-0 z-50 flex items-end justify-center sm:items-center sm:p-4">
      <button type="button" aria-label="Tutup latar" tabIndex={-1} className="absolute inset-0 h-full w-full cursor-default bg-black/65 backdrop-blur-sm" onClick={onClose} />
      <div role="dialog" aria-modal="true" aria-label={title} className="sheet-in relative max-h-[92vh] w-full overflow-y-auto rounded-t-[1.75rem] bg-surface p-5 pb-8 shadow-2xl sm:max-w-md sm:rounded-3xl sm:pb-6">
        <span aria-hidden="true" className="mx-auto -mt-1 mb-3 block h-1.5 w-10 rounded-full bg-slate-200 sm:hidden" />
        <div className="mb-4 flex items-center justify-between gap-3">
          <h2 className="text-lg font-extrabold text-ink">{title}</h2>
          <button type="button" onClick={onClose} aria-label="Tutup" className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-xl text-slate-400 transition hover:bg-slate-100 hover:text-slate-600">
            <Icon name="close" className="h-5 w-5" />
          </button>
        </div>
        {children}
      </div>
    </div>
  )
}
