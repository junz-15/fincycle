import { rupiah, tanggal } from '../lib/format'
import { Button, Empty, TypeIcon } from './ui'

export default function TransactionList({ rows, onEdit, onDelete, emptyText = 'Belum ada transaksi.' }) {
  if (!rows.length) return <Empty>{emptyText}</Empty>

  return (
    <ul className="-mx-1 divide-y divide-slate-100">
      {rows.map((t) => (
        <li key={t.id} className="flex flex-wrap items-center gap-x-3 gap-y-1 rounded-xl px-1 py-3 transition-colors hover:bg-slate-50">
          <TypeIcon type={t.type} />
          <div className="min-w-0 flex-1">
            <p className="truncate font-semibold text-ink">{t.title}</p>
            <p className="text-xs text-slate-500">
              {tanggal(t.transaction_date)}
              {t.categories?.name && ` · ${t.categories.name}`}
              {t.description && ` · ${t.description}`}
            </p>
          </div>
          <p className={`ml-auto w-36 text-right font-bold ${t.type === 'pemasukan' ? 'text-emerald-600' : 'text-ink'}`}>
            {t.type === 'pemasukan' ? '+' : '-'}
            {rupiah(t.amount)}
          </p>
          {(onEdit || onDelete) && (
            <div className="flex w-24 justify-end gap-3">
              {onEdit && t.type !== 'cicilan' && (
                <Button variant="link" onClick={() => onEdit(t)}>Ubah</Button>
              )}
              {onDelete && (
                <Button variant="linkDanger" onClick={() => onDelete(t)}>Hapus</Button>
              )}
            </div>
          )}
        </li>
      ))}
    </ul>
  )
}
