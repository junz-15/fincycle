const idr = new Intl.NumberFormat('id-ID', {
  style: 'currency',
  currency: 'IDR',
  maximumFractionDigits: 0,
})

export const rupiah = (n) => idr.format(Number(n) || 0)

export const ringkas = (n) =>
  new Intl.NumberFormat('id-ID', { notation: 'compact', maximumFractionDigits: 1 }).format(n)

const pad = (n) => String(n).padStart(2, '0')

// Selalu pakai tanggal lokal. toISOString() memakai UTC dan bisa mundur satu hari.
export const toDateString = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
export const today = () => toDateString(new Date())
export const thisMonth = () => today().slice(0, 7)
export const parseDate = (s) => new Date(`${s.slice(0, 10)}T00:00:00`)

export const tanggal = (s) =>
  s ? parseDate(s).toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' }) : '-'

export const namaBulan = (ym) =>
  parseDate(`${ym.slice(0, 7)}-01`).toLocaleDateString('id-ID', { month: 'long', year: 'numeric' })

export function addMonths(ym, delta) {
  const d = parseDate(`${ym}-01`)
  d.setMonth(d.getMonth() + delta)
  return toDateString(d).slice(0, 7)
}

// Rentang satu bulan: tanggal >= start dan < end
export const monthRange = (ym) => ({ start: `${ym}-01`, end: `${addMonths(ym, 1)}-01` })

export const daysInMonth = (ym) => {
  const [y, m] = ym.split('-').map(Number)
  return new Date(y, m, 0).getDate()
}

export const TYPE_LABEL = { pemasukan: 'Pemasukan', pengeluaran: 'Pengeluaran', cicilan: 'Cicilan' }
// Sudah dicek tetap bisa dibedakan oleh penderita buta warna merah-hijau
// Nilainya ada di index.css (--type-*) supaya ikut mode terang/gelap
export const TYPE_COLOR = { pemasukan: 'var(--type-in)', pengeluaran: 'var(--type-out)', cicilan: 'var(--type-cicilan)' }

export function sumByType(rows) {
  const total = { pemasukan: 0, pengeluaran: 0, cicilan: 0 }
  for (const r of rows) total[r.type] += Number(r.amount)
  return total
}

// Total cicilan yang belum dibayar sampai akhir bulan `ym` (termasuk yang menunggak).
// Hitungannya sama dengan pay_installment: pembayaran terakhir mengambil seluruh sisa.
export function dueThrough(installments, ym) {
  const index = (s) => Number(s.slice(0, 4)) * 12 + Number(s.slice(5, 7))
  let total = 0
  for (const c of installments) {
    const left = c.tenor - c.paid_count
    const n = Math.max(0, index(ym) - index(c.first_due_date) + 1 - c.paid_count)
    if (!n || c.remaining <= 0) continue
    total += n >= left ? c.remaining : Math.min(n * Math.floor(c.price / c.tenor), c.remaining)
  }
  return total
}

// Pengeluaran rutin yang belum dicatat sampai akhir bulan `ym`.
// Pemasukan rutin sengaja tidak dihitung: uangnya belum tentu sudah masuk.
export function recurringThrough(rows, ym) {
  const index = (s) => Number(s.slice(0, 4)) * 12 + Number(s.slice(5, 7))
  return rows
    .filter((r) => r.type === 'pengeluaran')
    .reduce((sum, r) => sum + r.amount * Math.max(0, index(ym) - index(r.start_date) + 1 - r.handled_count), 0)
}

// Perkiraan tanggal tabungan mencapai target
export function estimateSaving(goal) {
  const remaining = goal.target - goal.saved
  if (remaining <= 0) return { done: true, text: 'Target tercapai' }
  const periods = Math.ceil(remaining / goal.amount_per_period)
  const unit = { harian: 'hari', mingguan: 'minggu', bulanan: 'bulan' }[goal.frequency]
  const d = new Date()
  if (goal.frequency === 'harian') d.setDate(d.getDate() + periods)
  if (goal.frequency === 'mingguan') d.setDate(d.getDate() + periods * 7)
  if (goal.frequency === 'bulanan') d.setMonth(d.getMonth() + periods)
  const date = Number.isNaN(d.getTime()) ? '' : ` (sekitar ${tanggal(toDateString(d))})`
  return { done: false, text: `${periods} ${unit} lagi${date}` }
}
