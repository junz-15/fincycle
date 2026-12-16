import { daysInMonth, namaBulan, parseDate, addMonths, today, TYPE_COLOR } from '../lib/format'

const HARI = ['Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab', 'Min']

export default function Calendar({ month, rows, selected, onSelect, onMonthChange }) {
  const blanks = (parseDate(`${month}-01`).getDay() + 6) % 7 // Senin = 0

  return (
    <div>
      <div className="mb-3 flex items-center justify-between">
        {onMonthChange ? (
          <button type="button" aria-label="Bulan sebelumnya" className="cursor-pointer rounded-lg px-3 py-1 hover:bg-slate-100" onClick={() => onMonthChange(addMonths(month, -1))}>‹</button>
        ) : <span />}
        <p className="font-semibold">{namaBulan(month)}</p>
        {onMonthChange ? (
          <button type="button" aria-label="Bulan berikutnya" className="cursor-pointer rounded-lg px-3 py-1 hover:bg-slate-100" onClick={() => onMonthChange(addMonths(month, 1))}>›</button>
        ) : <span />}
      </div>
      <div className="grid grid-cols-7 gap-1 text-center text-sm">
        {HARI.map((h) => <div key={h} className="py-1 text-xs font-medium text-slate-500">{h}</div>)}
        {Array.from({ length: blanks }, (_, i) => <div key={`b${i}`} />)}
        {Array.from({ length: daysInMonth(month) }, (_, i) => {
          const date = `${month}-${String(i + 1).padStart(2, '0')}`
          const types = [...new Set(rows.filter((r) => r.transaction_date === date).map((r) => r.type))]
          return (
            <button
              type="button"
              key={date}
              data-date={date}
              onClick={() => onSelect(date)}
              className={`flex h-12 cursor-pointer flex-col items-center justify-center rounded-lg border ${
                date === selected ? 'border-indigo-600 bg-indigo-50' : 'border-transparent hover:bg-slate-100'
              } ${date === today() ? 'font-bold text-indigo-700' : ''}`}
            >
              {i + 1}
              <span className="flex h-1.5 gap-0.5">
                {types.map((t) => <span key={t} className="h-1.5 w-1.5 rounded-full" style={{ backgroundColor: TYPE_COLOR[t] }} />)}
              </span>
            </button>
          )
        })}
      </div>
    </div>
  )
}
