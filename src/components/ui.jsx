import { useEffect } from 'react'
import { TYPE_COLOR, TYPE_LABEL } from '../lib/format'

export function Button({ variant = 'primary', className = '', type = 'button', ...props }) {
  const style = {
    primary: 'bg-indigo-600 text-white hover:bg-indigo-700',
    secondary: 'border border-slate-300 bg-white text-slate-700 hover:bg-slate-100',
    danger: 'bg-rose-600 text-white hover:bg-rose-700',
    link: 'px-0! py-0! text-indigo-600 hover:underline',
    linkDanger: 'px-0! py-0! text-rose-600 hover:underline',
  }[variant]
  return (
    <button
      type={type}
      className={`cursor-pointer rounded-lg px-4 py-2 text-sm font-medium disabled:cursor-not-allowed disabled:opacity-50 ${style} ${className}`}
      {...props}
    />
  )
}

export const Card = ({ title, action, className = '', children }) => (
  <section className={`rounded-xl border border-slate-200 bg-white p-4 shadow-sm ${className}`}>
    {(title || action) && (
      <div className="mb-3 flex items-center justify-between gap-3">
        <h2 className="font-semibold">{title}</h2>
        {action}
      </div>
    )}
    {children}
  </section>
)

export const PageHeader = ({ title, children }) => (
  <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
    <h1 className="text-2xl font-bold">{title}</h1>
    <div className="flex flex-wrap items-center gap-2">{children}</div>
  </div>
)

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
    success: 'border-emerald-200 bg-emerald-50 text-emerald-700',
    warning: 'border-amber-200 bg-amber-50 text-amber-800',
  }[type]
  return (
    <div role="alert" className={`mb-3 rounded-lg border px-3 py-2 text-sm ${style}`}>
      {children}
    </div>
  )
}

export const Loading = () => <p className="py-8 text-center text-slate-500">Memuat...</p>
export const Empty = ({ children }) => <p className="py-8 text-center text-sm text-slate-500">{children}</p>

export const Stat = ({ label, value, tone = 'text-slate-900', note }) => (
  <Card>
    <p className="text-sm text-slate-500">{label}</p>
    <p className={`mt-1 text-xl font-bold ${tone}`}>{value}</p>
    {note && <p className="mt-1 text-xs text-slate-500">{note}</p>}
  </Card>
)

export const Progress = ({ value, max, tone = 'bg-indigo-600' }) => (
  <div className="h-2 overflow-hidden rounded-full bg-slate-200">
    <div className={`h-full ${tone}`} style={{ width: `${Math.min(100, max > 0 ? (value / max) * 100 : 0)}%` }} />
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

export function Modal({ title, onClose, children }) {
  useEffect(() => {
    const onKey = (e) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
      <div role="dialog" aria-label={title} className="max-h-full w-full max-w-md overflow-y-auto rounded-xl bg-white p-5 shadow-xl">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-lg font-semibold">{title}</h2>
          <button type="button" onClick={onClose} aria-label="Tutup" className="cursor-pointer text-2xl leading-none text-slate-400">
            &times;
          </button>
        </div>
        {children}
      </div>
    </div>
  )
}
