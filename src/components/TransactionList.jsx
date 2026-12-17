import { parseDate, rupiah, tanggal, TYPE_COLOR, TYPE_LABEL } from '../lib/format'
import Icon from './Icons'
import { Button, Empty, TypeIcon } from './ui'

const sign = (t) => (t.type === 'pemasukan' ? '+' : '-')
const hari = (s) => parseDate(s).toLocaleDateString('id-ID', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })

function Row({ t, onOpen, showDate }) {
  const body = (
    <>
      <TypeIcon type={t.type} />
      <div className="min-w-0 flex-1">
        <p className="truncate font-semibold text-ink">{t.title}</p>
        <p className="truncate text-xs text-slate-500">
          {showDate && `${tanggal(t.transaction_date)} · `}
          {t.categories?.name || TYPE_LABEL[t.type]}
          {t.description && ` · ${t.description}`}
        </p>
      </div>
      <p className={`shrink-0 text-right font-bold ${t.type === 'pemasukan' ? 'text-emerald-600' : 'text-ink'}`}>
        {sign(t)}{rupiah(t.amount)}
      </p>
    </>
  )
  return (
    <li>
      {onOpen ? (
        <button type="button" onClick={() => onOpen(t)} className="group flex w-full cursor-pointer items-center gap-3 rounded-xl px-2 py-2.5 text-left transition-colors hover:bg-slate-50 active:bg-slate-100">
          {body}
          <Icon name="chevronRight" className="h-4 w-4 shrink-0 text-slate-300 transition-transform group-hover:translate-x-0.5" />
        </button>
      ) : (
        <div className="flex items-center gap-3 px-2 py-2.5">{body}</div>
      )}
    </li>
  )
}

// Daftar transaksi. grouped = dikelompokkan per tanggal dengan total harian.
export default function TransactionList({ rows, onOpen, grouped = false, emptyText = 'Belum ada transaksi.' }) {
  if (!rows.length) return <Empty>{emptyText}</Empty>

  if (!grouped) {
    return (
      <ul className="-mx-2 divide-y divide-slate-100">
        {rows.map((t) => <Row key={t.id} t={t} onOpen={onOpen} showDate />)}
      </ul>
    )
  }

  const days = []
  for (const t of rows) {
    const last = days.at(-1)
    if (last?.date === t.transaction_date) last.rows.push(t)
    else days.push({ date: t.transaction_date, rows: [t] })
  }

  return (
    <div className="space-y-5">
      {days.map((d) => {
        const net = d.rows.reduce((s, t) => s + (t.type === 'pemasukan' ? 1 : -1) * Number(t.amount), 0)
        return (
          <section key={d.date}>
            <div className="mb-1 flex items-baseline justify-between gap-2 border-b border-slate-100 pb-2">
              <h3 className="text-sm font-bold text-ink first-letter:uppercase">{hari(d.date)}</h3>
              <span className={`text-xs font-semibold ${net >= 0 ? 'text-emerald-600' : 'text-slate-500'}`}>
                {net >= 0 ? '+' : '-'}{rupiah(Math.abs(net))}
              </span>
            </div>
            <ul className="-mx-2">
              {d.rows.map((t) => <Row key={t.id} t={t} onOpen={onOpen} />)}
            </ul>
          </section>
        )
      })}
    </div>
  )
}

// Isi popup detail transaksi
export function TransactionDetail({ t, onEdit, onDelete, busy }) {
  const color = TYPE_COLOR[t.type]
  return (
    <div>
      <div className="flex flex-col items-center rounded-2xl py-6 text-center" style={{ backgroundColor: `color-mix(in srgb, ${color} 9%, transparent)` }}>
        <TypeIcon type={t.type} />
        <p className="mt-3 text-3xl font-extrabold" style={{ color: t.type === 'pemasukan' ? color : 'var(--color-ink)' }}>
          {sign(t)}{rupiah(t.amount)}
        </p>
        <p className="mt-1 max-w-full truncate px-4 font-semibold text-ink">{t.title}</p>
      </div>
      <dl className="mt-4 divide-y divide-slate-100 text-sm">
        {[
          ['Jenis', TYPE_LABEL[t.type]],
          ['Kategori', t.categories?.name || 'Tanpa kategori'],
          ['Tanggal', tanggal(t.transaction_date)],
          ['Keterangan', t.description || '-'],
        ].map(([k, v]) => (
          <div key={k} className="flex justify-between gap-4 py-2.5">
            <dt className="text-slate-500">{k}</dt>
            <dd className="text-right font-semibold text-ink">{v}</dd>
          </div>
        ))}
      </dl>
      {t.type === 'cicilan' && (
        <p className="mt-2 rounded-xl bg-slate-50 p-3 text-xs text-slate-500">Pembayaran cicilan tidak bisa diubah. Kalau dihapus, sisa cicilan bertambah kembali.</p>
      )}
      <div className="mt-5 grid grid-cols-2 gap-2">
        {t.type !== 'cicilan'
          ? <Button variant="secondary" disabled={busy} onClick={() => onEdit(t)} className="flex items-center justify-center gap-1.5"><Icon name="edit" className="h-4 w-4" />Ubah</Button>
          : <span />}
        <Button variant="danger" disabled={busy} onClick={() => onDelete(t)} className="flex items-center justify-center gap-1.5"><Icon name="trash" className="h-4 w-4" />Hapus</Button>
      </div>
    </div>
  )
}
