import Icon from './Icons'
import { daysInMonth, namaBulan, parseDate, addMonths, ringkas, today, TYPE_COLOR } from '../lib/format'

const HARI = ['Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab', 'Min']

export default function Calendar({ month, rows, selected, onSelect, onMonthChange }) {
  const blanks = (parseDate(`${month}-01`).getDay() + 6) % 7 // Senin = 0
  const big = Boolean(onMonthChange) // halaman Kalender penuh: sel lebih besar dan menampilkan nominal
  const todayStr = today()

  // Ringkasan per tanggal sekali jalan: jenis yang ada dan total uang keluar (untuk warna hangat)
  const perDay = new Map()
  for (const r of rows) {
    const d = perDay.get(r.transaction_date) ?? { types: new Set(), out: 0 }
    d.types.add(r.type)
    if (r.type !== 'pemasukan') d.out += Number(r.amount)
    perDay.set(r.transaction_date, d)
  }
  const maxOut = Math.max(0, ...[...perDay.values()].map((d) => d.out))

  return (
    <div>
      <div className="mb-3 flex items-center justify-between">
        {onMonthChange ? (
          <button type="button" aria-label="Bulan sebelumnya" className="cursor-pointer rounded-lg p-1.5 hover:bg-slate-100" onClick={() => onMonthChange(addMonths(month, -1))}><Icon name="chevronLeft" /></button>
        ) : <span />}
        <p className="font-bold text-ink">{namaBulan(month)}</p>
        {onMonthChange ? (
          <button type="button" aria-label="Bulan berikutnya" className="cursor-pointer rounded-lg p-1.5 hover:bg-slate-100" onClick={() => onMonthChange(addMonths(month, 1))}><Icon name="chevronRight" /></button>
        ) : <span />}
      </div>
      <div className={`grid grid-cols-7 text-center text-sm ${big ? 'gap-1.5' : 'gap-1'}`}>
        {HARI.map((h, i) => <div key={h} className={`py-1 text-xs font-semibold ${i > 4 ? 'text-rose-500/80' : 'text-slate-500'}`}>{h}</div>)}
        {Array.from({ length: blanks }, (_, i) => <div key={`b${i}`} />)}
        {Array.from({ length: daysInMonth(month) }, (_, i) => {
          const date = `${month}-${String(i + 1).padStart(2, '0')}`
          const info = perDay.get(date)
          const heat = info?.out > 0 && maxOut ? 5 + Math.round((info.out / maxOut) * 24) : 0
          return (
            <button
              type="button"
              key={date}
              data-date={date}
              onClick={() => onSelect(date)}
              style={heat ? { backgroundColor: `color-mix(in srgb, var(--type-out) ${heat}%, transparent)` } : undefined}
              className={`flex cursor-pointer flex-col items-center justify-center rounded-xl border transition ${big ? 'h-14 sm:h-[4.4rem]' : 'h-11'} ${
                date === selected ? 'border-brand-600 bg-brand-50! shadow-[0_0_0_3px_color-mix(in_srgb,var(--color-brand-500)_16%,transparent)]' : 'border-transparent hover:border-slate-300'
              } ${date === todayStr ? 'font-extrabold text-brand-700 ring-2 ring-gold ring-inset' : ''}`}
            >
              {i + 1}
              {big && info?.out > 0 && <span className="hidden text-[10px] leading-3 font-semibold text-slate-500 tabular-nums sm:block">{ringkas(info.out)}</span>}
              <span className="flex h-1.5 gap-0.5">
                {info && [...info.types].map((t) => <span key={t} className="h-1.5 w-1.5 rounded-full" style={{ backgroundColor: TYPE_COLOR[t] }} />)}
              </span>
            </button>
          )
        })}
      </div>
      {big && (
        <p className="mt-3 flex items-center gap-2 text-xs text-slate-500">
          <span aria-hidden="true" className="h-2.5 w-8 rounded-full" style={{ background: 'linear-gradient(90deg, color-mix(in srgb, var(--type-out) 6%, transparent), color-mix(in srgb, var(--type-out) 30%, transparent))' }} />
          Makin hangat, makin besar uang keluar hari itu
        </p>
      )}
    </div>
  )
}
